import * as THREE from 'three';

/**
 * 7단계: 골 지점(깃발) 생성 및 충돌 판정 모듈
 */

/**
 * 깃발 메쉬를 씬에 생성
 * @param {THREE.Scene} scene 
 * @param {Object} goalData 
 * @returns {Object} goalObject
 */
export function createGoal(scene, goalData) {
  if (!goalData) return null;

  const group = new THREE.Group();
  const poleHeight = goalData.poleHeight || 7.0;
  const flagWidth = goalData.flagWidth || 1.6;
  const flagHeight = goalData.flagHeight || 1.1;

  // 1. 기단 베이스 (벽돌 받침대)
  const baseGeo = new THREE.BoxGeometry(1.6, 0.6, 1.6);
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.5,
    metalness: 0.2
  });
  const baseMesh = new THREE.Mesh(baseGeo, baseMat);
  baseMesh.position.y = 0.3;
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  group.add(baseMesh);

  // 2. 깃대 (가늘고 긴 메탈 실린더)
  const poleGeo = new THREE.CylinderGeometry(0.12, 0.12, poleHeight, 16);
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.8,
    roughness: 0.2
  });
  const poleMesh = new THREE.Mesh(poleGeo, poleMat);
  poleMesh.position.y = poleHeight / 2 + 0.6;
  poleMesh.castShadow = true;
  group.add(poleMesh);

  // 3. 상단 골든 볼 포인트
  const ballGeo = new THREE.SphereGeometry(0.3, 16, 16);
  const ballMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.9,
    roughness: 0.1
  });
  const ballMesh = new THREE.Mesh(ballGeo, ballMat);
  ballMesh.position.y = poleHeight + 0.6;
  ballMesh.castShadow = true;
  group.add(ballMesh);

  // 4. 깃발 (초록색 삼각/사각 천 메쉬)
  const flagGeo = new THREE.BoxGeometry(flagWidth, flagHeight, 0.08);
  const flagMat = new THREE.MeshStandardMaterial({
    color: goalData.color || 0x22c55e,
    roughness: 0.4,
    metalness: 0.1
  });
  const flagMesh = new THREE.Mesh(flagGeo, flagMat);
  // 깃대 우측에 펄럭이도록 배치
  flagMesh.position.set(flagWidth / 2 + 0.1, poleHeight - 0.4, 0);
  flagMesh.castShadow = true;
  group.add(flagMesh);

  group.position.set(goalData.x, goalData.y, goalData.z || 0);
  scene.add(group);

  return {
    id: goalData.id || 'goal_flag',
    mesh: group,
    flagMesh: flagMesh,
    x: goalData.x,
    y: goalData.y,
    z: goalData.z || 0,
    poleHeight: poleHeight,
    isReached: false
  };
}

/**
 * 플레이어와 골 지점(깃발) 간의 충돌 판정
 * @param {import('./player.js').Player} player 
 * @param {Object} goal 
 * @returns {boolean}
 */
export function checkGoalCollision(player, goal) {
  if (!goal || goal.isReached || !player || !player.position) return false;

  const dx = Math.abs(player.position.x - goal.x);
  const dy = player.position.y;

  // 깃대 수평 근접(0.9 이내) 및 높이 범위 내(0 ~ poleHeight)에 도달하면 골인 판정
  if (dx < 0.9 && dy >= 0 && dy <= goal.poleHeight + 1.2) {
    goal.isReached = true;
    return true;
  }

  return false;
}
