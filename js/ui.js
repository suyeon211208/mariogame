import { toggleMute, isMuted } from './audio.js';

/**
 * 7단계 & 8단계: UI 관리 모듈 (HTML 오버레이 방식의 코인/레벨/누적 점수 HUD, 사운드 토글 및 스테이지 클리어 모달)
 */
export class GameUI {
  constructor() {
    this.scoreElement = document.getElementById('coin-count');
    this.levelBadgeElement = document.getElementById('hud-level-badge');
    this.totalScoreElement = document.getElementById('total-score-count');
    this.container = document.getElementById('game-ui-overlay');
    this.clearModal = document.getElementById('stage-clear-modal');
    this.finalCoinsElement = document.getElementById('final-coins');
    this.totalAccumCoinsElement = document.getElementById('final-total-coins');
    this.stageNameElement = document.getElementById('clear-stage-name');
    this.clearLevelNumElement = document.getElementById('clear-level-num');
    this.soundToggleBtn = document.getElementById('btn-toggle-sound');

    this.setupSoundButton();
  }

  /**
   * 사운드 음소거/해제 버튼 이벤트 리스너 설정
   */
  setupSoundButton() {
    if (this.soundToggleBtn) {
      this.updateSoundButtonUI(isMuted());
      this.soundToggleBtn.addEventListener('click', () => {
        const muted = toggleMute();
        this.updateSoundButtonUI(muted);
      });
    }
  }

  /**
   * 사운드 버튼 아이콘 및 텍스트 갱신
   * @param {boolean} muted 
   */
  updateSoundButtonUI(muted) {
    if (!this.soundToggleBtn) return;
    if (muted) {
      this.soundToggleBtn.innerHTML = '<span class="btn-icon">🔇</span><span class="btn-text">음소거 해제</span>';
      this.soundToggleBtn.classList.add('muted');
    } else {
      this.soundToggleBtn.innerHTML = '<span class="btn-icon">🔊</span><span class="btn-text">사운드 ON</span>';
      this.soundToggleBtn.classList.remove('muted');
    }
  }

  /**
   * 상단 HUD 레벨 및 점수 정보 갱신
   * @param {number} [currentLevel] 
   * @param {number} [levelCoins] 
   * @param {number} [totalScore] 
   */
  updateHUD(currentLevel, levelCoins, totalScore) {
    if (this.levelBadgeElement && currentLevel !== undefined && currentLevel !== null) {
      this.levelBadgeElement.textContent = `Level ${currentLevel}`;
    }
    if (this.scoreElement && levelCoins !== undefined && levelCoins !== null) {
      this.scoreElement.textContent = String(levelCoins).padStart(2, '0');
    }
    if (this.totalScoreElement && totalScore !== undefined && totalScore !== null) {
      this.totalScoreElement.textContent = String(totalScore);
    }
  }

  /**
   * 코인 점수 UI 갱신 (플레이 중)
   * @param {number} [count=0] 
   */
  updateScore(count = 0) {
    if (this.scoreElement) {
      this.scoreElement.textContent = String(count ?? 0).padStart(2, '0');
    }
  }

  /**
   * 점수 획득 시 팝 효과 애니메이션
   */
  playScoreEffect() {
    if (this.scoreElement && this.scoreElement.parentElement) {
      this.scoreElement.parentElement.classList.add('coin-pop');
      setTimeout(() => {
        if (this.scoreElement && this.scoreElement.parentElement) {
          this.scoreElement.parentElement.classList.remove('coin-pop');
        }
      }, 300);
    }
  }

  /**
   * 스테이지 클리어 모달 오버레이 표시 (다음 레벨 및 누적 점수 지원)
   * @param {number} [finalCoins=0] 이번 스테이지 획득 코인
   * @param {number} [totalScore=0] 누적 총 코인 점수
   * @param {number} [currentLevel=1] 현재 클리어한 레벨
   * @param {string} [stageName='World 1-1'] 
   */
  showStageClear(finalCoins = 0, totalScore = 0, currentLevel = 1, stageName = 'World 1-1') {
    if (this.finalCoinsElement) {
      this.finalCoinsElement.textContent = String(finalCoins ?? 0);
    }
    if (this.totalAccumCoinsElement) {
      this.totalAccumCoinsElement.textContent = String(totalScore ?? 0);
    }
    if (this.clearLevelNumElement) {
      this.clearLevelNumElement.textContent = `Lv.${currentLevel ?? 1}`;
    }
    if (this.stageNameElement) {
      this.stageNameElement.textContent = stageName || 'World 1-1';
    }
    if (this.clearModal) {
      this.clearModal.classList.remove('hidden');
      this.clearModal.classList.add('active');
    }
  }
}
