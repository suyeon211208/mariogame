import { SOUND_CONFIG } from './soundConfig.js';

/**
 * 8단계: Web Audio API 기반 오디오 관리자 및 레트로 신디사이저 모듈
 * - soundConfig.js의 설정에 따라 실제 사운드 파일 또는 합성음(Web Audio API Oscillator)을 유연하게 재생
 * - BGM 루프 재생, 볼륨 조절, 전체 음소거 기능 지원
 */
class AudioManager {
  constructor() {
    this.audioContext = null;
    this.masterGain = null;
    this.bgmGain = null;
    this.sfxGain = null;
    
    this.audioBufferCache = new Map();
    this.isMutedState = false;
    this.bgmSourceNode = null;
    this.bgmIntervalId = null;
    this.isBGMPlaying = false;
    this.bgmTempo = 135; // BPM
    
    this.initAudioContext();
    this.setupUserGestureUnlock();
  }

  /**
   * Web Audio Context 초기화
   */
  initAudioContext() {
    try {
      const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
      if (AudioCtxClass) {
        this.audioContext = new AudioCtxClass();
        
        // 마스터 게인 노드
        this.masterGain = this.audioContext.createGain();
        this.masterGain.gain.setValueAtTime(1.0, this.audioContext.currentTime);

        // BGM 전용 게인 노드
        this.bgmGain = this.audioContext.createGain();
        const bgmConfigVol = SOUND_CONFIG.bgm?.volume ?? 0.25;
        this.bgmGain.gain.setValueAtTime(bgmConfigVol, this.audioContext.currentTime);
        this.bgmGain.connect(this.masterGain);

        // SFX 전용 게인 노드
        this.sfxGain = this.audioContext.createGain();
        this.sfxGain.gain.setValueAtTime(1.0, this.audioContext.currentTime);
        this.sfxGain.connect(this.masterGain);

        // 최종 스피커 출력 연결
        this.masterGain.connect(this.audioContext.destination);
      }
    } catch (e) {
      console.warn('⚠️ Web Audio API 초기화 오류:', e);
    }
  }

  /**
   * 브라우저 자동 재생 정책(Autoplay Policy) 해제를 위한 첫 유저 인터랙션 리스너
   */
  setupUserGestureUnlock() {
    const unlock = () => {
      if (this.audioContext && this.audioContext.state === 'suspended') {
        this.audioContext.resume().then(() => {
          console.log('🔊 Web Audio Context가 활성화되었습니다.');
          if (!this.isBGMPlaying && !this.isMutedState) {
            this.playBGM();
          }
        }).catch(err => console.warn(err));
      } else if (this.audioContext && this.audioContext.state === 'running') {
        if (!this.isBGMPlaying && !this.isMutedState) {
          this.playBGM();
        }
      }
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('click', unlock);
      window.removeEventListener('touchstart', unlock);
    };

    window.addEventListener('keydown', unlock, { once: true });
    window.addEventListener('click', unlock, { once: true });
    window.addEventListener('touchstart', unlock, { once: true });
  }

  /**
   * 오디오 컨텍스트 상태 확인 및 재개 보장
   */
  ensureAudioContext() {
    if (!this.audioContext) {
      this.initAudioContext();
    }
    if (this.audioContext && this.audioContext.state === 'suspended') {
      this.audioContext.resume().catch(() => {});
    }
  }

  /**
   * 사운드 파일 로드 (캐싱 및 크로스브라우징 디코딩 지원)
   * @param {string} url 
   * @returns {Promise<AudioBuffer|null>}
   */
  async loadSoundFile(url) {
    if (this.audioBufferCache.has(url)) {
      return this.audioBufferCache.get(url);
    }

    try {
      this.ensureAudioContext();
      if (!this.audioContext) {
        throw new Error('AudioContext가 초기화되지 않았습니다.');
      }

      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} (${response.statusText})`);
      }

      const arrayBuffer = await response.arrayBuffer();
      if (!arrayBuffer || arrayBuffer.byteLength === 0) {
        throw new Error('파일 크기가 0바이트(빈 파일)입니다.');
      }

      // decodeAudioData 비동기 프로미스 래핑 (콜백 및 프로미스 문법 완벽 호환)
      const audioBuffer = await new Promise((resolve, reject) => {
        const promise = this.audioContext.decodeAudioData(
          arrayBuffer.slice(0),
          (decoded) => resolve(decoded),
          (err) => reject(err || new Error('오디오 스트림 디코딩에 실패했습니다.'))
        );
        if (promise && typeof promise.then === 'function') {
          promise.then(resolve).catch(reject);
        }
      });

      if (!audioBuffer) {
        throw new Error('디코딩된 오디오 버퍼가 비어 있습니다.');
      }

      this.audioBufferCache.set(url, audioBuffer);
      console.log(`🎵 [Audio] 사운드 파일 로드 성공: ${url} (길이: ${audioBuffer.duration.toFixed(1)}초, 채널: ${audioBuffer.numberOfChannels})`);
      return audioBuffer;
    } catch (error) {
      console.warn(`⚠️ [Audio] 사운드 파일 로드 실패 (${url}) -> 합성음(Chiptune)으로 자동 대체합니다. [원인: ${error.message}]`);
      return null;
    }
  }

  /**
   * 음소거 토글
   * @returns {boolean} 새로운 음소거 상태
   */
  toggleMute() {
    this.isMutedState = !this.isMutedState;
    if (this.masterGain && this.audioContext) {
      const targetGain = this.isMutedState ? 0.0 : 1.0;
      this.masterGain.gain.cancelScheduledValues(this.audioContext.currentTime);
      this.masterGain.gain.setValueAtTime(targetGain, this.audioContext.currentTime);
    }
    return this.isMutedState;
  }

  /**
   * 음소거 상태 조회
   */
  isMuted() {
    return this.isMutedState;
  }

  /**
   * 특정 사운드 키 재생
   * @param {string} soundKey 
   */
  async playSound(soundKey) {
    if (this.isMutedState) return;
    this.ensureAudioContext();
    if (!this.audioContext) return;

    const config = SOUND_CONFIG[soundKey];
    if (!config) {
      console.warn(`⚠️ 알 수 없는 사운드 키: ${soundKey}`);
      return;
    }

    // 1. 파일 경로가 지정되어 있으면 파일 재생 시도
    if (config.filePath) {
      const buffer = await this.loadSoundFile(config.filePath);
      if (buffer) {
        this.playBuffer(buffer, config.volume ?? 1.0);
        return;
      }
    }

    // 2. 파일이 없거나 로드 실패 시 신디사이저 합성음 fallback 재생
    this.playSynthesizedSound(config.synthType || soundKey, config.volume ?? 0.5);
  }

  /**
   * 디코딩된 오디오 버퍼 재생
   * @param {AudioBuffer} buffer 
   * @param {number} volume 
   */
  playBuffer(buffer, volume = 1.0) {
    if (!this.audioContext || !this.sfxGain) return;
    const source = this.audioContext.createBufferSource();
    const gain = this.audioContext.createGain();
    
    source.buffer = buffer;
    gain.gain.setValueAtTime(volume, this.audioContext.currentTime);
    
    source.connect(gain);
    gain.connect(this.sfxGain);
    source.start(0);
  }

  /**
   * Web Audio API 오실레이터로 레트로 효과음 실시간 합성
   * @param {string} type 
   * @param {number} volume 
   */
  playSynthesizedSound(type, volume = 0.5) {
    if (!this.audioContext || !this.sfxGain) return;
    const ctx = this.audioContext;
    const now = ctx.currentTime;

    switch (type) {
      case 'jump': {
        // 통통 튀는 8비트 점프 (160Hz -> 540Hz 주파수 상승 스윕)
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';

        osc.frequency.setValueAtTime(160, now);
        osc.frequency.exponentialRampToValueAtTime(540, now + 0.14);

        gain.gain.setValueAtTime(volume * 0.9, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

        osc.connect(gain);
        gain.connect(this.sfxGain);

        osc.start(now);
        osc.stop(now + 0.17);
        break;
      }

      case 'doubleJump': {
        // 더 높은 음색의 반짝이는 2단 점프 (340Hz -> 920Hz)
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';

        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(920, now + 0.18);

        gain.gain.setValueAtTime(volume * 0.45, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.20);

        osc.connect(gain);
        gain.connect(this.sfxGain);

        osc.start(now);
        osc.stop(now + 0.21);
        break;
      }

      case 'coin': {
        // 마리오 시그니처 2단 딩-동 코인 사운드 (B5 987Hz -> E6 1318Hz)
        const osc1 = ctx.createOscillator();
        const gain1 = ctx.createGain();
        osc1.type = 'sine';

        // 1단계 노트 (B5)
        osc1.frequency.setValueAtTime(987.77, now);
        // 2단계 노트 (E6)
        osc1.frequency.setValueAtTime(1318.51, now + 0.08);

        gain1.gain.setValueAtTime(volume * 0.8, now);
        gain1.gain.setValueAtTime(volume * 0.9, now + 0.08);
        gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

        // 벨 톤을 위한 2차 하모닉스 오실레이터
        const osc2 = ctx.createOscillator();
        const gain2 = ctx.createGain();
        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(1975.54, now);
        osc2.frequency.setValueAtTime(2637.02, now + 0.08);

        gain2.gain.setValueAtTime(volume * 0.3, now);
        gain2.gain.setValueAtTime(volume * 0.35, now + 0.08);
        gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

        osc1.connect(gain1);
        gain1.connect(this.sfxGain);

        osc2.connect(gain2);
        gain2.connect(this.sfxGain);

        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 0.45);
        osc2.stop(now + 0.45);
        break;
      }

      case 'enemyDefeat': {
        // 굼바 밟기(스톰프) 묵직한 펀치 사운드
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';

        osc.frequency.setValueAtTime(280, now);
        osc.frequency.exponentialRampToValueAtTime(55, now + 0.16);

        gain.gain.setValueAtTime(volume * 1.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

        // 짧은 노이즈 버스트 추가 (타격감)
        const bufferSize = ctx.sampleRate * 0.08;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = Math.random() * 2 - 1;
        }

        const noise = ctx.createBufferSource();
        noise.buffer = buffer;
        const noiseGain = ctx.createGain();
        noiseGain.gain.setValueAtTime(volume * 0.4, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

        osc.connect(gain);
        gain.connect(this.sfxGain);

        noise.connect(noiseGain);
        noiseGain.connect(this.sfxGain);

        osc.start(now);
        noise.start(now);
        osc.stop(now + 0.2);
        noise.stop(now + 0.1);
        break;
      }

      case 'respawn': {
        // 낙사/미스 시 하강 피치 사운드
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';

        osc.frequency.setValueAtTime(420, now);
        osc.frequency.linearRampToValueAtTime(110, now + 0.45);

        gain.gain.setValueAtTime(volume * 0.45, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

        osc.connect(gain);
        gain.connect(this.sfxGain);

        osc.start(now);
        osc.stop(now + 0.52);
        break;
      }

      case 'clear': {
        // 스테이지 클리어 축하 팡파레 아르페지오 (C5 -> E5 -> G5 -> C6 -> E6 코드)
        const notes = [523.25, 659.25, 783.99, 1046.50, 1318.51];
        const stepTime = 0.11;

        notes.forEach((freq, idx) => {
          const startTime = now + idx * stepTime;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = (idx === notes.length - 1) ? 'sine' : 'triangle';

          osc.frequency.setValueAtTime(freq, startTime);

          const noteDuration = (idx === notes.length - 1) ? 0.7 : 0.18;
          gain.gain.setValueAtTime(volume * 0.85, startTime);
          gain.gain.exponentialRampToValueAtTime(0.001, startTime + noteDuration);

          osc.connect(gain);
          gain.connect(this.sfxGain);

          osc.start(startTime);
          osc.stop(startTime + noteDuration + 0.05);
        });
        break;
      }

      case 'blockHit': {
        // 블록 머리 타격 묵직한 퉁! 사운드 (Square/Triangle 빠른 하강)
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';

        osc.frequency.setValueAtTime(260, now);
        osc.frequency.exponentialRampToValueAtTime(80, now + 0.12);

        gain.gain.setValueAtTime(volume * 0.9, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

        osc.connect(gain);
        gain.connect(this.sfxGain);

        osc.start(now);
        osc.stop(now + 0.15);
        break;
      }

      case 'powerupAppear': {
        // 버섯 출현 아르페지오 삐로리롱~ (C4, Eb4, G4, C5)
        const notes = [261.63, 311.13, 392.00, 523.25];
        const step = 0.06;
        notes.forEach((freq, idx) => {
          const startTime = now + idx * step;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, startTime);

          gain.gain.setValueAtTime(volume * 0.7, startTime);
          gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.12);

          osc.connect(gain);
          gain.connect(this.sfxGain);

          osc.start(startTime);
          osc.stop(startTime + 0.14);
        });
        break;
      }

      case 'powerup': {
        // 슈퍼 파워업 획득 사운드 (마리오 스타일 C4 -> G4 -> C5 -> E5 -> G5 -> C6 글리산도)
        const notes = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50];
        const step = 0.05;
        notes.forEach((freq, idx) => {
          const startTime = now + idx * step;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, startTime);

          gain.gain.setValueAtTime(volume * 0.85, startTime);
          gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.22);

          osc.connect(gain);
          gain.connect(this.sfxGain);

          osc.start(startTime);
          osc.stop(startTime + 0.25);
        });
        break;
      }

      case 'powerdown': {
        // 파워다운/피격 축소 사운드 (G4 -> E4 -> C4 빠른 하강)
        const notes = [392.00, 329.63, 261.63, 196.00];
        const step = 0.07;
        notes.forEach((freq, idx) => {
          const startTime = now + idx * step;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(freq, startTime);

          gain.gain.setValueAtTime(volume * 0.45, startTime);
          gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.14);

          osc.connect(gain);
          gain.connect(this.sfxGain);

          osc.start(startTime);
          osc.stop(startTime + 0.16);
        });
        break;
      }

      default:
        break;
    }
  }

  /**
   * 배경음악(BGM) 루프 재생
   */
  async playBGM() {
    if (this.isBGMPlaying) return;
    this.ensureAudioContext();
    if (!this.audioContext) return;

    const bgmConfig = SOUND_CONFIG.bgm;
    if (bgmConfig?.filePath) {
      const buffer = await this.loadSoundFile(bgmConfig.filePath);
      if (buffer) {
        this.stopBGM();
        this.bgmSourceNode = this.audioContext.createBufferSource();
        this.bgmSourceNode.buffer = buffer;
        this.bgmSourceNode.loop = bgmConfig.loop !== false;
        this.bgmSourceNode.connect(this.bgmGain);
        this.bgmSourceNode.start(0);
        this.isBGMPlaying = true;
        console.log(`🎶 [BGM] 파일 오디오('${bgmConfig.filePath}') 재생 시작 (루프: ${this.bgmSourceNode.loop}, 볼륨: ${bgmConfig.volume ?? 0.22})`);
        return;
      }
    }

    // 파일이 없거나 로드 실패 시 8비트 스타일 멜로디 루프 합성 재생
    this.startChiptuneBGMLoop();
    this.isBGMPlaying = true;
  }

  /**
   * 신디사이저 기반 8비트 경쾌한 chiptune BGM 루프 생성
   */
  startChiptuneBGMLoop() {
    this.stopBGM();
    if (!this.audioContext || !this.bgmGain) return;

    // 밝고 경쾌한 16스텝 멜로디 시퀀스 (단위: Hz)
    // C4, E4, G4, C5, G4, E4, F4, A4, G4, E4, D4, G3, C4, D4, E4, C4
    const melodyNotes = [
      261.63, 329.63, 392.00, 523.25,
      392.00, 329.63, 349.23, 440.00,
      392.00, 329.63, 293.66, 196.00,
      261.63, 293.66, 329.63, 261.63
    ];

    // 베이스 라인 (C3, G2, F2, G2)
    const bassNotes = [
      130.81, 130.81, 98.00, 98.00,
      87.31, 87.31, 98.00, 98.00,
      130.81, 130.81, 98.00, 98.00,
      87.31, 98.00, 130.81, 130.81
    ];

    const beatInterval = 60 / this.bgmTempo / 2; // 8분음표 간격 (~0.22초)
    let currentStep = 0;

    const playStep = () => {
      if (!this.isBGMPlaying || !this.audioContext || this.isMutedState) return;
      const now = this.audioContext.currentTime;

      // 1. 리드 멜로디 (Triangle/Square)
      const noteFreq = melodyNotes[currentStep % melodyNotes.length];
      if (noteFreq) {
        const osc = this.audioContext.createOscillator();
        const gain = this.audioContext.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(noteFreq, now);

        gain.gain.setValueAtTime(0.35, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + beatInterval * 0.85);

        osc.connect(gain);
        gain.connect(this.bgmGain);

        osc.start(now);
        osc.stop(now + beatInterval);
      }

      // 2. 서브 베이스 (Sine wave)
      const bassFreq = bassNotes[currentStep % bassNotes.length];
      if (bassFreq && currentStep % 2 === 0) {
        const bassOsc = this.audioContext.createOscillator();
        const bassGain = this.audioContext.createGain();
        bassOsc.type = 'sine';
        bassOsc.frequency.setValueAtTime(bassFreq, now);

        bassGain.gain.setValueAtTime(0.28, now);
        bassGain.gain.exponentialRampToValueAtTime(0.001, now + beatInterval * 1.8);

        bassOsc.connect(bassGain);
        bassGain.connect(this.bgmGain);

        bassOsc.start(now);
        bassOsc.stop(now + beatInterval * 1.9);
      }

      currentStep = (currentStep + 1) % melodyNotes.length;
    };

    // 정기적 타이머 루프로 스텝 진행
    playStep();
    this.bgmIntervalId = setInterval(playStep, beatInterval * 1000);
    this.isBGMPlaying = true;
  }

  /**
   * BGM 정지
   */
  stopBGM() {
    this.isBGMPlaying = false;
    if (this.bgmIntervalId) {
      clearInterval(this.bgmIntervalId);
      this.bgmIntervalId = null;
    }
    if (this.bgmSourceNode) {
      try {
        this.bgmSourceNode.stop();
        this.bgmSourceNode.disconnect();
      } catch (e) {}
      this.bgmSourceNode = null;
    }
  }

  /**
   * BGM 볼륨 설정
   * @param {number} vol (0.0 ~ 1.0)
   */
  setBGMVolume(vol) {
    if (this.bgmGain && this.audioContext) {
      this.bgmGain.gain.cancelScheduledValues(this.audioContext.currentTime);
      this.bgmGain.gain.setValueAtTime(Math.max(0, Math.min(1, vol)), this.audioContext.currentTime);
    }
  }
}

// 싱글톤 인스턴스 생성
export const audioManager = new AudioManager();

// 외부 호출용 편의 함수들 (Wrapper functions)
export function playSound(key) {
  audioManager.playSound(key);
}

export function playJumpSound() {
  audioManager.playSound('jump');
}

export function playDoubleJumpSound() {
  audioManager.playSound('doubleJump');
}

export function playCoinSound() {
  audioManager.playSound('coin');
}

export function playEnemyDefeatSound() {
  audioManager.playSound('enemyDefeat');
}

export function playRespawnSound() {
  audioManager.playSound('respawn');
}

export function playClearSound() {
  audioManager.playSound('clear');
}

export function playBlockHitSound() {
  audioManager.playSound('blockHit');
}

export function playPowerupAppearSound() {
  audioManager.playSound('powerupAppear');
}

export function playPowerupSound() {
  audioManager.playSound('powerup');
}

export function playPowerdownSound() {
  audioManager.playSound('powerdown');
}

export function playBGM() {
  audioManager.playBGM();
}

export function stopBGM() {
  audioManager.stopBGM();
}

export function setBGMVolume(vol) {
  audioManager.setBGMVolume(vol);
}

export function toggleMute() {
  return audioManager.toggleMute();
}

export function isMuted() {
  return audioManager.isMuted();
}
