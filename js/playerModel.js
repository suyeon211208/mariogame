import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PLAYER_CONFIG } from './constants.js';

/**
 * 기본 절차적 플레이어 메쉬 생성 (마리오 스타일 컬러 박스 모델 - GLTF 로딩 전 또는 로드 실패 시 Fallback)
 * @param {number} [width=PLAYER_CONFIG.WIDTH]
 * @param {number} [height=PLAYER_CONFIG.HEIGHT]
 * @param {number} [depth=PLAYER_CONFIG.DEPTH]
 * @returns {THREE.Group}
 */
export function createProceduralPlayerMesh(width = PLAYER_CONFIG.WIDTH, height = PLAYER_CONFIG.HEIGHT, depth = PLAYER_CONFIG.DEPTH) {
  const group = new THREE.Group();
  group.name = 'player_procedural_mesh';

  // 1. 메인 바디 (선명한 레드)
  const bodyGeometry = new THREE.BoxGeometry(width, height, depth);
  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    roughness: 0.35,
    metalness: 0.15,
  });
  const bodyMesh = new THREE.Mesh(bodyGeometry, bodyMaterial);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = false;
  group.add(bodyMesh);

  // 2. 방향 식별용 모자 챙 (전면 +Z 방향)
  const capVisorGeo = new THREE.BoxGeometry(width * 0.88, 0.22, 0.35);
  const capVisorMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.4,
  });
  const visorMesh = new THREE.Mesh(capVisorGeo, capVisorMat);
  visorMesh.position.set(0, 0.32, depth * 0.48);
  visorMesh.castShadow = true;
  group.add(visorMesh);

  // 3. 눈 포인트 (전면 +Z 방향)
  const eyeGeo = new THREE.BoxGeometry(0.2, 0.22, 0.12);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
  const eyeLeft = new THREE.Mesh(eyeGeo, eyeMat);
  eyeLeft.position.set(-0.24, 0.18, depth * 0.51);
  group.add(eyeLeft);

  const eyeRight = new THREE.Mesh(eyeGeo, eyeMat);
  eyeRight.position.set(0.24, 0.18, depth * 0.51);
  group.add(eyeRight);

  // 4. 하단 오버롤 (블루)
  const overallGeo = new THREE.BoxGeometry(width * 1.02, height * 0.36, depth * 1.02);
  const overallMat = new THREE.MeshStandardMaterial({
    color: 0x2563eb,
    roughness: 0.5,
  });
  const overallMesh = new THREE.Mesh(overallGeo, overallMat);
  overallMesh.position.set(0, -height * 0.32, 0);
  overallMesh.castShadow = true;
  group.add(overallMesh);

  return group;
}

/**
 * GLTF/GLB 플레이어 3D 모델 비동기 로더
 * - models.glb 파일을 로드하고 충돌 크기(width/height/depth)에 맞게 자동 정렬 및 스케일링
 * - 로드 실패 또는 파일이 비어있는 경우 console.warn 후 null을 반환하여 기존 큐브로 안전하게 fallback
 * 
 * @param {string} [modelPath='./assets/models/models.glb']
 * @param {number} [targetWidth=PLAYER_CONFIG.WIDTH]
 * @param {number} [targetHeight=PLAYER_CONFIG.HEIGHT]
 * @param {number} [targetDepth=PLAYER_CONFIG.DEPTH]
 * @returns {Promise<THREE.Group|null>}
 */
export async function loadGLTFPlayerModel(
  modelPath = './assets/models/models.glb',
  targetWidth = PLAYER_CONFIG.WIDTH,
  targetHeight = PLAYER_CONFIG.HEIGHT,
  targetDepth = PLAYER_CONFIG.DEPTH
) {
  try {
    // 1. 파일 존재 여부 및 크기 확인 (0바이트 빈 파일 사전 검증)
    const checkResponse = await fetch(modelPath);
    if (!checkResponse.ok) {
      throw new Error(`HTTP ${checkResponse.status} (${checkResponse.statusText})`);
    }

    const contentLength = checkResponse.headers.get('content-length');
    if (contentLength && parseInt(contentLength, 10) === 0) {
      throw new Error('GLB 모델 파일의 크기가 0 바이트(빈 파일)입니다.');
    }

    const arrayBuffer = await checkResponse.arrayBuffer();
    if (!arrayBuffer || arrayBuffer.byteLength === 0) {
      throw new Error('GLB 모델 데이터가 비어 있습니다 (0 bytes).');
    }

    // 2. GLTFLoader를 통한 파싱 및 씬 트리 구성
    const loader = new GLTFLoader();
    const gltf = await new Promise((resolve, reject) => {
      loader.parse(
        arrayBuffer,
        '',
        (loadedGltf) => resolve(loadedGltf),
        (error) => reject(error || new Error('GLTF 파싱 실패'))
      );
    });

    if (!gltf || !gltf.scene) {
      throw new Error('GLTF 장면에 유효한 루트 노드가 없습니다.');
    }

    const rawModel = gltf.scene;

    // 3. 바운딩 박스 계산 및 크기 정규화
    const bbox = new THREE.Box3().setFromObject(rawModel);
    const size = new THREE.Vector3();
    bbox.getSize(size);
    const center = new THREE.Vector3();
    bbox.getCenter(center);

    if (size.x <= 0 || size.y <= 0 || size.z <= 0) {
      throw new Error('모델의 바운딩 박스 크기가 0 이하입니다.');
    }

    // 4. 모델 크기를 플레이어 표준 크기(높이 1.2m, 폭 1.0m)에 정밀 비례 맞춤
    const scaleFactor = Math.min(
      targetHeight / size.y,
      (targetWidth * 1.1) / size.x,
      (targetDepth * 1.1) / size.z
    );

    rawModel.scale.setScalar(scaleFactor);

    // 5. 피벗 센터링: 모델의 기하학적 중심이 (0, 0, 0)에 오도록 정렬
    rawModel.position.x = -center.x * scaleFactor;
    rawModel.position.y = -center.y * scaleFactor;
    rawModel.position.z = -center.z * scaleFactor;

    // 6. 그림자 및 재질 설정
    rawModel.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = false;
        if (child.material) {
          child.material.needsUpdate = true;
        }
      }
    });

    // 7. 래퍼 컨테이너 생성
    const wrapper = new THREE.Group();
    wrapper.name = 'player_gltf_model';
    wrapper.add(rawModel);

    console.log(
      `🤖 [PlayerModel] GLTF 3D 모델('${modelPath}') 로드 및 스케일링 성공 (원본 크기: ${size.x.toFixed(2)}x${size.y.toFixed(2)}x${size.z.toFixed(2)} -> 스케일 계수: ${scaleFactor.toFixed(3)})`
    );

    return wrapper;
  } catch (error) {
    console.warn(`⚠️ [PlayerModel] GLTF 모델 로드 실패 (${modelPath}) -> 기존 절차적 마리오 큐브로 자동 대체합니다. [원인: ${error.message}]`);
    return null;
  }
}
