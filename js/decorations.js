import * as THREE from 'three';

/**
 * 해저 장식물(Coral Reefs, Seaweed, Starfish, Bubbles) 관리 모듈
 * - 게임플레이(물리 충돌/발판)에 전혀 영향을 주지 않는 100% 순수 시각적 환경 데코레이션
 * - 해저 모래 바닥 위에 다채로운 산호초 군락 및 해초, 기포(Bubble) 파티클 배치
 */

/**
 * 1. 가지/뿔 산호(Branching Horn Coral) 메쉬 생성
 * @param {number} color 
 * @param {number} scale 
 * @returns {THREE.Group}
 */
function createBranchingCoral(color = 0xf43f5e, scale = 1.0) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.45,
    metalness: 0.1,
    flatShading: true
  });

  const branches = [
    { x: 0, y: 0.4, z: 0, rTop: 0.08, rBot: 0.16, h: 0.8, rotZ: 0 },
    { x: 0.18, y: 0.65, z: 0.05, rTop: 0.05, rBot: 0.09, h: 0.6, rotZ: -0.35, rotX: 0.15 },
    { x: -0.16, y: 0.55, z: -0.05, rTop: 0.06, rBot: 0.09, h: 0.55, rotZ: 0.4, rotX: -0.1 },
    { x: 0.05, y: 0.85, z: 0.12, rTop: 0.04, rBot: 0.06, h: 0.45, rotZ: 0.15, rotX: 0.35 }
  ];

  branches.forEach(b => {
    const geo = new THREE.CylinderGeometry(b.rTop, b.rBot, b.h, 6);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(b.x, b.y, b.z);
    mesh.rotation.z = b.rotZ;
    if (b.rotX) mesh.rotation.x = b.rotX;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    // 가지 끝 둥근 캡
    const tipGeo = new THREE.SphereGeometry(b.rTop * 1.15, 6, 6);
    const tip = new THREE.Mesh(tipGeo, mat);
    tip.position.set(b.x, b.y + b.h / 2, b.z);
    group.add(tip);
  });

  group.scale.set(scale, scale, scale);
  return group;
}

/**
 * 2. 테이블/원반 산호(Table/Plate Coral) 메쉬 생성
 * @param {number} color 
 * @param {number} scale 
 * @returns {THREE.Group}
 */
function createTableCoral(color = 0x14b8a6, scale = 1.0) {
  const group = new THREE.Group();

  // 기둥 대
  const stemMat = new THREE.MeshStandardMaterial({
    color: 0x5eead4,
    roughness: 0.6,
    metalness: 0.05
  });
  const stemGeo = new THREE.CylinderGeometry(0.1, 0.18, 0.5, 8);
  const stem = new THREE.Mesh(stemGeo, stemMat);
  stem.position.y = 0.25;
  stem.castShadow = true;
  group.add(stem);

  // 상단 원반/접시
  const capMat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.4,
    metalness: 0.15
  });

  const plateGeo = new THREE.CylinderGeometry(0.55, 0.45, 0.08, 12);
  const plate = new THREE.Mesh(plateGeo, capMat);
  plate.position.y = 0.52;
  plate.rotation.x = 0.08;
  plate.rotation.z = -0.12;
  plate.castShadow = true;
  plate.receiveShadow = true;
  group.add(plate);

  // 상단 작은 서브 원반
  const subPlateGeo = new THREE.CylinderGeometry(0.32, 0.25, 0.06, 10);
  const subPlate = new THREE.Mesh(subPlateGeo, capMat);
  subPlate.position.set(0.18, 0.72, 0.1);
  subPlate.rotation.x = -0.1;
  subPlate.rotation.z = 0.15;
  subPlate.castShadow = true;
  group.add(subPlate);

  group.scale.set(scale, scale, scale);
  return group;
}

/**
 * 3. 돔/뇌 산호(Dome/Brain Coral) 메쉬 생성
 * @param {number} color 
 * @param {number} scale 
 * @returns {THREE.Group}
 */
function createDomeCoral(color = 0xfb923c, scale = 1.0) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.5,
    metalness: 0.1,
    flatShading: true
  });

  const geo = new THREE.SphereGeometry(0.42, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.05;
  mesh.scale.set(1.1, 0.85, 1.0);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  group.scale.set(scale, scale, scale);
  return group;
}

/**
 * 4. 해초/미역(Seaweed Kelp Clump) 메쉬 생성 (물결 흔들림 지원)
 * @param {number} color 
 * @param {number} scale 
 * @returns {{ group: THREE.Group, blades: Array }}
 */
function createSeaweedClump(color = 0x10b981, scale = 1.0) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.35,
    metalness: 0.1,
    side: THREE.DoubleSide
  });

  const blades = [];
  const bladeCount = 4;

  for (let i = 0; i < bladeCount; i++) {
    const height = 1.0 + Math.random() * 0.6;
    const geo = new THREE.PlaneGeometry(0.14, height, 2, 6);
    // 버텍스 피벗을 하단으로 정렬
    geo.translate(0, height / 2, 0);

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set((Math.random() - 0.5) * 0.25, 0, (Math.random() - 0.5) * 0.25);
    mesh.rotation.y = (i / bladeCount) * Math.PI * 2 + Math.random() * 0.4;
    mesh.castShadow = true;
    group.add(mesh);

    blades.push({
      mesh,
      height,
      phase: Math.random() * Math.PI * 2,
      speed: 1.8 + Math.random() * 0.8
    });
  }

  group.scale.set(scale, scale, scale);
  return { group, blades };
}

/**
 * 5. 바닥 불가사리(Starfish) 메쉬 생성
 * @param {number} color 
 * @param {number} scale 
 * @returns {THREE.Group}
 */
function createStarfish(color = 0xfbbf24, scale = 1.0) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.5,
    metalness: 0.1,
    flatShading: true
  });

  // 5개 팔
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const armGeo = new THREE.ConeGeometry(0.08, 0.32, 4);
    armGeo.translate(0, 0.16, 0);
    const arm = new THREE.Mesh(armGeo, mat);
    arm.rotation.z = Math.PI / 2;
    arm.rotation.y = angle;
    arm.scale.set(0.6, 1.0, 1.0);
    group.add(arm);
  }

  // 중앙 코어
  const coreGeo = new THREE.SphereGeometry(0.09, 8, 6);
  const core = new THREE.Mesh(coreGeo, mat);
  core.scale.set(1.0, 0.4, 1.0);
  core.position.y = 0.02;
  group.add(core);

  group.position.y = 0.04;
  group.scale.set(scale, scale, scale);
  return group;
}

/**
 * 6. 해저 기포(Underwater Bubbles) 파티클 시스템 생성
 * @param {number} [count=90] 
 * @returns {{ points: THREE.Points, update: (delta: number) => void }}
 */
export function createUnderwaterBubbles(count = 90) {
  const positions = new Float32Array(count * 3);
  const scales = new Float32Array(count);
  const speeds = new Float32Array(count);
  const driftOffsets = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    // X축: 맵 전체 범위 (-15m ~ 95m)
    positions[i * 3] = -15 + Math.random() * 110;
    // Y축: 수심 바닥 위 ~ 수면 (0.2m ~ 13m)
    positions[i * 3 + 1] = 0.2 + Math.random() * 12.8;
    // Z축: 플레이어 앞뒤 수조 공간 (-5m ~ 5m)
    positions[i * 3 + 2] = -5.0 + Math.random() * 10.0;

    scales[i] = 0.08 + Math.random() * 0.18;
    speeds[i] = 0.8 + Math.random() * 1.4; // 초당 상승 속도
    driftOffsets[i] = Math.random() * Math.PI * 2;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  // 기포 캔버스 텍스처 (반투명 발광 구체 림)
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  grad.addColorStop(0.35, 'rgba(186, 230, 253, 0.7)');
  grad.addColorStop(0.75, 'rgba(56, 189, 248, 0.35)');
  grad.addColorStop(1.0, 'rgba(14, 165, 233, 0.0)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(32, 32, 30, 0, Math.PI * 2);
  ctx.fill();

  // 하이라이트 광택 점
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.beginPath();
  ctx.arc(22, 20, 5, 0, Math.PI * 2);
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);

  const material = new THREE.PointsMaterial({
    size: 0.35,
    map: texture,
    transparent: true,
    opacity: 0.75,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  const points = new THREE.Points(geometry, material);
  points.name = 'underwater_bubbles';

  let time = 0;

  const update = (delta) => {
    time += delta;
    const posAttr = geometry.attributes.position;
    const pos = posAttr.array;

    for (let i = 0; i < count; i++) {
      // 위로 부유
      pos[i * 3 + 1] += speeds[i] * delta;
      // 좌우 미세 잔물결 흔들림
      pos[i * 3] += Math.sin(time * 1.5 + driftOffsets[i]) * 0.008;

      // 수면(Y: 13m) 도달 시 바닥으로 순환 리셋
      if (pos[i * 3 + 1] > 13.5) {
        pos[i * 3 + 1] = 0.1 + Math.random() * 0.5;
        pos[i * 3] = -15 + Math.random() * 110;
      }
    }

    posAttr.needsUpdate = true;
  };

  return { points, update };
}

/**
 * 맵 전체에 해저 산호초 및 해초 장식물 일괄 배치
 * @param {THREE.Scene} scene 
 * @param {number} [seed=12345] 
 * @returns {{ group: THREE.Group, update: (delta: number) => void }}
 */
export function createUnderwaterDecorations(scene, seed = 12345) {
  const mainGroup = new THREE.Group();
  mainGroup.name = 'underwater_decorations';

  const animatedSeaweeds = [];

  // 산호 및 해초 배치 스팟 정의 (진행 경로를 방해하지 않도록 Z축 분산 배치)
  const coralSpots = [
    // 시작 지점 주변
    { x: -5.0, z: -2.0, type: 'branch', color: 0xf43f5e, scale: 1.2 },
    { x: -3.2, z: 1.8, type: 'dome', color: 0xfb923c, scale: 1.1 },
    { x: -1.0, z: -1.5, type: 'kelp', color: 0x10b981, scale: 1.3 },
    { x: 1.5, z: 2.2, type: 'starfish', color: 0xfbbf24, scale: 1.2 },

    // 초반 구간 (x: 5 ~ 25)
    { x: 7.5, z: -2.4, type: 'table', color: 0x14b8a6, scale: 1.4 },
    { x: 11.0, z: 2.0, type: 'branch', color: 0xec4899, scale: 1.1 },
    { x: 13.5, z: -1.8, type: 'kelp', color: 0x059669, scale: 1.2 },
    { x: 18.0, z: 2.5, type: 'dome', color: 0xa855f7, scale: 1.3 },
    { x: 21.0, z: -2.2, type: 'branch', color: 0xf97316, scale: 1.3 },
    { x: 23.5, z: 1.6, type: 'starfish', color: 0xf43f5e, scale: 1.1 },

    // 중반 구간 (x: 28 ~ 50)
    { x: 29.0, z: -2.0, type: 'kelp', color: 0x10b981, scale: 1.4 },
    { x: 33.0, z: 2.2, type: 'table', color: 0x06b6d4, scale: 1.2 },
    { x: 37.5, z: -2.5, type: 'branch', color: 0xd946ef, scale: 1.25 },
    { x: 41.0, z: 1.8, type: 'dome', color: 0xfb923c, scale: 1.2 },
    { x: 45.5, z: -1.9, type: 'kelp', color: 0x059669, scale: 1.3 },
    { x: 48.0, z: 2.4, type: 'branch', color: 0xf43f5e, scale: 1.15 },

    // 후반 구간 (x: 52 ~ 80)
    { x: 54.0, z: -2.2, type: 'table', color: 0x14b8a6, scale: 1.3 },
    { x: 58.5, z: 2.0, type: 'starfish', color: 0xfbbf24, scale: 1.3 },
    { x: 62.0, z: -2.4, type: 'branch', color: 0xa855f7, scale: 1.35 },
    { x: 66.5, z: 1.9, type: 'kelp', color: 0x10b981, scale: 1.4 },
    { x: 72.0, z: -2.0, type: 'dome', color: 0xf97316, scale: 1.2 },
    { x: 76.5, z: 2.3, type: 'branch', color: 0xec4899, scale: 1.25 },
    { x: 80.0, z: -1.8, type: 'table', color: 0x06b6d4, scale: 1.2 }
  ];

  coralSpots.forEach(spot => {
    let obj = null;

    switch (spot.type) {
      case 'branch':
        obj = createBranchingCoral(spot.color, spot.scale);
        break;
      case 'table':
        obj = createTableCoral(spot.color, spot.scale);
        break;
      case 'dome':
        obj = createDomeCoral(spot.color, spot.scale);
        break;
      case 'kelp': {
        const kelp = createSeaweedClump(spot.color, spot.scale);
        obj = kelp.group;
        animatedSeaweeds.push(...kelp.blades);
        break;
      }
      case 'starfish':
        obj = createStarfish(spot.color, spot.scale);
        break;
      default:
        break;
    }

    if (obj) {
      obj.position.set(spot.x, 0.0, spot.z);
      // 자연스러운 Y축 회전
      obj.rotation.y = (spot.x * 0.7 + spot.z * 1.3) % (Math.PI * 2);
      mainGroup.add(obj);
    }
  });

  // 기포 시스템 생성
  const { points: bubblePoints, update: updateBubbles } = createUnderwaterBubbles(85);
  mainGroup.add(bubblePoints);

  scene.add(mainGroup);

  let animTime = 0;

  const update = (delta) => {
    animTime += delta;

    // 1. 해초 조류(Current) 물결 애니메이션
    for (let i = 0; i < animatedSeaweeds.length; i++) {
      const b = animatedSeaweeds[i];
      const sway = Math.sin(animTime * b.speed + b.phase) * 0.22;
      b.mesh.rotation.z = sway;
      b.mesh.rotation.x = Math.cos(animTime * (b.speed * 0.7) + b.phase) * 0.12;
    }

    // 2. 기포 부유 애니메이션
    updateBubbles(delta);
  };

  console.log(`🪸 [Decorations] 해저 산호초 및 기포(${coralSpots.length}개 산호 군락 + 85개 버블) 생성 완료`);

  return {
    group: mainGroup,
    update
  };
}
