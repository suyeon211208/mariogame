import * as THREE from 'three';
import { createPlatformSandMaterial, getSandVariantCount } from './textures/sandTexture.js';

/**
 * 7단계 & 8단계: 플랫폼(발판) 3D 메쉬 생성 모듈
 * - 모든 플랫폼(절차적 생성 및 고정 발판): 해저 모래 질감(Seabed Sand Procedural Texture)으로 통일
 * - 상면, 측면, 전면 모두 부드러운 산호/라군 모래알 및 범프 맵 적용
 */

/**
 * 씬에 플랫폼 3D 메쉬들을 생성하고 물리 충돌용 플랫폼 목록을 반환
 * @param {THREE.Scene} scene 
 * @param {Array} [dataList] 레벨 JSON에서 로드된 플랫폼 배열
 * @returns {{ platforms: Array, platformGroup: THREE.Group }}
 */
export function createPlatforms(scene, dataList = []) {
  const platformGroup = new THREE.Group();
  const platforms = [];
  const sandVariantTotal = getSandVariantCount();

  dataList.forEach((data, index) => {
    // 3D 박스 지오메트리
    const geometry = new THREE.BoxGeometry(data.width, data.height, data.depth);

    // 모래 변형 인덱스 분배 (순환 매핑으로 다채로우면서도 통일감 있는 해저 모래 톤 제공)
    const variantIdx = index % sandVariantTotal;

    // 모든 발판에 통일된 해저 모래 3D 재질 적용
    const material = createPlatformSandMaterial(
      variantIdx,
      data.width,
      data.height,
      data.depth,
      0xffffff
    );

    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(data.x, data.y, data.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    platformGroup.add(mesh);

    // 물리 충돌 연산에 필요한 AABB 경계 데이터 객체 등록
    platforms.push({
      id: data.id,
      mesh: mesh,
      x: data.x,
      y: data.y,
      z: data.z,
      width: data.width,
      height: data.height,
      depth: data.depth,
      // AABB 경계 박스 계산용 헬퍼 값
      halfWidth: data.width / 2,
      halfHeight: data.height / 2,
      halfDepth: data.depth / 2,
      minX: data.x - data.width / 2,
      maxX: data.x + data.width / 2,
      minY: data.y - data.height / 2,
      maxY: data.y + data.height / 2,
      minZ: data.z - data.depth / 2,
      maxZ: data.z + data.depth / 2,
    });
  });

  scene.add(platformGroup);

  return { platforms, platformGroup };
}
