import * as THREE from 'three';

/**
 * 7단계: 코인 아이템 메쉬 생성 및 회전/플로팅 관리 모듈
 * 레벨 JSON에서 전달된 코인 데이터 배열(dataList)을 받아 메쉬를 생성
 */

/**
 * 3D 골드 코인 메쉬 생성 헬퍼 (원기둥 + 별/각인 림)
 * @param {Object} data 
 * @returns {THREE.Group}
 */
function createCoinMesh(data) {
  const group = new THREE.Group();

  // 원기둥 코인 지오메트리 (반지름, 높이, 세그먼트)
  const cylinderGeo = new THREE.CylinderGeometry(data.radius, data.radius, data.thickness, 24);
  
  // 반짝이는 메탈릭 골드 재질
  const coinMat = new THREE.MeshStandardMaterial({
    color: data.color,
    metalness: 0.75,
    roughness: 0.25,
    emissive: 0xd97706,
    emissiveIntensity: 0.2
  });

  const coinMesh = new THREE.Mesh(cylinderGeo, coinMat);
  // 2.5D 사이드뷰에서 전면이 보이도록 x축 90도 회전
  coinMesh.rotation.x = Math.PI / 2;
  coinMesh.castShadow = true;
  group.add(coinMesh);

  // 내부 림 링 포인트 (코인 디테일)
  const innerRingGeo = new THREE.TorusGeometry(data.radius * 0.65, 0.04, 8, 20);
  const innerRingMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
  const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
  group.add(innerRing);

  return group;
}

/**
 * 씬에 코인들을 생성하고 활성 코인 배열을 반환
 * @param {THREE.Scene} scene 
 * @param {Array} [dataList] 레벨 JSON에서 로드된 코인 배열
 * @returns {{ coins: Array, coinGroup: THREE.Group }}
 */
export function createCoins(scene, dataList = []) {
  const coinGroup = new THREE.Group();
  const coins = [];

  dataList.forEach((data) => {
    const mesh = createCoinMesh(data);
    mesh.position.set(data.x, data.y, data.z);
    coinGroup.add(mesh);

    coins.push({
      id: data.id,
      mesh: mesh,
      x: data.x,
      y: data.y,
      z: data.z,
      baseY: data.y,
      radius: data.radius,
      isCollected: false,
      initialData: { ...data }
    });
  });

  scene.add(coinGroup);

  return { coins, coinGroup };
}

/**
 * 매 프레임 코인 회전 및 둥실둥실(floating) 애니메이션 처리
 * @param {Array} coins 
 * @param {number} delta 
 */
export function updateCoins(coins, delta) {
  if (!coins) return;

  const elapsedTime = Date.now() * 0.003;

  for (const coin of coins) {
    if (coin.isCollected) continue;

    // Y축 회전 애니메이션
    coin.mesh.rotation.y += 3.5 * delta;

    // 위아래로 부드럽게 둥실둥실 떠있는 애니메이션
    coin.mesh.position.y = coin.baseY + Math.sin(elapsedTime + coin.x) * 0.12;
  }
}
