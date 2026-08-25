import * as THREE from 'three';
import { POWERUP_CONFIG } from './constants.js';
import { playPowerupSound, playPowerdownSound } from './audio.js';
import { createSparkleParticle } from './particles.js';

/**
 * 슈퍼 버섯(파워업) 3D 메쉬 생성
 * - 갓(Cap): 레드 돔 + 흰색 도트 장식
 * - 대(Stem): 아이보리 원기둥
 * - 눈(Eyes): 전면 귀여운 검은 타원
 * @returns {THREE.Group}
 */
export function createMushroomMesh() {
  const group = new THREE.Group();
  group.name = 'powerup_mushroom';

  // 1. 버섯 대 (Stem)
  const stemGeo = new THREE.CylinderGeometry(0.24, 0.28, 0.32, 16);
  const stemMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    roughness: 0.5,
    metalness: 0.1
  });
  const stemMesh = new THREE.Mesh(stemGeo, stemMat);
  stemMesh.position.y = 0.16;
  stemMesh.castShadow = true;
  stemMesh.receiveShadow = true;
  group.add(stemMesh);

  // 2. 버섯 갓 (Cap) - 둥근 돔 형태
  const capGeo = new THREE.SphereGeometry(0.42, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const capMat = new THREE.MeshStandardMaterial({
    color: 0xef4444, // 슈퍼 마리오 레드
    roughness: 0.35,
    metalness: 0.15
  });
  const capMesh = new THREE.Mesh(capGeo, capMat);
  capMesh.position.y = 0.28;
  capMesh.castShadow = true;
  group.add(capMesh);

  // 3. 버섯 갓 흰색 도트 장식 (Top & Sides)
  const dotMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.4
  });

  // 상단 도트
  const topDotGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.04, 16);
  const topDot = new THREE.Mesh(topDotGeo, dotMat);
  topDot.position.y = 0.69;
  group.add(topDot);

  // 좌우/앞뒤 도트들
  const sideDotGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.04, 12);
  
  const frontDot = new THREE.Mesh(sideDotGeo, dotMat);
  frontDot.position.set(0, 0.48, 0.38);
  frontDot.rotation.x = Math.PI / 3;
  group.add(frontDot);

  const leftDot = new THREE.Mesh(sideDotGeo, dotMat);
  leftDot.position.set(-0.38, 0.48, 0);
  leftDot.rotation.z = -Math.PI / 3;
  group.add(leftDot);

  const rightDot = new THREE.Mesh(sideDotGeo, dotMat);
  rightDot.position.set(0.38, 0.48, 0);
  rightDot.rotation.z = Math.PI / 3;
  group.add(rightDot);

  // 4. 눈 (Eyes)
  const eyeGeo = new THREE.CapsuleGeometry ? new THREE.CapsuleGeometry(0.035, 0.08, 4, 8) : new THREE.CylinderGeometry(0.035, 0.035, 0.12, 8);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111827 });
  
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.11, 0.22, 0.26);
  group.add(leftEye);

  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.11, 0.22, 0.26);
  group.add(rightEye);

  return group;
}

/**
 * 파워업 아이템 인스턴스 생성
 * @param {THREE.Scene} scene 
 * @param {{ x: number, y: number, z?: number }} position 
 * @param {string} [type='mushroom']
 * @returns {Object}
 */
export function createPowerUp(scene, position, type = 'mushroom') {
  const mesh = createMushroomMesh();
  mesh.position.set(position.x, position.y, position.z || 0.0);
  scene.add(mesh);

  return {
    type,
    x: position.x,
    y: position.y,
    z: position.z || 0.0,
    baseY: position.y,
    targetY: position.y + 0.85,
    vy: POWERUP_CONFIG.POP_SPEED,
    radius: POWERUP_CONFIG.MUSHROOM_RADIUS,
    mesh,
    isPopping: true,
    collected: false,
    timer: 0
  };
}

/**
 * 활성 파워업 아이템 물리 및 플레이어 수집 판정 루프
 * @param {Array} powerups 
 * @param {number} delta 
 * @param {import('./player.js').Player} player 
 * @param {THREE.Scene} scene 
 * @param {import('./ui.js').GameUI} [ui] 
 */
export function updatePowerUps(powerups, delta, player, scene, ui = null) {
  if (!powerups || powerups.length === 0) return;

  for (let i = powerups.length - 1; i >= 0; i--) {
    const p = powerups[i];
    if (p.collected) {
      if (p.mesh && p.mesh.parent) {
        p.mesh.parent.remove(p.mesh);
      }
      powerups.splice(i, 1);
      continue;
    }

    p.timer += delta;

    // 1. 스폰 시 위로 솟구쳐 나오는 애니메이션
    if (p.isPopping) {
      p.y += p.vy * delta;
      p.vy -= 8.0 * delta; // 감속
      if (p.y >= p.targetY || p.vy <= 0) {
        p.y = p.targetY;
        p.isPopping = false;
        p.vy = 0;
      }
    } else {
      // 대기 시 부드러운 둥실둥실(bobbing) 및 Y축 회전
      p.mesh.rotation.y += delta * 2.2;
      const bob = Math.sin(p.timer * 4.0) * 0.06;
      p.mesh.position.y = p.targetY + bob;
    }

    p.mesh.position.x = p.x;
    if (p.isPopping) {
      p.mesh.position.y = p.y;
    }

    // 2. 플레이어와의 AABB / 구체 충돌 감지
    if (player && !player.isControlsLocked) {
      const pMinX = player.position.x - player.halfWidth;
      const pMaxX = player.position.x + player.halfWidth;
      const pMinY = player.position.y - player.halfHeight;
      const pMaxY = player.position.y + player.halfHeight;

      const overlapX = (pMaxX >= p.x - p.radius) && (pMinX <= p.x + p.radius);
      const overlapY = (pMaxY >= p.mesh.position.y - p.radius) && (pMinY <= p.mesh.position.y + p.radius + 0.4);

      if (overlapX && overlapY) {
        p.collected = true;

        // 플레이어에게 파워업 효과 적용 (크기 1.3배 성장)
        applyPowerUp(player);

        // 효과음 및 반짝임 파티클 재생
        playPowerupSound();
        createSparkleParticle({ x: p.x, y: p.mesh.position.y, z: p.z }, scene);

        if (p.mesh && p.mesh.parent) {
          p.mesh.parent.remove(p.mesh);
        }
        powerups.splice(i, 1);

        if (ui) {
          ui.playScoreEffect();
        }

        console.log('🍄 [PowerUp] 슈퍼 버섯 획득! 플레이어가 슈퍼 상태로 커졌습니다!');
      }
    }
  }
}

/**
 * 플레이어에게 파워업(슈퍼 상태) 적용
 * @param {import('./player.js').Player} player 
 */
export function applyPowerUp(player) {
  if (!player) return;
  player.isPoweredUp = true;
  player.targetScaleMultiplier = POWERUP_CONFIG.GROW_SCALE;
  
  // 순간적인 성장 탄성 스쿼시&스트레치
  player.triggerJumpSquash();
}

/**
 * 플레이어 피격 시 파워업 해제 및 무적 시간 부여
 * @param {import('./player.js').Player} player 
 */
export function removePowerUp(player) {
  if (!player) return;
  player.isPoweredUp = false;
  player.targetScaleMultiplier = 1.0;
  player.isInvincible = true;
  player.invincibleTimer = POWERUP_CONFIG.INVINCIBLE_DURATION;

  // 파워다운 사운드 재생
  playPowerdownSound();

  // 피격 넉백/착지 스쿼시
  player.triggerLandSquash();
  console.log('🛡️ [PowerDown] 피격으로 일반 크기로 축소되었습니다. 2초간 무적 상태가 부여됩니다.');
}
