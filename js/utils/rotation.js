import * as THREE from 'three';
import { ROTATION_CONFIG } from '../constants.js';

/**
 * 2.5D 수평 이동 방향(1 or -1)에 따른 Y축 목표 각도(라디안) 계산
 * - 모델 기본 정면(+Z) 기준
 * - 오른쪽(+X) 이동: +90도 (+π/2 rad)
 * - 왼쪽(-X) 이동: -90도 (-π/2 rad)
 * @param {number} direction 1 (오른쪽) 또는 -1 (왼쪽)
 * @returns {number} Y축 회전 목표 각도
 */
export function getFacingAngle(direction) {
  return direction >= 0 
    ? ROTATION_CONFIG.FACING_ANGLES.RIGHT 
    : ROTATION_CONFIG.FACING_ANGLES.LEFT;
}

/**
 * 3D 객체의 Y축 회전을 목표 각도로 부드럽게 보간(lerp)
 * @param {THREE.Object3D} object 대상 3D 객체/메쉬
 * @param {number} targetAngle 목표 Y축 각도(라디안)
 * @param {number} delta 프레임 경과 시간(초)
 * @param {number} [speed=ROTATION_CONFIG.ROTATION_LERP_SPEED] 회전 보간 속도
 */
export function rotateTowardsAngle(object, targetAngle, delta, speed = ROTATION_CONFIG.ROTATION_LERP_SPEED) {
  if (!object) return;
  object.rotation.y = THREE.MathUtils.lerp(
    object.rotation.y,
    targetAngle,
    Math.min(1.0, speed * delta)
  );
}

/**
 * 이동 방향(direction: 1 또는 -1)에 따라 3D 객체를 부드럽게 Y축 회전
 * @param {THREE.Object3D} object 대상 3D 객체
 * @param {number} direction 1 (오른쪽) 또는 -1 (왼쪽)
 * @param {number} delta 프레임 경과 시간
 * @param {number} [speed=ROTATION_CONFIG.ROTATION_LERP_SPEED]
 */
export function rotateTowardsDirection(object, direction, delta, speed = ROTATION_CONFIG.ROTATION_LERP_SPEED) {
  if (!object || direction === 0) return;
  const targetAngle = getFacingAngle(direction);
  rotateTowardsAngle(object, targetAngle, delta, speed);
}
