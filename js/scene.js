import * as THREE from 'three';
import { createPlatformSandMaterial } from './textures/sandTexture.js';

/**
 * 1단계: 3D 해저(Underwater Ocean) 기본 씬 설정 모듈
 * 씬, 수중 그라디언트 배경, 해저 안개(Fog), 수중 조명, 고운 모래 바닥을 생성하고 관리합니다.
 */

// 해저 심해 및 안개 색상 정의
export const OCEAN_TOP_COLOR = '#38bdf8';    // 상단: 햇살이 비치는 맑은 수면 청록
export const OCEAN_MID_COLOR = '#0284c7';    // 중단: 맑고 푸른 바다빛
export const OCEAN_DEEP_COLOR = '#0369a1';   // 하단: 깊은 심해 청남색
export const OCEAN_ABYSS_COLOR = '#082f49';  // 최하단: 깊은 해저 네이비
export const FOG_COLOR = 0x075985;           // 수중 원경 안개 색상 (푸른빛)

/**
 * 수심에 따른 깊이감을 제공하는 절차적 수중 그라디언트 텍스처 생성
 * @returns {THREE.CanvasTexture}
 */
export function createOceanGradientBackground() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  const gradient = ctx.createLinearGradient(0, 0, 0, 256);
  gradient.addColorStop(0.0, OCEAN_TOP_COLOR);     // 0% 수면 (밝은 청록)
  gradient.addColorStop(0.35, OCEAN_MID_COLOR);    // 35% 중층 수심 (푸른 바다)
  gradient.addColorStop(0.70, OCEAN_DEEP_COLOR);   // 70% 심해 (청남색)
  gradient.addColorStop(1.0, OCEAN_ABYSS_COLOR);   // 100% 해저 바닥 (어두운 네이비)

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 256);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Three.js 씬 생성 및 수중 배경/안개 설정
 */
export function createScene() {
  const scene = new THREE.Scene();
  scene.background = createOceanGradientBackground();
  scene.fog = new THREE.Fog(FOG_COLOR, 32, 135);
  return scene;
}

/**
 * 2.5D 사이드뷰 카메라 생성 (x축 횡스크롤 기준)
 * @param {number} aspect - 뷰포트 종횡비
 */
export function createCamera(aspect = window.innerWidth / window.innerHeight) {
  // fov 50으로 원근감을 적절히 유지하면서 2.5D 느낌을 연출
  const camera = new THREE.PerspectiveCamera(50, aspect, 0.1, 1000);
  
  // 사이드뷰 위치: x=0 (플레이어 추적 기준점), y=4 (시선 높이), z=14 (적당한 거리감과 입체감)
  camera.position.set(0, 4, 14);
  camera.lookAt(0, 2, 0);
  
  return camera;
}

/**
 * 수중 조명 생성 (청량한 수중 산란광과 수면 투과 태양광)
 * @param {THREE.Scene} scene 
 */
export function createLights(scene) {
  // 1. 부드러운 수중 환경광 (청록빛 산란광)
  const ambientLight = new THREE.AmbientLight(0xbae6fd, 0.70);
  scene.add(ambientLight);

  // 2. 수면 투과광과 해저 모래 반사광 (Hemisphere Light)
  const hemiLight = new THREE.HemisphereLight(0x38bdf8, 0x164e63, 0.45);
  hemiLight.position.set(40, 25, 0);
  scene.add(hemiLight);

  // 3. 수면에서 내려쬐는 태양 직사광 (Directional Light + 부드러운 그림자)
  const dirLight = new THREE.DirectionalLight(0xf0fdfa, 1.25);
  dirLight.position.set(45, 32, 16);
  dirLight.castShadow = true;

  // 그림자 품질 및 영역 최적화 (2.5D 횡스크롤 전 구간 커버)
  dirLight.shadow.mapSize.width = 2048;
  dirLight.shadow.mapSize.height = 2048;
  dirLight.shadow.camera.near = 0.5;
  dirLight.shadow.camera.far = 100;
  dirLight.shadow.camera.left = -60;
  dirLight.shadow.camera.right = 60;
  dirLight.shadow.camera.top = 30;
  dirLight.shadow.camera.bottom = -15;
  dirLight.shadow.bias = -0.0005;

  scene.add(dirLight);

  return { ambientLight, hemiLight, dirLight };
}

/**
 * 해저 모래(Sand) 바닥 생성 (확장된 맵 길이 대응)
 * @param {THREE.Scene} scene 
 */
export function createGround(scene) {
  const groundWidth = 260;
  const groundHeight = 3;
  const groundDepth = 8;

  // 바닥 메인 박스
  const geometry = new THREE.BoxGeometry(groundWidth, groundHeight, groundDepth);
  
  // 전체 면(상단, 측면, 전면, 후면)에 통일된 해저 모래 재질 적용
  const materials = createPlatformSandMaterial(0, groundWidth, groundHeight, groundDepth, 0xffffff);

  const ground = new THREE.Mesh(geometry, materials);
  // 확장된 맵 중심(x: 35)에 맞춰 배치 (x: -95 ~ 165 전 구간 커버)
  ground.position.set(35, -groundHeight / 2, 0);
  ground.receiveShadow = true;
  ground.castShadow = true;

  scene.add(ground);

  // 시각적 깊이감 강조용 은은한 수중 그리드 헬퍼
  const gridHelper = new THREE.GridHelper(groundWidth, 130, 0x0284c7, 0x0ea5e9);
  gridHelper.position.set(35, 0.01, 0);
  gridHelper.material.opacity = 0.14;
  gridHelper.material.transparent = true;
  scene.add(gridHelper);

  return { ground, gridHelper };
}
