/**
 * 사운드 이펙트 및 배경음악(BGM) 설정 모듈
 * 
 * [파일 교체 방법]
 * 실제 사운드 파일(mp3, wav, ogg 등)을 `/assets/sounds/` 폴더에 넣고,
 * 해당 키의 `filePath` 항목에 경로 문자열(예: '/assets/sounds/jump.mp3')을 입력하면
 * 코드 수정 없이 즉시 실제 파일 오디오로 자동 교체되어 재생됩니다.
 * `filePath`가 null이거나 로드 실패 시, Web Audio API를 통한 레트로 합성음(synthType)이 fallback으로 자동 재생됩니다.
 */
export const SOUND_CONFIG = {
  // 기본 점프 효과음
  jump: {
    filePath: null, // 예: '/assets/sounds/jump.mp3'
    synthType: 'jump',
    volume: 0.45
  },

  // 2단 더블 점프 효과음
  doubleJump: {
    filePath: null, // 예: '/assets/sounds/double_jump.mp3'
    synthType: 'doubleJump',
    volume: 0.5
  },

  // 코인 획득 효과음
  coin: {
    filePath: null, // 예: '/assets/sounds/coin.mp3'
    synthType: 'coin',
    volume: 0.55
  },

  // 적 처치(밟기/스톰프) 효과음
  enemyDefeat: {
    filePath: null, // 예: '/assets/sounds/stomp.mp3'
    synthType: 'enemyDefeat',
    volume: 0.6
  },

  // 낙사/피격 후 리스폰 효과음
  respawn: {
    filePath: null, // 예: '/assets/sounds/respawn.mp3'
    synthType: 'respawn',
    volume: 0.5
  },

  // 스테이지 클리어 팡파레 효과음
  clear: {
    filePath: null, // 예: '/assets/sounds/clear.mp3'
    synthType: 'clear',
    volume: 0.65
  },

  // 물음표 블록 머리 충돌(범프) 효과음
  blockHit: {
    filePath: null,
    synthType: 'blockHit',
    volume: 0.55
  },

  // 파워업 아이템(버섯) 출현 효과음
  powerupAppear: {
    filePath: null,
    synthType: 'powerupAppear',
    volume: 0.50
  },

  // 파워업 아이템 획득(슈퍼 마리오 성장) 효과음
  powerup: {
    filePath: null,
    synthType: 'powerup',
    volume: 0.60
  },

  // 파워업 상태에서 피격 축소(파워다운) 효과음
  powerdown: {
    filePath: null,
    synthType: 'powerdown',
    volume: 0.55
  },

  // 배경 음악 (BGM)
  bgm: {
    filePath: './assets/sounds/mainbgm.mp3', // 실제 파일 경로 설정
    synthType: 'bgm',
    volume: 0.22,
    loop: true
  }
};
