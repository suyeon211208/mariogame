import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * 기본 절차적 굼바 스타일 3D 메쉬 생성 (Fallback용)
 * - 정면(+Z) 방향을 바라보도록 구성되어 GLTF 모델과 동일한 회전 좌표계 적용
 * @param {Object} data 
 * @returns {THREE.Group}
 */
export function createProceduralEnemyMesh(data = {}) {
  const width = data.width || 0.9;
  const height = data.height || 0.9;
  const depth = data.depth || 0.9;
  const color = data.color || 0x8b4513;

  const group = new THREE.Group();
  group.name = 'enemy_procedural_mesh';

  // 1. 헤드/바디 (둥근 큐브 형태)
  const bodyGeo = new THREE.BoxGeometry(width, height * 0.72, depth);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: color,
    roughness: 0.45,
    metalness: 0.1
  });
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.position.y = height * 0.12;
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = false;
  group.add(bodyMesh);

  // 2. 하단 발
  const footGeo = new THREE.BoxGeometry(width * 0.95, height * 0.25, depth * 0.95);
  const footMat = new THREE.MeshStandardMaterial({
    color: 0x1f2937,
    roughness: 0.6
  });
  const footMesh = new THREE.Mesh(footGeo, footMat);
  footMesh.position.y = -height * 0.36;
  footMesh.castShadow = true;
  group.add(footMesh);

  // 3. 눈 포인트 (정면 +Z 방향)
  const eyeGeo = new THREE.BoxGeometry(0.18, 0.22, 0.1);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const pupilGeo = new THREE.BoxGeometry(0.08, 0.14, 0.06);
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x000000 });

  [-0.22, 0.22].forEach((xOffset) => {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(xOffset, 0.12, depth * 0.51);
    group.add(eye);

    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.position.set(xOffset, 0.12, depth * 0.55);
    group.add(pupil);
  });

  return group;
}

/**
 * GLTF/GLB 상어(Shark) 적 3D 모델 비동기 로더 (마스터 템플릿 생성)
 * - 한 번 로드하여 마스터 템플릿을 생성하고, 각 적 인스턴스에 clone()하여 재사용
 * - 충돌 크기(width 0.9~1.0, height 0.85)에 맞게 바운딩 박스 측정 및 스케일 자동 정규화
 * - 파일이 비어있거나 로드 실패 시 console.warn 후 null 반환하여 기존 메쉬로 안전하게 fallback
 * 
 * @param {string} [modelPath='./assets/models/shark.glb']
 * @param {number} [targetWidth=1.0]
 * @param {number} [targetHeight=0.85]
 * @param {number} [targetDepth=0.9]
 * @returns {Promise<THREE.Group|null>}
 */
export async function loadEnemyModel(
  modelPath = './assets/models/shark.glb',
  targetWidth = 1.0,
  targetHeight = 0.85,
  targetDepth = 0.9
) {
  try {
    // 1. 파일 존재 여부 및 0바이트 빈 파일 사전 검증
    const response = await fetch(modelPath);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} (${response.statusText})`);
    }

    const contentLength = response.headers.get('content-length');
    if (contentLength && parseInt(contentLength, 10) === 0) {
      throw new Error('상어 모델 파일의 크기가 0 바이트(빈 파일)입니다.');
    }

    const arrayBuffer = await response.arrayBuffer();
    if (!arrayBuffer || arrayBuffer.byteLength === 0) {
      throw new Error('상어 GLB 모델 데이터가 비어 있습니다 (0 bytes).');
    }

    // 2. GLTFLoader를 통한 파싱
    const loader = new GLTFLoader();
    const gltf = await new Promise((resolve, reject) => {
      loader.parse(
        arrayBuffer,
        '',
        (loadedGltf) => resolve(loadedGltf),
        (error) => reject(error || new Error('상어 GLTF 파싱 실패'))
      );
    });

    if (!gltf || !gltf.scene) {
      throw new Error('GLTF 장면에 유효한 루트 씬 노드가 없습니다.');
    }

    const rawModel = gltf.scene;

    // 3. 바운딩 박스 계산 및 크기 정규화
    const bbox = new THREE.Box3().setFromObject(rawModel);
    const size = new THREE.Vector3();
    bbox.getSize(size);
    const center = new THREE.Vector3();
    bbox.getCenter(center);

    if (size.x <= 0 || size.y <= 0 || size.z <= 0) {
      throw new Error('상어 모델의 바운딩 박스 크기가 0 이하입니다.');
    }

    // 4. 모델 크기를 적 표준 규격(폭 1.0m, 높이 0.85m, 깊이 0.9m)에 맞춤
    const scaleFactor = Math.min(
      targetHeight / size.y,
      targetWidth / size.x,
      targetDepth / size.z
    );

    rawModel.scale.setScalar(scaleFactor);

    // 5. 피벗 센터링: 모델의 중심을 원점 (0, 0, 0)으로 정렬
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
    const templateWrapper = new THREE.Group();
    templateWrapper.name = 'enemy_shark_template';
    templateWrapper.add(rawModel);

    console.log(
      `🦈 [EnemyModel] 상어 GLTF 모델('${modelPath}') 템플릿 로드 성공 (원본 크기: ${size.x.toFixed(2)}x${size.y.toFixed(2)}x${size.z.toFixed(2)} -> 스케일 계수: ${scaleFactor.toFixed(3)})`
    );

    return templateWrapper;
  } catch (error) {
    console.warn(`⚠️ [EnemyModel] 상어 모델 로드 실패 (${modelPath}) -> 기존 절차적 메쉬로 자동 대체합니다. [원인: ${error.message}]`);
    return null;
  }
}

/**
 * 적 메쉬 인스턴스 복제 생성 (상어 GLTF 템플릿 clone 또는 절차적 메쉬)
 * @param {THREE.Group|null} templateModel 사전 로드된 상어 모델 템플릿
 * @param {Object} data 적 데이터 설정
 * @returns {THREE.Group}
 */
export function cloneEnemyModel(templateModel, data = {}) {
  if (templateModel) {
    const cloneGroup = new THREE.Group();
    cloneGroup.name = `enemy_instance_${data.id || 'shark'}`;

    // deep clone
    const clonedMesh = templateModel.clone(true);
    cloneGroup.add(clonedMesh);

    return cloneGroup;
  }

  // 템플릿이 없으면 절차적 메쉬 생성
  return createProceduralEnemyMesh(data);
}
