import * as THREE from 'three';
import { CAMERA_CONFIG, SPAWN_POINT } from './constants.js';

/**
 * 7단계: 2.5D 부드러운 플레이어 추적 카메라 모듈
 * 레벨 JSON의 맵 경계값(cameraBounds) 지원
 */

/**
 * 매 프레임 플레이어 위치를 기반으로 카메라 위치 및 주시점을 부드럽게 업데이트
 * @param {THREE.PerspectiveCamera} camera 
 * @param {import('./player.js').Player} player 
 * @param {number} delta 
 * @param {Object} [bounds] { minX, maxX }
 */
export function updateCamera(camera, player, delta = 0.016, bounds = null) {
  if (!camera || !player || !player.position) return;

  const minX = (bounds && typeof bounds.minX === 'number') ? bounds.minX : CAMERA_CONFIG.MIN_X;
  const maxX = (bounds && typeof bounds.maxX === 'number') ? bounds.maxX : CAMERA_CONFIG.MAX_X;

  // 1. 플레이어 X좌표를 맵 경계값으로 Clamp
  const clampedPlayerX = THREE.MathUtils.clamp(
    player.position.x,
    minX,
    maxX
  );

  // 2. 목표 카메라 위치 계산
  const targetX = clampedPlayerX + CAMERA_CONFIG.OFFSET.x;

  const heightDelta = Math.max(0, player.position.y - SPAWN_POINT.y);
  const targetY = CAMERA_CONFIG.OFFSET.y + heightDelta * CAMERA_CONFIG.VERTICAL_TRACKING;
  const targetZ = CAMERA_CONFIG.OFFSET.z;

  // 3. 델타 타임 기반 부드러운 Lerp 보간 계수 계산
  const lerpFactor = 1 - Math.pow(1 - CAMERA_CONFIG.CAMERA_LERP, delta * 60);

  // 4. 카메라 위치 부드럽게 업데이트
  camera.position.x = THREE.MathUtils.lerp(camera.position.x, targetX, lerpFactor);
  camera.position.y = THREE.MathUtils.lerp(camera.position.y, targetY, lerpFactor * 0.6);
  camera.position.z = targetZ;

  // 5. 사이드뷰 시선(LookAt) 고정 유지
  const lookTargetY = camera.position.y - (CAMERA_CONFIG.OFFSET.y - CAMERA_CONFIG.LOOK_AT_OFFSET_Y);
  camera.lookAt(camera.position.x, lookTargetY, 0);
}
