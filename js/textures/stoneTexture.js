import * as THREE from 'three';

/**
 * 돌/암석(Stone/Rock) 절차적 Canvas 텍스처 생성 및 캐싱 모듈
 * - 외부 이미지 의존성 없이 Canvas 2D API와 프랙탈 펄린/노이즈 알고리즘으로 생성
 * - 매끄러운 4방향 타일링(Seamless Tiling) 지원
 * - Diffuse (Albedo) 맵과 Bump (Normal/Height) 맵을 쌍으로 생성
 * - 메모리 절약을 위한 싱글톤 텍스처 캐싱 적용
 */

// 5가지 고유한 암석 변형 정의 (밝은 회색 및 베이지 톤)
export const STONE_VARIANTS = [
  {
    name: 'Granite (화강암)',
    baseColor: [184, 188, 196],   // #b8bcc4 (밝은 쿨 화강암 그레이)
    darkColor: [142, 146, 154],   // #8e929a (음영 노이즈)
    lightColor: [222, 226, 234],  // #dee2ea (하이라이트 석영)
    speckleIntensity: 0.22,
    strataBias: 0.0,
    grainScale: 8
  },
  {
    name: 'Sandstone (사암)',
    baseColor: [208, 198, 180],   // #d0c6b4 (따뜻한 웜 샌드스톤 베이지)
    darkColor: [168, 158, 140],   // #a89e8c
    lightColor: [238, 230, 214],  // #eee6d6
    speckleIntensity: 0.15,
    strataBias: 0.40,             // 수평 퇴적층 결
    grainScale: 6
  },
  {
    name: 'Slate (점판암)',
    baseColor: [172, 179, 190],   // #acb3be (부드러운 슬레이트 블루그레이)
    darkColor: [136, 142, 152],   // #888e98
    lightColor: [210, 216, 226],  // #d2d8e2
    speckleIntensity: 0.12,
    strataBias: 0.25,
    grainScale: 10
  },
  {
    name: 'Limestone (석회암)',
    baseColor: [202, 197, 188],   // #cac5bc (뉴트럴 라이트 미네랄 석회암)
    darkColor: [162, 157, 148],   // #a29d94
    lightColor: [234, 230, 222],  // #eae6de
    speckleIntensity: 0.18,
    strataBias: 0.10,
    grainScale: 7
  },
  {
    name: 'Basalt / Ash Rock (밝은 화산암/암석)',
    baseColor: [165, 169, 176],   // #a5a9b0 (미디엄 라이트 로크 그레이)
    darkColor: [130, 134, 140],   // #82868c
    lightColor: [202, 206, 214],  // #cad2d6
    speckleIntensity: 0.25,
    strataBias: 0.0,
    grainScale: 12
  }
];

// 생성된 텍스처 마스터 캐시 (variantIndex -> { diffuseMap, bumpMap })
const textureCache = new Map();

/**
 * 4방향 완벽 심리스 래핑(Seamless Tiling)을 지원하는 2D 값 노이즈 생성기
 * @param {number} gridScale 
 * @param {number} seed 
 * @returns {(x: number, y: number) => number}
 */
function createSeamlessNoise(gridScale = 8, seed = 12345) {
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
 * 단일 변형에 대한 캔버스 기반 돌 확산 맵(Diffuse Map) 및 범프 맵(Bump Map) 절차적 생성
 * @param {number} variantIndex 
 * @param {number} [size=256] 캔버스 해상도 (256x256 권장)
 * @returns {{ diffuseMap: THREE.CanvasTexture, bumpMap: THREE.CanvasTexture }}
 */
export function generateStoneTexture(variantIndex = 0, size = 256) {
  const safeIdx = Math.abs(variantIndex) % STONE_VARIANTS.length;
  if (textureCache.has(safeIdx)) {
    return textureCache.get(safeIdx);
  }

  const variant = STONE_VARIANTS[safeIdx];

  // 1. Diffuse Canvas & Bump Canvas 생성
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

  // 3개 옥타브의 심리스 노이즈 생성 (거시 구조, 중간 질감, 미세 입자)
  const noise1 = createSeamlessNoise(variant.grainScale, safeIdx * 100 + 11);
  const noise2 = createSeamlessNoise(variant.grainScale * 2, safeIdx * 100 + 23);
  const noise3 = createSeamlessNoise(variant.grainScale * 4, safeIdx * 100 + 37);

  const [bR, bG, bB] = variant.baseColor;
  const [dR, dG, dB] = variant.darkColor;
  const [lR, lG, lB] = variant.lightColor;

  for (let y = 0; y < size; y++) {
    const ny = y / size;
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      const idx = (y * size + x) * 4;

      // 다중 옥타브 프랙탈 펄린/노이즈 합성
      const uvX = nx * variant.grainScale;
      // 수평 퇴적층(Strata) 결 효과 적용
      const uvY = (ny + (Math.sin(nx * Math.PI * 4) * variant.strataBias * 0.1)) * variant.grainScale;

      const n1 = noise1(uvX, uvY);
      const n2 = noise2(uvX * 2, uvY * 2);
      const n3 = noise3(uvX * 4, uvY * 4);

      // 복합 노이즈 값 (0.0 ~ 1.0)
      const combinedNoise = n1 * 0.55 + n2 * 0.30 + n3 * 0.15;

      // 미세 석영/암석 알갱이 스펙클 노이즈
      const speckle = (Math.random() - 0.5) * variant.speckleIntensity * 255;

      // 명암 보간 (어두운 골짜기 vs 밝은 능선)
      let r, g, b, heightVal;

      if (combinedNoise < 0.5) {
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

      // 스펙클 미세 반점 가산
      r = Math.min(255, Math.max(0, r + speckle));
      g = Math.min(255, Math.max(0, g + speckle));
      b = Math.min(255, Math.max(0, b + speckle));

      // Diffuse Map 픽셀 기록
      dData[idx] = Math.round(r);
      dData[idx + 1] = Math.round(g);
      dData[idx + 2] = Math.round(b);
      dData[idx + 3] = 255;

      // Bump Map (표면 굴곡/요철) 픽셀 기록
      const finalBump = Math.min(255, Math.max(0, heightVal + speckle * 0.5));
      bData[idx] = finalBump;
      bData[idx + 1] = finalBump;
      bData[idx + 2] = finalBump;
      bData[idx + 3] = 255;
    }
  }

  diffuseCtx.putImageData(diffuseImgData, 0, 0);
  bumpCtx.putImageData(bumpImgData, 0, 0);

  // Three.js CanvasTexture 인스턴스화
  const diffuseTexture = new THREE.CanvasTexture(diffuseCanvas);
  diffuseTexture.wrapS = THREE.RepeatWrapping;
  diffuseTexture.wrapT = THREE.RepeatWrapping;
  diffuseTexture.colorSpace = THREE.SRGBColorSpace;

  const bumpTexture = new THREE.CanvasTexture(bumpCanvas);
  bumpTexture.wrapS = THREE.RepeatWrapping;
  bumpTexture.wrapT = THREE.RepeatWrapping;

  const result = { diffuseMap: diffuseTexture, bumpMap: bumpTexture };
  textureCache.set(safeIdx, result);

  console.log(`🪨 [StoneTexture] 암석 절차적 텍스처 변형 #${safeIdx} ('${variant.name}') Canvas 생성 및 캐시 완료`);
  return result;
}

/**
 * 사용 가능한 돌 텍스처 변형 개수 반환
 * @returns {number}
 */
export function getStoneVariantCount() {
  return STONE_VARIANTS.length;
}

/**
 * 플랫폼 크기(width, height, depth)에 최적화된 심리스 돌 재질(MeshStandardMaterial) 생성
 * - 기본 텍스처는 캐시에서 공유하며, UV Repeat를 플랫폼 비율에 맞게 조정
 * 
 * @param {number} variantIndex 암석 스타일 인덱스 (0~4)
 * @param {number} width 플랫폼 폭 (X)
 * @param {number} height 플랫폼 높이 (Y)
 * @param {number} depth 플랫폼 깊이 (Z)
 * @param {number|THREE.Color} [tintColor] 추가 틴트 색상 (기본값: 0xffffff)
 * @returns {THREE.MeshStandardMaterial}
 */
export function createStoneMaterial(variantIndex = 0, width = 3.0, height = 0.8, depth = 2.4, tintColor = 0xffffff) {
  const { diffuseMap, bumpMap } = generateStoneTexture(variantIndex);

  // 텍스처 복제(Clone)를 통해 동일한 캔버스 이미지를 공유하면서 UV Repeat만 독립 설정
  const clonedDiffuse = diffuseMap.clone();
  const clonedBump = bumpMap.clone();

  // 1.5m 당 1회 타일링되도록 스케일 비율 계산 (늘어남/왜곡 방지)
  const repeatX = Math.max(1.0, Number((width / 1.6).toFixed(2)));
  const repeatY = Math.max(0.6, Number((depth / 1.6).toFixed(2)));

  clonedDiffuse.repeat.set(repeatX, repeatY);
  clonedBump.repeat.set(repeatX, repeatY);

  clonedDiffuse.needsUpdate = true;
  clonedBump.needsUpdate = true;

  // 무광(Matte) 돌 재질 파라미터 적용 (밝고 선명한 자연 암석 질감)
  const material = new THREE.MeshStandardMaterial({
    color: tintColor,
    map: clonedDiffuse,
    bumpMap: clonedBump,
    bumpScale: 0.035,      // 자연스러운 표면 굴곡 (과도한 음영 방지)
    roughness: 0.80,       // 균형 잡힌 무광 거칠기
    metalness: 0.0,        // 완전 비금속
    flatShading: false
  });

  return material;
}
