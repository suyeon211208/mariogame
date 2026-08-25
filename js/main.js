import * as THREE from 'three';
import { createScene, createCamera, createLights, createGround } from './scene.js';
import { loadLevel } from './levelLoader.js';
import { generateProceduralPlatforms, generateEnemiesAndCoins, generateQuestionBlocks, getActiveSeed, getDifficultyParams, validateFullPath } from './levelGenerator.js';
import { createPlatforms } from './platforms.js';
import { createEnemies, updateEnemies } from './enemies.js';
import { createCoins, updateCoins } from './coins.js';
import { createQuestionBlocks, updateQuestionBlocks } from './questionBlocks.js';
import { updatePowerUps } from './powerups.js';
import { createUnderwaterDecorations } from './decorations.js';
import { createGoal, checkGoalCollision } from './goal.js';
import { GameUI } from './ui.js';
import { Player } from './player.js';
import { loadGLTFPlayerModel } from './playerModel.js';
import { loadEnemyModel } from './enemyModel.js';
import { Input } from './input.js';
import { TouchControls } from './touchControls.js';
import { updateCamera } from './camera.js';
import { gameState } from './gameState.js';
import { playClearSound, playBGM } from './audio.js';
import { updateParticles, createClearConfetti, clearAllParticles } from './particles.js';

/**
 * 8단계 & 9단계: 메인 애플리케이션 (물음표 블록 & 파워업 & 무한 레벨 진행)
 */
class GameApp {
  constructor() {
    this.container = document.getElementById('game-container') || document.body;
    this.clock = new THREE.Clock();
    
    this.currentLevelPath = './levels/stage1.json';
    this.levelData = null;
    this.activeSeed = getActiveSeed(gameState.currentLevel);

    this.cachedPlayerModel = null;
    this.cachedEnemyModelTemplate = null;

    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.lights = null;
    this.groundData = null;
    this.decorations = null;
    this.platformData = null;
    this.enemyData = null;
    this.coinData = null;
    this.questionBlockData = null;
    this.powerups = [];
    this.goalData = null;
    this.ui = null;
    this.input = null;
    this.touchControls = null;
    this.player = null;
    this.isStageCleared = false;
    this.animationFrameId = null;

    this.setupModalButtons();
    this.init();
  }

  /**
   * 모달 버튼 및 상단 설정 드롭다운 메뉴(진행도 초기화, 랜덤 시드, 사운드, 터치패드) 리스너 등록
   */
  setupModalButtons() {
    // ⚙️ 설정 드롭다운 토글 제어
    const settingsTriggerBtn = document.getElementById('btn-settings-trigger');
    const settingsMenuList = document.getElementById('settings-menu-list');
    const settingsWrapper = document.getElementById('settings-dropdown-wrapper');

    if (settingsTriggerBtn && settingsMenuList) {
      settingsTriggerBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = settingsMenuList.classList.toggle('open');
        settingsTriggerBtn.classList.toggle('active', isOpen);
        settingsTriggerBtn.setAttribute('aria-expanded', String(isOpen));
      });

      // 바깥 영역 클릭 시 드롭다운 닫기
      document.addEventListener('click', (e) => {
        if (settingsWrapper && !settingsWrapper.contains(e.target)) {
          settingsMenuList.classList.remove('open');
          settingsTriggerBtn.classList.remove('active');
          settingsTriggerBtn.setAttribute('aria-expanded', 'false');
        }
      });

      // ESC 키로 닫기
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          settingsMenuList.classList.remove('open');
          settingsTriggerBtn.classList.remove('active');
          settingsTriggerBtn.setAttribute('aria-expanded', 'false');
        }
      });
    }

    const nextBtn = document.getElementById('btn-next-level');
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        this.goToNextLevel();
      });
    }

    const retryBtn = document.getElementById('btn-retry-level');
    if (retryBtn) {
      retryBtn.addEventListener('click', () => {
        this.restartLevel();
      });
    }

    const toggleTouchBtn = document.getElementById('btn-toggle-touch');
    if (toggleTouchBtn) {
      toggleTouchBtn.addEventListener('click', () => {
        if (this.touchControls) {
          this.touchControls.toggle();
        }
      });
    }

    // 진행도 초기화 버튼 (Level 1, 누적 점수 0으로 즉시 초기화 및 스테이지 재시작)
    const resetSaveBtn = document.getElementById('btn-reset-save');
    if (resetSaveBtn) {
      resetSaveBtn.addEventListener('click', () => {
        gameState.resetGame();
        try {
          localStorage.clear();
        } catch (_) {}
        // URL 쿼리 파라미터가 있을 경우 깨끗하게 제거
        if (window.location.search) {
          window.history.replaceState({}, document.title, window.location.pathname);
        }
        this.activeSeed = getActiveSeed(1);
        this.restartLevel();
        if (this.ui) {
          this.ui.updateHUD(1, 0, 0);
        }
      });
    }

    // 랜덤 시드 버튼 (새로운 랜덤 시드 기반으로 맵 재구성)
    const randomSeedBtn = document.getElementById('btn-random-seed');
    if (randomSeedBtn) {
      randomSeedBtn.addEventListener('click', () => {
        const newSeed = Math.floor(Math.random() * 90000) + 10000;
        const newUrl = window.location.pathname + '?seed=' + newSeed;
        window.history.pushState({}, '', newUrl);
        this.activeSeed = newSeed;
        this.restartLevel();
      });
    }
  }

  /**
   * 다음 레벨로 전진하여 맵 재생성
   */
  goToNextLevel() {
    gameState.nextLevel();
    this.activeSeed = getActiveSeed(gameState.currentLevel);
    this.restartLevel();
  }

  /**
   * 동일 레벨 또는 새 레벨로 리셋
   */
  restartLevel() {
    // 이전 애니메이션 프레임 취소
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }

    // 잔여 파티클 청소
    if (this.scene) {
      clearAllParticles(this.scene);
    }

    // 클리어 모달 닫기
    const clearModal = document.getElementById('stage-clear-modal');
    if (clearModal) {
      clearModal.classList.remove('active');
      clearModal.classList.add('hidden');
    }

    this.isStageCleared = false;
    this.init();
  }

  async init() {
    try {
      this.activeSeed = getActiveSeed(gameState.currentLevel);
      const diffParams = getDifficultyParams(gameState.currentLevel);

      // 1. 레벨 JSON 기본 구조 로드
      this.levelData = await loadLevel(this.currentLevelPath);

      // 2. 고정 플랫폼과 절차적 중간 플랫폼 조합 (레벨 번호 반영)
      const fixedStart = this.levelData.fixedStartPlatforms || [];
      const fixedEnd = this.levelData.fixedEndPlatforms || [];

      const startAnchor = fixedStart[fixedStart.length - 1] || { x: 5.0, y: 1.4, width: 3.5 };
      const endAnchor = fixedEnd[0] || { x: 71.0, y: 2.5, width: 3.6 };

      // 레벨 난이도 연동 절차적 플랫폼 생성
      const proceduralPlatforms = generateProceduralPlatforms(
        startAnchor,
        endAnchor,
        this.activeSeed,
        gameState.currentLevel
      );

      // 전체 발판 목록 병합
      let allPlatforms = [
        ...fixedStart,
        ...proceduralPlatforms,
        ...fixedEnd
      ];

      // 🛡️ 전체 경로 검증(Pathfinding Validation) 및 문제 구간 자동 보정
      const validationResult = validateFullPath(
        allPlatforms,
        gameState.currentLevel,
        this.activeSeed,
        diffParams
      );
      allPlatforms = validationResult.validatedPlatforms;

      console.log(`🎲 [LevelGenerator] Level: ${gameState.currentLevel} | Seed: ${this.activeSeed} | 최종 검증 발판: ${allPlatforms.length}개 | 최대 간격: ${diffParams.maxGap}m | 최대 높이차: ${diffParams.maxHeightDiff}m`);

      // 3. 레벨 난이도 연동 적과 코인 동적 생성
      const dynamicEntities = generateEnemiesAndCoins(
        allPlatforms,
        this.activeSeed,
        gameState.currentLevel
      );

      // 3D 모델(플레이어 & 상어 적) 병렬 비동기 로드 (최소 로딩 지연을 위한 Promise.all 병렬 처리)
      if (!this.cachedPlayerModel || !this.cachedEnemyModelTemplate) {
        const [playerModel, enemyModelTemplate] = await Promise.all([
          loadGLTFPlayerModel('./assets/models/models.glb'),
          loadEnemyModel('./assets/models/shark.glb')
        ]);
        this.cachedPlayerModel = playerModel;
        this.cachedEnemyModelTemplate = enemyModelTemplate;
      }

      // 4. 씬 생성
      this.scene = createScene();

      // 5. 2.5D 사이드뷰 카메라 생성
      const aspect = window.innerWidth / window.innerHeight;
      this.camera = createCamera(aspect);

      // 6. 조명 및 그림자 설정
      this.lights = createLights(this.scene);

      // 7. 해저 모래 바닥 및 산호초/기포 장식물 생성
      this.groundData = createGround(this.scene);
      this.decorations = createUnderwaterDecorations(this.scene, this.activeSeed);

      // 8. 플랫폼 메쉬 생성
      this.platformData = createPlatforms(this.scene, allPlatforms);

      // 9. 물음표 블록(? Block) 데이터 생성 및 메쉬 등록
      const questionBlocksData = generateQuestionBlocks(allPlatforms, this.activeSeed, gameState.currentLevel);
      this.questionBlockData = createQuestionBlocks(this.scene, questionBlocksData);
      this.powerups = [];

      // 10. 적(Enemies) 메쉬 생성 (상어 shark.glb 템플릿 clone 적용)
      this.enemyData = createEnemies(this.scene, dynamicEntities.enemies, this.cachedEnemyModelTemplate);

      // 11. 코인(Coins) 메쉬 생성
      this.coinData = createCoins(this.scene, dynamicEntities.coins);

      // 12. 골 지점(Goal Flag) 생성
      if (this.levelData.goalPoint) {
        this.goalData = createGoal(this.scene, this.levelData.goalPoint);
      }

      // 13. HTML 점수 및 HUD UI 매니저 초기화
      this.ui = new GameUI();
      this.ui.updateHUD(gameState.currentLevel, 0, gameState.totalScore);

      // 14. 키보드 및 터치 입력 매니저 초기화
      if (!this.input) {
        this.input = new Input();
      }
      if (!this.touchControls) {
        this.touchControls = new TouchControls(this.input);
      }

      // 15. 플레이어 인스턴스 생성 (JSON 스폰 지점 반영 및 복제된 3D 모델 적용)
      const playerModelInstance = this.cachedPlayerModel ? this.cachedPlayerModel.clone(true) : null;
      this.player = new Player(this.scene, this.levelData.spawnPoint, playerModelInstance);

      // 16. WebGL 렌더러 생성 또는 갱신
      if (!this.renderer) {
        this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.05;

        const existingCanvas = this.container.querySelector('canvas');
        if (existingCanvas) {
          this.container.removeChild(existingCanvas);
        }
        this.container.appendChild(this.renderer.domElement);

        window.addEventListener('resize', this.onWindowResize.bind(this));
      }

      // 17. 시드 정보 HUD 갱신
      this.updateSeedHUD(this.activeSeed, allPlatforms.length, gameState.currentLevel);

      // 18. 렌더 루프 시작
      this.clock.start();
      this.render = this.render.bind(this);
      this.animationFrameId = requestAnimationFrame(this.render);

      console.log(`🎮 [GameApp] Level ${gameState.currentLevel} 가 정상 로드되었습니다.`);
    } catch (error) {
      console.error('❌ 게임 초기화 실패:', error);
      const errorDiv = document.createElement('div');
      errorDiv.style.position = 'absolute';
      errorDiv.style.top = '50%';
      errorDiv.style.left = '50%';
      errorDiv.style.transform = 'translate(-50%, -50%)';
      errorDiv.style.background = '#ef4444';
      errorDiv.style.color = '#fff';
      errorDiv.style.padding = '20px';
      errorDiv.style.borderRadius = '8px';
      errorDiv.style.fontWeight = 'bold';
      errorDiv.textContent = `레벨 데이터를 불러오지 못했습니다: ${error.message}`;
      document.body.appendChild(errorDiv);
    }
  }

  /**
   * HUD에 시드 번호 및 플랫폼 정보 반영
   */
  updateSeedHUD(seed, platCount, level) {
    const seedBadge = document.getElementById('seed-badge');
    if (seedBadge) {
      seedBadge.textContent = `Lv.${level} | Seed: ${seed} (${platCount} Plat)`;
    }
  }

  /**
   * 브라우저 창 크기 변경 대응
   */
  onWindowResize() {
    if (!this.camera || !this.renderer) return;

    const width = window.innerWidth;
    const height = window.innerHeight;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  /**
   * 렌더 루프 (초당 60fps)
   */
  render() {
    this.animationFrameId = requestAnimationFrame(this.render);

    const delta = Math.min(this.clock.getDelta(), 0.1);

    const platforms = this.platformData ? this.platformData.platforms : [];
    const questionBlocks = this.questionBlockData ? this.questionBlockData.blocks : [];
    const enemies = this.enemyData ? this.enemyData.enemies : [];
    const coins = this.coinData ? this.coinData.coins : [];

    // 1. 적 순찰 이동
    updateEnemies(enemies, delta);

    // 2. 코인 회전 애니메이션
    updateCoins(coins, delta);

    // 3. 물음표 블록(? Block) 타격 바운스 애니메이션
    updateQuestionBlocks(questionBlocks, delta);

    // 4. 파워업(슈퍼 버섯) 팝업/낙하 및 플레이어 획득 판정
    if (this.powerups && this.powerups.length > 0) {
      updatePowerUps(this.powerups, delta, this.player, this.scene, this.ui);
    }

    // 5. 플레이어 물리, 블록 타격, 파워업 및 충돌 업데이트
    if (this.player && this.input) {
      this.player.update(delta, this.input, platforms, enemies, coins, this.ui, questionBlocks, this.powerups);
    }

    // 4. 골 지점(깃발) 도달 판정 및 스테이지 클리어 처리
    if (!this.isStageCleared && this.goalData && this.player) {
      if (checkGoalCollision(this.player, this.goalData)) {
        this.isStageCleared = true;
        this.player.lockControls();
        
        if (this.goalData.flagMesh) {
          this.goalData.flagMesh.position.y = 1.2;
        }

        // 효과음 및 축하 색종이(Confetti) 파티클 재생
        playClearSound();
        createClearConfetti(this.player.position, this.scene);

        // 획득 코인을 누적 점수에 반영 및 저장
        const earnedCoins = this.player.coins;
        gameState.completeCurrentLevel(earnedCoins);

        if (this.ui) {
          const stageName = `World 1-${gameState.currentLevel} (Seed: ${this.activeSeed})`;
          this.ui.showStageClear(earnedCoins, gameState.totalScore, gameState.currentLevel, stageName);
        }

        console.log(`🏁 [STAGE CLEAR] Level ${gameState.currentLevel} 클리어! 획득 코인: ${earnedCoins}, 총 누적 점수: ${gameState.totalScore}`);
      }
    }

    // 5. 파티클 이펙트 및 해저 장식물(해초 흔들림/기포) 업데이트
    if (this.scene) {
      updateParticles(delta, this.scene);
    }
    if (this.decorations && this.decorations.update) {
      this.decorations.update(delta);
    }

    // 6. 2.5D 카메라 팔로우 업데이트
    if (this.camera && this.player) {
      const bounds = this.levelData ? this.levelData.cameraBounds : null;
      updateCamera(this.camera, this.player, delta, bounds);
    }

    // 7. 씬 렌더링
    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }
}

// DOM 준비 완료 시 게임 인스턴스 실행
window.addEventListener('DOMContentLoaded', () => {
  window.gameApp = new GameApp();
});
