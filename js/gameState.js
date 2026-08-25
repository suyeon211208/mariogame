/**
 * 게임 진행 상태 관리 싱글톤 모듈 (localStorage 영속화 지원)
 */
const STORAGE_KEY_LEVEL = 'sm3d_current_level';
const STORAGE_KEY_TOTAL_SCORE = 'sm3d_total_score';

export class GameStateManager {
  constructor() {
    this.currentLevel = this.loadLevel();
    this.totalScore = this.loadTotalScore();
    this.levelCoins = 0;
  }

  loadLevel() {
    // URL 쿼리에 특정 seed나 레벨이 지정되지 않은 일반 진입/새로고침 시 기본 1레벨로 시작 (진행도 초기화 보장)
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.has('reset') || !params.has('resume')) {
        // 기본 진입 시 레벨 1로 초기화
        return 1;
      }
      const saved = localStorage.getItem(STORAGE_KEY_LEVEL);
      if (saved !== null && !isNaN(Number(saved))) {
        return Math.max(1, parseInt(saved, 10));
      }
    } catch (e) {
      console.warn('localStorage access failed:', e);
    }
    return 1;
  }

  loadTotalScore() {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.has('reset') || !params.has('resume')) {
        return 0;
      }
      const saved = localStorage.getItem(STORAGE_KEY_TOTAL_SCORE);
      if (saved !== null && !isNaN(Number(saved))) {
        return Math.max(0, parseInt(saved, 10));
      }
    } catch (e) {
      console.warn('localStorage access failed:', e);
    }
    return 0;
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY_LEVEL, this.currentLevel.toString());
      localStorage.setItem(STORAGE_KEY_TOTAL_SCORE, this.totalScore.toString());
    } catch (e) {
      console.warn('localStorage write failed:', e);
    }
  }

  /**
   * 스테이지 클리어 시 이번 레벨 코인을 누적 점수에 합산하고 다음 레벨로 승급
   * @param {number} earnedCoins 
   */
  completeCurrentLevel(earnedCoins) {
    this.levelCoins = earnedCoins;
    this.totalScore += earnedCoins;
    this.save();
  }

  /**
   * 다음 레벨로 전진
   */
  nextLevel() {
    this.currentLevel += 1;
    this.save();
  }

  /**
   * 레벨 리셋 (필요시)
   */
  resetGame() {
    this.currentLevel = 1;
    this.totalScore = 0;
    this.levelCoins = 0;
    this.save();
  }
}

export const gameState = new GameStateManager();
