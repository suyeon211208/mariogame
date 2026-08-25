import * as THREE from 'three';
import { PHYSICS, PLAYER_CONFIG, SPAWN_POINT, ROTATION_CONFIG, POWERUP_CONFIG } from './constants.js';
import { playJumpSound, playDoubleJumpSound, playRespawnSound, playEnemyDefeatSound, playCoinSound } from './audio.js';
import { createDustParticle, createSparkleParticle, createExplosionParticle } from './particles.js';
import { createProceduralPlayerMesh, loadGLTFPlayerModel } from './playerModel.js';
import { getFacingAngle, rotateTowardsAngle } from './utils/rotation.js';
import { hitQuestionBlock } from './questionBlocks.js';
import { removePowerUp } from './powerups.js';

/**
 * 하위 호환성을 위한 플레이어 메쉬 생성 헬퍼 함수
 * @param {number} [width=PLAYER_CONFIG.WIDTH]
 * @param {number} [height=PLAYER_CONFIG.HEIGHT]
 * @param {number} [depth=PLAYER_CONFIG.DEPTH]
 * @returns {THREE.Group}
 */
export function createPlayerMesh(width = PLAYER_CONFIG.WIDTH, height = PLAYER_CONFIG.HEIGHT, depth = PLAYER_CONFIG.DEPTH) {
  return createProceduralPlayerMesh(width, height, depth);
}

/**
 * 7단계 & 8단계: 플레이어 캐릭터 물리, GLTF 3D 모델 렌더링, 스쿼시&스트레치 및 충돌 처리 모듈
 */
export class Player {
  /**
   * @param {THREE.Scene} scene
   * @param {Object} [customSpawnPoint]
   * @param {THREE.Group} [preloadedModel]
   */
  constructor(scene, customSpawnPoint = null, preloadedModel = null) {
    this.scene = scene;
    
    // 스폰 지점 (레벨 JSON 지원)
    this.spawnPoint = customSpawnPoint 
      ? { ...customSpawnPoint } 
      : { ...SPAWN_POINT };

    // 캐릭터 기본 크기 규격 (AABB 물리 충돌 박스 기준)
    this.baseWidth = PLAYER_CONFIG.WIDTH;
    this.baseHeight = PLAYER_CONFIG.HEIGHT;
    this.baseDepth = PLAYER_CONFIG.DEPTH;

    this.width = this.baseWidth;
    this.height = this.baseHeight;
    this.depth = this.baseDepth;
    this.halfWidth = this.width / 2;
    this.halfHeight = this.height / 2;

    // 파워업 & 무적 상태
    this.isPoweredUp = false;
    this.isInvincible = false;
    this.invincibleTimer = 0;
    this.targetScaleMultiplier = 1.0;
    this.currentScaleMultiplier = 1.0;

    // 위치 및 속도 벡터
    this.position = new THREE.Vector3(this.spawnPoint.x, this.spawnPoint.y, this.spawnPoint.z);
    this.velocity = new THREE.Vector3(0, 0, 0);

    // 물리 및 점프 상태
    this.isGrounded = true;
    this.wasGrounded = true;
    this.jumpCount = 0;
    this.maxJumps = PHYSICS.MAX_JUMPS;

    // 게임 상태 (코인 수집 개수 및 클리어 여부)
    this.coins = 0;
    this.isControlsLocked = false;

    // 이동 파라미터
    this.acceleration = PLAYER_CONFIG.ACCELERATION;
    this.maxSpeed = PLAYER_CONFIG.MAX_SPEED;
    this.friction = PLAYER_CONFIG.FRICTION;

    // 방향 제어 (오른쪽: +90도 +π/2 rad, 왼쪽: -90도 -π/2 rad)
    this.facingDirection = 1;
    this.targetRotationY = ROTATION_CONFIG.FACING_ANGLES.RIGHT;

    // 코드 기반 절차적 미세 애니메이션 (스쿼시 & 스트레치, 달리기 보빙, 착지 임팩트)
    this.currentScale = new THREE.Vector3(1, 1, 1);
    this.walkCycleTimer = 0;
    this.idleCycleTimer = 0;

    // 1. 루트 메쉬 그룹 (위치 및 방향 회전 담당)
    this.mesh = new THREE.Group();
    this.mesh.name = 'player_root';
    this.mesh.rotation.y = ROTATION_CONFIG.FACING_ANGLES.RIGHT;

    // 2. 내부 비주얼 래퍼 그룹 (스쿼시&스트레치, 달리기 틸트 등 시각적 변형 담당)
    this.visualWrapper = new THREE.Group();
    this.visualWrapper.name = 'player_visual_wrapper';
    this.mesh.add(this.visualWrapper);

    // 3. 모델 적용 (사전 로드된 GLTF 모델 또는 즉각적인 절차적 큐브 메쉬)
    if (preloadedModel) {
      this.setModel(preloadedModel);
    } else {
      const defaultMesh = createProceduralPlayerMesh(this.width, this.height, this.depth);
      this.visualWrapper.add(defaultMesh);
      // 백그라운드 비동기 로드 시도
      this.loadModel();
    }

    this.scene.add(this.mesh);
    this.syncMeshTransform();
  }

  /**
   * 비주얼 래퍼에 새로운 3D 모델(GLTF 등) 교체 장착
   * @param {THREE.Group} newModel 
   */
  setModel(newModel) {
    if (!newModel) return;

    // 기존 자식 제거
    while (this.visualWrapper.children.length > 0) {
      this.visualWrapper.remove(this.visualWrapper.children[0]);
    }

    this.visualWrapper.add(newModel);
  }

  /**
   * GLTF 모델 비동기 로드 및 적용
   * @param {string} [modelPath='./assets/models/models.glb']
   */
  async loadModel(modelPath = './assets/models/models.glb') {
    const gltfGroup = await loadGLTFPlayerModel(modelPath, this.width, this.height, this.depth);
    if (gltfGroup) {
      this.setModel(gltfGroup);
    }
  }

  /**
   * 플레이어 3D 메쉬 생성 메서드 (호환성 유지)
   */
  createPlayerMesh() {
    return createProceduralPlayerMesh(this.width, this.height, this.depth);
  }

  /**
   * 점프 시 스쿼시 & 스트레치 발동 (Y축 수직으로 길어지고 X/Z축 압축)
   */
  triggerJumpSquash() {
    this.currentScale.set(0.82, 1.28, 0.82);
  }

  /**
   * 2단 점프 시 더 강한 스트레치 발동
   */
  triggerDoubleJumpSquash() {
    this.currentScale.set(0.76, 1.34, 0.76);
  }

  /**
   * 착지 시 스쿼시 발동 (Y축 쿵 눌리고 X/Z축 팽창 후 탄성 복원)
   */
  triggerLandSquash() {
    this.currentScale.set(1.22, 0.75, 1.22);
  }

  /**
   * 점프 실행 함수 (1단 및 2단 더블 점프 지원 + 효과음 & 발밑 먼지 파티클 + 스쿼시&스트레치)
   * @returns {boolean}
   */
  jump() {
    if (this.isControlsLocked) return false;
    if (this.jumpCount < this.maxJumps) {
      if (this.jumpCount === 0) {
        this.velocity.y = PHYSICS.JUMP_FORCE;
        playJumpSound();
        this.triggerJumpSquash();
      } else {
        this.velocity.y = PHYSICS.DOUBLE_JUMP_FORCE;
        playDoubleJumpSound();
        this.triggerDoubleJumpSquash();
      }

      // 발밑 먼지 파티클 생성
      createDustParticle(this.position, this.scene);

      this.jumpCount++;
      this.isGrounded = false;
      return true;
    }
    return false;
  }

  /**
   * 적을 밟았을 때 발생하는 살짝 튕겨오르는 리바운드 점프
   */
  bounce() {
    this.velocity.y = PHYSICS.JUMP_FORCE * 0.82;
    this.jumpCount = 1;
    this.isGrounded = false;
    playJumpSound();
    this.triggerJumpSquash();
    createDustParticle(this.position, this.scene);
  }

  /**
   * 중력 가속도 적용
   * @param {number} delta 
   */
  applyGravity(delta) {
    if (!this.isGrounded) {
      this.velocity.y += PHYSICS.GRAVITY * delta;
      if (this.velocity.y < PHYSICS.TERMINAL_VELOCITY) {
        this.velocity.y = PHYSICS.TERMINAL_VELOCITY;
      }
    }
  }

  /**
   * 낙사 또는 적 충돌 시 스폰 포인트로 위치 및 물리 상태 리셋 + 리스폰 효과음
   */
  respawn() {
    this.position.set(this.spawnPoint.x, this.spawnPoint.y, this.spawnPoint.z);
    this.velocity.set(0, 0, 0);
    this.isGrounded = true;
    this.wasGrounded = true;
    this.jumpCount = 0;
    this.facingDirection = 1;
    this.targetRotationY = ROTATION_CONFIG.FACING_ANGLES.RIGHT;
    this.mesh.rotation.y = ROTATION_CONFIG.FACING_ANGLES.RIGHT;
    this.currentScale.set(1, 1, 1);

    // 파워업 및 무적 상태 리셋
    this.isPoweredUp = false;
    this.isInvincible = false;
    this.invincibleTimer = 0;
    this.targetScaleMultiplier = 1.0;
    this.currentScaleMultiplier = 1.0;
    this.width = this.baseWidth;
    this.height = this.baseHeight;
    this.depth = this.baseDepth;
    this.halfWidth = this.width / 2;
    this.halfHeight = this.height / 2;
    if (this.visualWrapper) {
      this.visualWrapper.visible = true;
    }

    this.syncMeshTransform();
    playRespawnSound();
    console.log('🔄 플레이어가 스폰 포인트로 리스폰되었습니다.');
  }

  /**
   * 조작 잠금 (스테이지 클리어 시)
   */
  lockControls() {
    this.isControlsLocked = true;
    this.velocity.set(0, 0, 0);
  }

  /**
   * 수평(X축) 이동 및 플랫폼/블록 측면(Side) 충돌 판정
   * @param {number} delta 
   * @param {import('./input.js').Input} input 
   * @param {Array} [platforms] 
   * @param {Array} [questionBlocks]
   */
  updateHorizontalMovementAndCollisions(delta, input, platforms = [], questionBlocks = []) {
    const moveAxis = (!this.isControlsLocked && input) ? input.getHorizontalAxis() : 0;

    if (moveAxis !== 0) {
      const currentAcc = this.isGrounded 
        ? this.acceleration 
        : this.acceleration * PLAYER_CONFIG.AIR_CONTROL;

      this.velocity.x += moveAxis * currentAcc * delta;
      this.velocity.x = THREE.MathUtils.clamp(this.velocity.x, -this.maxSpeed, this.maxSpeed);

      this.facingDirection = moveAxis > 0 ? 1 : -1;
      this.targetRotationY = getFacingAngle(this.facingDirection);
    } else {
      const currentFriction = this.isGrounded 
        ? this.friction 
        : this.friction * 0.5;

      if (this.velocity.x > 0) {
        this.velocity.x = Math.max(0, this.velocity.x - currentFriction * delta);
      } else if (this.velocity.x < 0) {
        this.velocity.x = Math.min(0, this.velocity.x + currentFriction * delta);
      }
    }

    // X축 이동 적용
    const deltaX = this.velocity.x * delta;
    this.position.x += deltaX;

    const obstacles = [...platforms, ...questionBlocks];

    // 플랫폼 및 블록 측면(Side) 충돌 판정
    if (obstacles.length > 0) {
      const pMinY = this.position.y - this.halfHeight;
      const pMaxY = this.position.y + this.halfHeight;

      for (const obs of obstacles) {
        const obsMinY = obs.minY !== undefined ? obs.minY : (obs.y - obs.height / 2);
        const obsMaxY = obs.maxY !== undefined ? obs.maxY : (obs.y + obs.height / 2);
        const obsMinX = obs.minX !== undefined ? obs.minX : (obs.x - obs.width / 2);
        const obsMaxX = obs.maxX !== undefined ? obs.maxX : (obs.x + obs.width / 2);

        const overlapY = (pMinY < obsMaxY - 0.08) && (pMaxY > obsMinY + 0.08);

        if (overlapY) {
          const pMinX = this.position.x - this.halfWidth;
          const pMaxX = this.position.x + this.halfWidth;

          if (deltaX > 0 && pMaxX > obsMinX && pMinX < obsMinX) {
            this.position.x = obsMinX - this.halfWidth;
            this.velocity.x = 0;
          } else if (deltaX < 0 && pMinX < obsMaxX && pMaxX > obsMaxX) {
            this.position.x = obsMaxX + this.halfWidth;
            this.velocity.x = 0;
          }
        }
      }
    }
  }

  /**
   * 수직(Y축) 이동 및 바닥/플랫폼 충돌 판정 (Top 착지 및 Bottom 머리 충돌)
   * @param {number} delta 
   * @param {Array} [platforms] 
   * @param {Array} [questionBlocks]
   * @param {import('./ui.js').GameUI} [ui]
   * @param {Array} [powerupsList]
   */
  updateVerticalMovementAndCollisions(delta, platforms = [], questionBlocks = [], ui = null, powerupsList = []) {
    const deltaY = this.velocity.y * delta;
    this.position.y += deltaY;

    let landed = false;
    const pMinX = this.position.x - this.halfWidth;
    const pMaxX = this.position.x + this.halfWidth;
    const pMinY = this.position.y - this.halfHeight;
    const pMaxY = this.position.y + this.halfHeight;

    // 1. 물음표 블록 충돌 검사 (머리 타격 Bottom bump 및 상단 Top 착지)
    if (questionBlocks && questionBlocks.length > 0) {
      for (const block of questionBlocks) {
        const overlapX = (pMaxX > block.minX + 0.08) && (pMinX < block.maxX - 0.08);

        if (overlapX) {
          // (A) 상승 중 아래에서 머리로 쳤을 때 (Bottom bump)
          if (this.velocity.y > 0) {
            const prevMaxY = pMaxY - deltaY;
            if (pMaxY >= block.minY && prevMaxY <= block.minY + 0.35) {
              this.position.y = block.minY - this.halfHeight;
              this.velocity.y = 0;
              hitQuestionBlock(block, this, this.scene, ui, powerupsList);
              break;
            }
          }
          // (B) 하강 중 물음표 블록 상단에 착지했을 때 (Top 착지)
          else if (this.velocity.y <= 0) {
            const prevMinY = pMinY - deltaY;
            if (pMinY <= block.maxY && prevMinY >= block.maxY - 0.35) {
              this.position.y = block.maxY + this.halfHeight;
              this.velocity.y = 0;
              this.isGrounded = true;
              this.jumpCount = 0;
              landed = true;
              break;
            }
          }
        }
      }
    }

    // 2. 공중 플랫폼 충돌 검사
    if (!landed && platforms && platforms.length > 0) {
      for (const plat of platforms) {
        const overlapX = (pMaxX > plat.minX + 0.05) && (pMinX < plat.maxX - 0.05);

        if (overlapX) {
          // (A) 하강 중 상단(Top) 착지 판정
          if (this.velocity.y <= 0) {
            const prevMinY = pMinY - deltaY;
            if (pMinY <= plat.maxY && prevMinY >= plat.maxY - 0.35) {
              this.position.y = plat.maxY + this.halfHeight;
              this.velocity.y = 0;
              this.isGrounded = true;
              this.jumpCount = 0;
              landed = true;
              break;
            }
          }
          // (B) 상승 중 하단(Bottom) 머리 부딪힘 판정
          else if (this.velocity.y > 0) {
            const prevMaxY = pMaxY - deltaY;
            if (pMaxY >= plat.minY && prevMaxY <= plat.minY + 0.35) {
              this.position.y = plat.minY - this.halfHeight;
              this.velocity.y = 0;
              break;
            }
          }
        }
      }
    }

    // 3. 기본 지면(GROUND_Y) 충돌 검사
    if (!landed) {
      const currentBottomY = this.position.y - this.halfHeight;
      if (currentBottomY <= PHYSICS.GROUND_Y) {
        this.position.y = PHYSICS.GROUND_Y + this.halfHeight;
        this.velocity.y = 0;
        this.isGrounded = true;
        this.jumpCount = 0;
        landed = true;
      } else {
        this.isGrounded = false;
      }
    }

    // 착지 순간 스쿼시 애니메이션 트리거
    if (!this.wasGrounded && landed) {
      this.triggerLandSquash();
      createDustParticle(this.position, this.scene);
    }
    this.wasGrounded = this.isGrounded;

    // 4. 낙사(Fall-off) 감지 및 리스폰
    if (this.position.y < PHYSICS.RESPAWN_Y) {
      this.respawn();
    }
  }

  /**
   * 적(굼바) 충돌 판정 (위에서 밟기 vs 파워업 축소/무적 vs 피격 리스폰)
   * @param {Array} enemies 
   */
  checkEnemyCollisions(enemies = []) {
    if (!enemies || enemies.length === 0 || this.isControlsLocked) return;

    const pMinX = this.position.x - this.halfWidth * 0.85;
    const pMaxX = this.position.x + this.halfWidth * 0.85;
    const pMinY = this.position.y - this.halfHeight;
    const pMaxY = this.position.y + this.halfHeight;

    for (const enemy of enemies) {
      if (!enemy.isAlive) continue;

      const eHalfWidth = (enemy.width || 0.9) / 2;
      const eHalfHeight = (enemy.height || 0.9) / 2;
      const eMinX = enemy.x - eHalfWidth;
      const eMaxX = enemy.x + eHalfWidth;
      const eMinY = enemy.y - eHalfHeight;
      const eMaxY = enemy.y + eHalfHeight;

      const overlapX = (pMaxX > eMinX) && (pMinX < eMaxX);
      const overlapY = (pMaxY > eMinY) && (pMinY < eMaxY);

      if (overlapX && overlapY) {
        const isStomp = (this.velocity.y <= 0) && (pMinY >= enemy.y - 0.1);

        if (isStomp) {
          enemy.isAlive = false;
          const enemyPos = {
            x: enemy.x,
            y: enemy.y,
            z: enemy.z || 0
          };
          if (enemy.mesh && enemy.mesh.parent) {
            enemy.mesh.parent.remove(enemy.mesh);
          }

          // 효과음 & 폭발 파티클 재생
          playEnemyDefeatSound();
          createExplosionParticle(enemyPos, this.scene);

          this.bounce();
          console.log('👾 적을 밟아 처치했습니다!');
        } else {
          // 피격 상황
          if (this.isInvincible) {
            // 무적 상태인 경우 피해 무시
            continue;
          }

          if (this.isPoweredUp) {
            // 파워업 상태에서 피격: 원래 크기로 축소 및 2초 무적 부여
            removePowerUp(this);
            // 살짝 튕겨남(넉백)
            this.velocity.y = 6.0;
            this.velocity.x = -this.facingDirection * 3.2;
            break;
          } else {
            console.log('💥 적에게 피격당했습니다! 스폰 포인트로 리셋합니다.');
            this.respawn();
            break;
          }
        }
      }
    }
  }

  /**
   * 코인 수집 충돌 판정
   * @param {Array} coins 
   * @param {import('./ui.js').GameUI} [ui] 
   */
  checkCoinCollisions(coins = [], ui = null) {
    if (!coins || coins.length === 0 || this.isControlsLocked) return;

    const pMinX = this.position.x - this.halfWidth;
    const pMaxX = this.position.x + this.halfWidth;
    const pMinY = this.position.y - this.halfHeight;
    const pMaxY = this.position.y + this.halfHeight;

    for (const coin of coins) {
      if (coin.collected) continue;

      const cRadius = coin.radius || 0.35;
      const cMinX = coin.x - cRadius;
      const cMaxX = coin.x + cRadius;
      const cMinY = coin.y - cRadius;
      const cMaxY = coin.y + cRadius;

      const overlapX = (pMaxX > cMinX) && (pMinX < cMaxX);
      const overlapY = (pMaxY > cMinY) && (pMinY < cMaxY);

      if (overlapX && overlapY) {
        coin.collected = true;
        this.coins += 1;

        const coinPos = {
          x: coin.x,
          y: coin.y,
          z: coin.z || 0
        };

        if (coin.mesh && coin.mesh.parent) {
          coin.mesh.parent.remove(coin.mesh);
        }

        // 효과음 및 반짝임 파티클 재생
        playCoinSound();
        createSparkleParticle(coinPos, this.scene);

        if (ui) {
          ui.updateScore(this.coins);
          ui.playScoreEffect();
        }

        console.log(`🪙 코인 수집! 현재 보유 코인: ${this.coins}`);
      }
    }
  }

  /**
   * 플레이어 메인 업데이트 루프 (물리, 입력, 충돌, 절차적 미세 애니메이션)
   * @param {number} delta 
   * @param {import('./input.js').Input} input 
   * @param {Array} [platforms] 
   * @param {Array} [enemies] 
   * @param {Array} [coins] 
   * @param {import('./ui.js').GameUI} [ui] 
   * @param {Array} [questionBlocks]
   * @param {Array} [powerupsList]
   */
  update(delta, input, platforms = [], enemies = [], coins = [], ui = null, questionBlocks = [], powerupsList = []) {
    // 1. 점프 입력 버퍼 처리
    if (!this.isControlsLocked && input) {
      if (input.consumeJumpTrigger()) {
        this.jump();
      }
    }

    // 2. 중력 적용
    this.applyGravity(delta);

    // 3. 수평 이동 및 벽(Side) 충돌 처리
    this.updateHorizontalMovementAndCollisions(delta, input, platforms, questionBlocks);

    // 4. 수직 이동 및 착지(Top)/머리(Bottom)/바닥 충돌 처리 + 물음표 블록 머리 타격
    this.updateVerticalMovementAndCollisions(delta, platforms, questionBlocks, ui, powerupsList);

    // 5. 적 충돌 판정
    this.checkEnemyCollisions(enemies);

    // 6. 코인 수집 판정
    this.checkCoinCollisions(coins, ui);

    // 7. 2.5D 고정 (z축 0)
    this.position.z = 0;

    // 8. 방향 회전 보간 (부드러운 좌우 턴)
    this.updateFacingDirection(delta);

    // 9. 절차적 미세 애니메이션 (스쿼시&스트레치, 파워업 스케일 성장, 무적 깜빡임)
    this.updateVisualAnimations(delta);

    // 10. 3D 메쉬 트랜스폼 동기화
    this.syncMeshTransform();
  }

  /**
   * 이동 방향에 따른 좌우 Y축 부드러운 회전 보간 (lerp)
   * - 오른쪽 이동: +90도 (+π/2 rad)
   * - 왼쪽 이동: -90도 (-π/2 rad)
   * - 정지 상태: 마지막 바라보던 각도 유지
   * @param {number} delta 
   */
  updateFacingDirection(delta) {
    rotateTowardsAngle(this.mesh, this.targetRotationY, delta, ROTATION_CONFIG.ROTATION_LERP_SPEED);
  }

  /**
   * 플레이어 회전 갱신 헬퍼 함수
   * @param {number} delta 
   */
  updatePlayerRotation(delta) {
    this.updateFacingDirection(delta);
  }

  /**
   * 코드 기반 절차적 미세 애니메이션
   * - 점프/착지 스쿼시&스트레치 복원
   * - 파워업 스케일 확대/축소 보간
   * - 무적 타이머 및 깜빡임(Blinking)
   * - 달리기 시 발구름(Hop) 및 전방 기울임(Lean Tilt)
   * - 대기(Idle) 시 부드러운 호흡 애니메이션
   * @param {number} delta 
   */
  updateVisualAnimations(delta) {
    if (!this.visualWrapper) return;

    // 1. 파워업 스케일 배율 보간 및 충돌 박스 업데이트
    this.currentScaleMultiplier = THREE.MathUtils.lerp(
      this.currentScaleMultiplier,
      this.targetScaleMultiplier,
      Math.min(1.0, 10.0 * delta)
    );
    this.width = this.baseWidth * this.currentScaleMultiplier;
    this.height = this.baseHeight * this.currentScaleMultiplier;
    this.depth = this.baseDepth * this.currentScaleMultiplier;
    this.halfWidth = this.width / 2;
    this.halfHeight = this.height / 2;

    // 2. 무적 상태 타이머 및 깜빡임 효과
    if (this.isInvincible) {
      this.invincibleTimer -= delta;
      if (this.invincibleTimer <= 0) {
        this.isInvincible = false;
        this.visualWrapper.visible = true;
      } else {
        // 초당 약 18회 빠른 깜빡임
        this.visualWrapper.visible = (Math.floor(this.invincibleTimer * 18) % 2 === 0);
      }
    } else {
      this.visualWrapper.visible = true;
    }

    // 3. 스쿼시 & 스트레치 탄성 복원 (목표 크기 1.0으로 수렴)
    const springSpeed = 15.0;
    this.currentScale.x = THREE.MathUtils.lerp(this.currentScale.x, 1.0, Math.min(1.0, springSpeed * delta));
    this.currentScale.y = THREE.MathUtils.lerp(this.currentScale.y, 1.0, Math.min(1.0, springSpeed * delta));
    this.currentScale.z = THREE.MathUtils.lerp(this.currentScale.z, 1.0, Math.min(1.0, springSpeed * delta));
    
    // 파워업 배율과 스쿼시 스케일 합성 적용
    this.visualWrapper.scale.set(
      this.currentScale.x * this.currentScaleMultiplier,
      this.currentScale.y * this.currentScaleMultiplier,
      this.currentScale.z * this.currentScaleMultiplier
    );

    // 4. 이동/공중/대기 시 모션 효과
    const speedX = Math.abs(this.velocity.x);

    if (this.isGrounded && speedX > 0.4) {
      // 달리기 중: 발구름 바운스 & 진행 방향으로 살짝 전방 기울임
      this.walkCycleTimer += delta * speedX * 2.8;
      const hop = Math.abs(Math.sin(this.walkCycleTimer)) * 0.07 * this.currentScaleMultiplier;
      const lean = -Math.sign(this.velocity.x) * 0.08;

      this.visualWrapper.position.y = hop;
      this.visualWrapper.rotation.z = THREE.MathUtils.lerp(
        this.visualWrapper.rotation.z,
        lean,
        Math.min(1.0, 16.0 * delta)
      );
    } else if (!this.isGrounded) {
      // 공중 체공 중: 수직 속도에 따른 미세 틸트
      const airLean = -this.velocity.x * 0.015;
      this.visualWrapper.position.y = THREE.MathUtils.lerp(this.visualWrapper.position.y, 0, Math.min(1.0, 10.0 * delta));
      this.visualWrapper.rotation.z = THREE.MathUtils.lerp(
        this.visualWrapper.rotation.z,
        airLean,
        Math.min(1.0, 8.0 * delta)
      );
    } else {
      // 대기(Idle) 중: 잔잔한 호흡 모션
      this.idleCycleTimer += delta * 2.5;
      this.visualWrapper.position.y = Math.sin(this.idleCycleTimer) * 0.02 * this.currentScaleMultiplier;
      this.visualWrapper.rotation.z = THREE.MathUtils.lerp(
        this.visualWrapper.rotation.z,
        0,
        Math.min(1.0, 12.0 * delta)
      );
    }
  }

  /**
   * 논리적 position을 3D Mesh에 동기화
   */
  syncMeshTransform() {
    this.mesh.position.copy(this.position);
  }

  /**
   * 자원 해제
   */
  dispose() {
    if (this.mesh && this.scene) {
      this.scene.remove(this.mesh);
    }
  }
}
