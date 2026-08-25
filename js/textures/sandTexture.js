import * as THREE from 'three';

/**
 * 모래/해저(Sand/Seabed) 절차적 Canvas 텍스처 생성 및 캐싱 모듈
 * - 외부 이미지 다운로드 없이 Canvas 2D API와 프랙탈 노이즈로 고운 해저 모래 질감 생성
 * - 매끄러운 4방향 타일링(Seamless Tiling) 지원
 * - Diffuse (Albedo) 맵과 Bump (Normal/Height) 맵을 쌍으로 생성
 * - 수중 파도 물결(Caustic Waves) 잔물결 및 미세 산호 가루 스펙클 포함
 */

// 4가지 고유한 해저 모래 변형 정의
export const SAND_VARIANTS = [
  {
    name: 'Tropical Coral Sand (열대 산호 모래)',
    baseColor: [228, 212, 172],   // #e4d4ac (따뜻한 골든 샌드)
    darkColor: [194, 174, 132],   // #c2ae84 (모래 골짜기 음영)
    lightColor: [248, 240, 218],  // #f8f0da (햇살 하이라이트)
    coralSpeckle: [244, 114, 182], // #f472b6 (분홍빛 산호 가루)
    rippleBias: 0.35,             // 물결 잔물결 효과
    grainScale: 8
  },
  {
    name: 'Deep Reef Sand (해저 백사장 실트 모래)',
    baseColor: [218, 212, 196],   // #dad4c4 (밝은 뉴트럴 샌드)
    darkColor: [180, 172, 154],   // #b4ac9a
    lightColor: [244, 242, 234],  // #f4f2ea
    coralSpeckle: [56, 189, 248],  // #38bdf8 (청록빛 미네랄 가루)
    rippleBias: 0.25,
    grainScale: 10
  },
  {
    name: 'Pink Coral Lagoon (핑크 산호 라군 모래)',
    baseColor: [232, 206, 194],   // #e8cec2 (연한 핑크빛 산호 모래)
    darkColor: [198, 168, 154],   // #c6a89a
    lightColor: [250, 236, 230],  // #faece6
    coralSpeckle: [251, 146, 60],  // #fb923c (오렌지빛 조개 가루)
    rippleBias: 0.40,
    grainScale: 7
  },
  {
    name: 'Amber Sunlit Sand (햇살 호박빛 모래)',
    baseColor: [235, 215, 165],   // #ebd7a5 (화사한 옐로우 골든 샌드)
    darkColor: [190, 168, 120],   // #bea878
    lightColor: [252, 244, 212],  // #fcf4d4
    coralSpeckle: [236, 72, 153],  // #ec4899 (진분홍 산호 스펙클)
    rippleBias: 0.30,
    grainScale: 9
  }
];

/**
 * 등록된 모래 변형 개수 반환
 * @returns {number}
 */
export function getSandVariantCount() {
  return SAND_VARIANTS.length;
}

// 생성된 텍스처 캐시
const sandTextureCache = new Map();

/**
 * 4방향 완벽 심리스 래핑을 지원하는 2D 값 노이즈 생성기
 * @param {number} gridScale 
 * @param {number} seed 
 * @returns {(x: number, y: number) => number}
 */
function createSeamlessNoise(gridScale = 8, seed = 54321) {
  const gridW = gridScale;
  const gridH = gridScale;
  const grid = new Float32Array(gridW * gridH);

  let s = seed;
  const pseudoRandom = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };

  for (let i = 0; i < grid.length; i++) {
    grid[i] = pseudoRandom();
  }

  return (x, y) => {
    const gx = ((x % gridW) + gridW) % gridW;
    const gy = ((y % gridH) + gridH) % gridH;

    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const x1 = (x0 + 1) % gridW;
    const y1 = (y0 + 1) % gridH;

    const fx = gx - x0;
    const fy = gy - y0;

    // Hermite smoothstep 보간
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);

    const v00 = grid[y0 * gridW + x0];
    const v10 = grid[y0 * gridW + x1];
    const v01 = grid[y1 * gridW + x0];
    const v11 = grid[y1 * gridW + x1];

    const v0 = v00 * (1 - sx) + v10 * sx;
    const v1 = v01 * (1 - sx) + v11 * sx;

    return v0 * (1 - sy) + v1 * sy;
  };
}

/**
 * 단일 모래 변형에 대한 캔버스 기반 확산 맵(Diffuse) 및 범프 맵(Bump) 절차적 생성
 * @param {number} variantIndex 
 * @param {number} [size=256] 
 * @returns {{ diffuseMap: THREE.CanvasTexture, bumpMap: THREE.CanvasTexture }}
 */
export function generateSandTexture(variantIndex = 0, size = 256) {
  const safeIdx = Math.abs(variantIndex) % SAND_VARIANTS.length;
  if (sandTextureCache.has(safeIdx)) {
    return sandTextureCache.get(safeIdx);
  }

  const variant = SAND_VARIANTS[safeIdx];

  const diffuseCanvas = document.createElement('canvas');
  diffuseCanvas.width = size;
  diffuseCanvas.height = size;
  const diffuseCtx = diffuseCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bumpCtx = bumpCanvas.getContext('2d');

  if (!diffuseCtx || !bumpCtx) {
    throw new Error('Canvas 2D Context 초기화 실패');
  }

  const diffuseImgData = diffuseCtx.createImageData(size, size);
  const bumpImgData = bumpCtx.createImageData(size, size);
  const dData = diffuseImgData.data;
  const bData = bumpImgData.data;

  // 심리스 노이즈 레이어 (거시 모래언덕, 중간 모래알, 미세 알갱이)
  const noise1 = createSeamlessNoise(variant.grainScale, safeIdx * 100 + 41);
  const noise2 = createSeamlessNoise(variant.grainScale * 2, safeIdx * 100 + 53);
  const noise3 = createSeamlessNoise(variant.grainScale * 4, safeIdx * 100 + 67);

  const [bR, bG, bB] = variant.baseColor;
  const [dR, dG, dB] = variant.darkColor;
  const [lR, lG, lB] = variant.lightColor;
  const [cR, cG, cB] = variant.coralSpeckle;

  for (let y = 0; y < size; y++) {
    const ny = y / size;
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      const idx = (y * size + x) * 4;

      // 해저 물결 파동(Ripple) 효과
      const rippleWave = Math.sin(nx * Math.PI * 6 + Math.sin(ny * Math.PI * 4) * 1.5) * variant.rippleBias * 0.15;
      const uvX = (nx + rippleWave) * variant.grainScale;
      const uvY = (ny + rippleWave * 0.5) * variant.grainScale;

      const n1 = noise1(uvX, uvY);
      const n2 = noise2(uvX * 2, uvY * 2);
      const n3 = noise3(uvX * 4, uvY * 4);

      // 복합 모래 노이즈
      const combinedNoise = n1 * 0.50 + n2 * 0.32 + n3 * 0.18;

      // 미세 모래알 반점 노이즈
      const grainSpeckle = (Math.random() - 0.5) * 22;

      // 산호 가루 / 조개 껍데기 미세 점박이 (드문드문 배치)
      const isCoralSpeck = Math.random() < 0.025;

      let r, g, b, heightVal;

      if (isCoralSpeck) {
        r = cR;
        g = cG;
        b = cB;
        heightVal = 180;
      } else if (combinedNoise < 0.5) {
        const t = combinedNoise / 0.5;
        r = dR + (bR - dR) * t;
        g = dG + (bG - dG) * t;
        b = dB + (bB - dB) * t;
        heightVal = Math.floor(t * 128);
      } else {
        const t = (combinedNoise - 0.5) / 0.5;
        r = bR + (lR - bR) * t;
        g = bG + (lG - bG) * t;
        b = bB + (lB - bB) * t;
        heightVal = Math.floor(128 + t * 127);
      }

      r = Math.min(255, Math.max(0, r + grainSpeckle));
      g = Math.min(255, Math.max(0, g + grainSpeckle));
      b = Math.min(255, Math.max(0, b + grainSpeckle));

      dData[idx] = Math.round(r);
      dData[idx + 1] = Math.round(g);
      dData[idx + 2] = Math.round(b);
      dData[idx + 3] = 255;

      const finalBump = Math.min(255, Math.max(0, heightVal + grainSpeckle * 0.4));
      bData[idx] = finalBump;
      bData[idx + 1] = finalBump;
      bData[idx + 2] = finalBump;
      bData[idx + 3] = 255;
    }
  }

  diffuseCtx.putImageData(diffuseImgData, 0, 0);
  bumpCtx.putImageData(bumpImgData, 0, 0);

  const diffuseTexture = new THREE.CanvasTexture(diffuseCanvas);
  diffuseTexture.wrapS = THREE.RepeatWrapping;
  diffuseTexture.wrapT = THREE.RepeatWrapping;
  diffuseTexture.colorSpace = THREE.SRGBColorSpace;

  const bumpTexture = new THREE.CanvasTexture(bumpCanvas);
  bumpTexture.wrapS = THREE.RepeatWrapping;
  bumpTexture.wrapT = THREE.RepeatWrapping;

  const result = { diffuseMap: diffuseTexture, bumpMap: bumpTexture };
  sandTextureCache.set(safeIdx, result);

  console.log(`🏖️ [SandTexture] 해저 모래 절차적 텍스처 변형 #${safeIdx} ('${variant.name}') Canvas 생성 완료`);
  return result;
}

/**
 * 바닥 크기에 최적화된 해저 모래 재질 생성
 * @param {number} [variantIndex=0] 
 * @param {number} [width=260] 
 * @param {number} [depth=8] 
 * @param {number} [tintColor=0xffffff] 
 * @returns {THREE.MeshStandardMaterial}
 */
export function createSandMaterial(variantIndex = 0, width = 260, depth = 8, tintColor = 0xffffff) {
  const { diffuseMap, bumpMap } = generateSandTexture(variantIndex);

  const clonedDiffuse = diffuseMap.clone();
  const clonedBump = bumpMap.clone();

  // 2m 당 1회 타일링되도록 스케일 설정
  const repeatX = Math.max(1.0, Number((width / 2.2).toFixed(1)));
  const repeatY = Math.max(1.0, Number((depth / 2.2).toFixed(1)));

  clonedDiffuse.repeat.set(repeatX, repeatY);
  clonedBump.repeat.set(repeatX, repeatY);

  clonedDiffuse.needsUpdate = true;
  clonedBump.needsUpdate = true;

  const material = new THREE.MeshStandardMaterial({
    color: tintColor,
    map: clonedDiffuse,
    bumpMap: clonedBump,
    bumpScale: 0.03,       // 부드러운 모래알 굴곡
    roughness: 0.85,       // 물속 젖은 고운 모래의 은은한 난반사
    metalness: 0.04,
    flatShading: false
  });

  return material;
}

/**
 * 3D 플랫폼(발판) 박스 전면/측면/상면에 최적화된 심리스 모래 재질 배열 생성
 * [0: +X, 1: -X, 2: +Y(상단), 3: -Y(하단), 4: +Z(전면), 5: -Z(후면)]
 * @param {number} [variantIndex=0]
 * @param {number} [width=3.5]
 * @param {number} [height=0.8]
 * @param {number} [depth=1.8]
 * @param {number} [tintColor=0xffffff]
 * @returns {THREE.Material[]}
 */
export function createPlatformSandMaterial(
  variantIndex = 0,
  width = 3.5,
  height = 0.8,
  depth = 1.8,
  tintColor = 0xffffff
) {
  const { diffuseMap, bumpMap } = generateSandTexture(variantIndex);

  // 1. 상단 면 (+Y: 밟는 모래 표면)
  const topDiff = diffuseMap.clone();
  const topBump = bumpMap.clone();
  topDiff.repeat.set(
    Math.max(0.8, Number((width / 1.8).toFixed(2))),
    Math.max(0.8, Number((depth / 1.8).toFixed(2)))
  );
  topBump.repeat.copy(topDiff.repeat);
  topDiff.needsUpdate = true;
  topBump.needsUpdate = true;

  const topMat = new THREE.MeshStandardMaterial({
    color: tintColor,
    map: topDiff,
    bumpMap: topBump,
    bumpScale: 0.04,
    roughness: 0.82,
    metalness: 0.03,
    flatShading: false
  });

  // 2. 좌우 측면 (+X, -X)
  const sideXDiff = diffuseMap.clone();
  const sideXBump = bumpMap.clone();
  sideXDiff.repeat.set(
    Math.max(0.6, Number((depth / 1.8).toFixed(2))),
    Math.max(0.6, Number((height / 1.5).toFixed(2)))
  );
  sideXBump.repeat.copy(sideXDiff.repeat);
  sideXDiff.needsUpdate = true;
  sideXBump.needsUpdate = true;

  const sideXMat = new THREE.MeshStandardMaterial({
    color: 0xe5d8be,
    map: sideXDiff,
    bumpMap: sideXBump,
    bumpScale: 0.03,
    roughness: 0.88,
    metalness: 0.02
  });

  // 3. 앞뒤 측면 (+Z, -Z: 플레이어 시야 정면)
  const sideZDiff = diffuseMap.clone();
  const sideZBump = bumpMap.clone();
  sideZDiff.repeat.set(
    Math.max(0.8, Number((width / 1.8).toFixed(2))),
    Math.max(0.6, Number((height / 1.5).toFixed(2)))
  );
  sideZBump.repeat.copy(sideZDiff.repeat);
  sideZDiff.needsUpdate = true;
  sideZBump.needsUpdate = true;

  const sideZMat = new THREE.MeshStandardMaterial({
    color: 0xebdcb9,
    map: sideZDiff,
    bumpMap: sideZBump,
    bumpScale: 0.035,
    roughness: 0.85,
    metalness: 0.03
  });

  // 4. 하단 면 (-Y)
  const botDiff = diffuseMap.clone();
  const botBump = bumpMap.clone();
  botDiff.repeat.copy(topDiff.repeat);
  botBump.repeat.copy(topDiff.repeat);
  botDiff.needsUpdate = true;
  botBump.needsUpdate = true;

  const botMat = new THREE.MeshStandardMaterial({
    color: 0xb5a484, // 하단 음영
    map: botDiff,
    bumpMap: botBump,
    bumpScale: 0.02,
    roughness: 0.92,
    metalness: 0.01
  });

  // BoxGeometry face order: +X, -X, +Y, -Y, +Z, -Z
  return [sideXMat, sideXMat, topMat, botMat, sideZMat, sideZMat];
}

