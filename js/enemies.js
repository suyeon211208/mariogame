import * as THREE from 'three';
import { cloneEnemyModel } from './enemyModel.js';
import { getFacingAngle, rotateTowardsAngle } from './utils/rotation.js';
import { ROTATION_CONFIG } from './constants.js';

/**
 * 7단계 & 8단계: 적(상어 GLTF 3D 모델 및 굼바 Fallback) 메쉬 생성 및 순찰 이동 관리 모듈
 */

/**
 * 씬에 적들을 생성하고 활성 적 배열을 반환
 * @param {THREE.Scene} scene 
 * @param {Array} [dataList] 레벨 JSON에서 로드된 적 배열
 * @param {THREE.Group|null} [enemyModelTemplate=null] 사전 로드된 상어 GLTF 모델 템플릿
 * @returns {{ enemies: Array, enemyGroup: THREE.Group }}
 */
export function createEnemies(scene, dataList = [], enemyModelTemplate = null) {
  const enemyGroup = new THREE.Group();
  enemyGroup.name = 'enemies_root_group';
  const enemies = [];

  dataList.forEach((data) => {
    // 템플릿 모델 clone 또는 절차적 메쉬 생성
    const mesh = cloneEnemyModel(enemyModelTemplate, data);
    mesh.position.set(data.x, data.y, data.z);

    const initialDirection = data.direction || 1;
    const initialTargetAngle = getFacingAngle(initialDirection);
    mesh.rotation.y = initialTargetAngle;

    enemyGroup.add(mesh);

    enemies.push({
      id: data.id,
      mesh: mesh,
      x: data.x,
      y: data.y,
      z: data.z,
      width: data.width || 0.9,
      height: data.height || 0.9,
      depth: data.depth || 0.9,
      patrolMin: data.patrolMin,
      patrolMax: data.patrolMax,
      speed: data.speed,
      direction: initialDirection,
      targetRotationY: initialTargetAngle,
      swimTimer: Math.random() * 10,
      isAlive: true,
      initialData: { ...data }
    });
  });

  scene.add(enemyGroup);

  return { enemies, enemyGroup };
}

/**
 * 매 프레임 적들의 순찰 이동, 부드러운 방향 회전 및 헤엄치는 애니메이션 처리
 * @param {Array} enemies 
 * @param {number} delta 
 */
export function updateEnemies(enemies, delta) {
  if (!enemies || enemies.length === 0) return;

  for (const enemy of enemies) {
    if (!enemy.isAlive) continue;

    // 1. 수평 순찰 이동
    enemy.x += enemy.direction * enemy.speed * delta;

    // 2. 순찰 경계(patrolMin ~ patrolMax) 도달 시 방향 반전 및 목표 회전각 갱신
    if (enemy.x <= enemy.patrolMin) {
      enemy.x = enemy.patrolMin;
      enemy.direction = 1;
      enemy.targetRotationY = getFacingAngle(1);
    } else if (enemy.x >= enemy.patrolMax) {
      enemy.x = enemy.patrolMax;
      enemy.direction = -1;
      enemy.targetRotationY = getFacingAngle(-1);
    }

    // 3. 이동 방향을 향한 부드러운 Y축 3D 회전 보간
    rotateTowardsAngle(enemy.mesh, enemy.targetRotationY, delta, ROTATION_CONFIG.ROTATION_LERP_SPEED);

    // 4. 유영/순찰 생동감을 주는 미세 지느러미 흔들림(Wobble) & 위아래 바운스(Bobbing)
    enemy.swimTimer += delta * (enemy.speed * 2.5 + 2.0);
    const wobbleZ = Math.sin(enemy.swimTimer) * 0.07;
    const bobY = Math.cos(enemy.swimTimer * 0.8) * 0.03;

    enemy.mesh.rotation.z = wobbleZ;

    // 5. 3D 메쉬 위치 동기화
    enemy.mesh.position.x = enemy.x;
    enemy.mesh.position.y = enemy.y + bobY;
    enemy.mesh.position.z = enemy.z;
  }
}
