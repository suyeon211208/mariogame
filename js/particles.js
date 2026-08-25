import * as THREE from 'three';

/**
 * 8단계: Three.js 기반 실시간 파티클 이펙트 모듈
 * - 점프 시 발밑 먼지(Dust)
 * - 코인 획득 시 반짝임(Sparkle)
 * - 적 처치(스톰프) 시 폭발/연기(Explosion)
 * - 자동 수명(lifetime) 관리 및 메모리 해제 지원
 */

// 활성 파티클 관리 배열
const activeParticles = [];

// 공유 지오메트리 캐시 (성능 최적화)
const boxGeo = new THREE.BoxGeometry(0.15, 0.15, 0.15);
const smallSphereGeo = new THREE.SphereGeometry(0.08, 6, 6);
const starGeo = new THREE.TetrahedronGeometry(0.12, 0);

/**
 * 1. 점프 / 착지 시 발밑 먼지 이펙트 생성
 * @param {THREE.Vector3|Object} position 
 * @param {THREE.Scene} scene 
 */
export function createDustParticle(position, scene) {
  if (!scene || !position) return;

  const count = 5; // 먼지 파티클 개수
  for (let i = 0; i < count; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.85
    });

    const mesh = new THREE.Mesh(boxGeo, mat);
    
    // 플레이어 발밑 위치에 약간의 랜덤 오프셋
    const offsetX = (Math.random() - 0.5) * 0.6;
    const offsetY = -0.45 + (Math.random() * 0.1);
    mesh.position.set(position.x + offsetX, position.y + offsetY, position.z);

    const initialScale = 0.8 + Math.random() * 0.6;
    mesh.scale.setScalar(initialScale);
    mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);

    scene.add(mesh);

    activeParticles.push({
      mesh,
      velocity: new THREE.Vector3(
        (Math.random() - 0.5) * 2.2,
        0.8 + Math.random() * 1.4,
        (Math.random() - 0.5) * 0.5
      ),
      gravity: -3.5,
      rotSpeed: (Math.random() - 0.5) * 5.0,
      life: 0.35,
      maxLife: 0.35,
      initialScale
    });
  }
}

/**
 * 2. 코인 획득 시 화려한 황금빛 반짝임(Sparkle) 이펙트 생성
 * @param {THREE.Vector3|Object} position 
 * @param {THREE.Scene} scene 
 */
export function createSparkleParticle(position, scene) {
  if (!scene || !position) return;

  const count = 10;
  const colors = [0xfef08a, 0xfacc15, 0xffffff, 0xfbbf24];

  for (let i = 0; i < count; i++) {
    const color = colors[Math.floor(Math.random() * colors.length)];
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 1.0
    });

    const mesh = new THREE.Mesh(starGeo, mat);
    mesh.position.set(position.x, position.y, position.z);

    const initialScale = 0.9 + Math.random() * 0.7;
    mesh.scale.setScalar(initialScale);

    scene.add(mesh);

    // 360도 원형 방사 속도
    const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
    const speed = 2.5 + Math.random() * 3.0;

    activeParticles.push({
      mesh,
      velocity: new THREE.Vector3(
        Math.cos(angle) * speed,
        Math.sin(angle) * speed + 1.2,
        (Math.random() - 0.5) * 0.8
      ),
      gravity: -6.0,
      rotSpeed: (Math.random() - 0.5) * 12.0,
      life: 0.55,
      maxLife: 0.55,
      initialScale
    });
  }
}

/**
 * 3. 적 처치 시 팝 폭발 및 연기 파티클 생성
 * @param {THREE.Vector3|Object} position 
 * @param {THREE.Scene} scene 
 */
export function createExplosionParticle(position, scene) {
  if (!scene || !position) return;

  const count = 14;
  const colors = [0xef4444, 0xf97316, 0xfacc15, 0x78350f, 0xffffff];

  for (let i = 0; i < count; i++) {
    const color = colors[Math.floor(Math.random() * colors.length)];
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.95
    });

    const mesh = new THREE.Mesh(smallSphereGeo, mat);
    mesh.position.set(position.x, position.y, position.z);

    const initialScale = 1.0 + Math.random() * 0.8;
    mesh.scale.setScalar(initialScale);

    scene.add(mesh);

    const angle = Math.random() * Math.PI * 2;
    const speed = 3.0 + Math.random() * 4.2;

    activeParticles.push({
      mesh,
      velocity: new THREE.Vector3(
        Math.cos(angle) * speed,
        Math.sin(angle) * speed + 2.0,
        (Math.random() - 0.5) * 1.5
      ),
      gravity: -10.0,
      rotSpeed: (Math.random() - 0.5) * 8.0,
      life: 0.45,
      maxLife: 0.45,
      initialScale
    });
  }
}

/**
 * 4. 스테이지 클리어 시 축하 색종이(Confetti) 이펙트
 * @param {THREE.Vector3|Object} position 
 * @param {THREE.Scene} scene 
 */
export function createClearConfetti(position, scene) {
  if (!scene || !position) return;

  const count = 28;
  const colors = [0x22c55e, 0x3b82f6, 0xfacc15, 0xec4899, 0xa855f7, 0x38bdf8];

  for (let i = 0; i < count; i++) {
    const color = colors[Math.floor(Math.random() * colors.length)];
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 1.0,
      side: THREE.DoubleSide
    });

    const mesh = new THREE.Mesh(boxGeo, mat);
    mesh.position.set(position.x, position.y + 1.0, position.z);

    const initialScale = 0.7 + Math.random() * 0.8;
    mesh.scale.set(initialScale, initialScale * 0.4, initialScale);

    scene.add(mesh);

    activeParticles.push({
      mesh,
      velocity: new THREE.Vector3(
        (Math.random() - 0.5) * 7.5,
        4.0 + Math.random() * 6.5,
        (Math.random() - 0.5) * 2.5
      ),
      gravity: -8.0,
      rotSpeed: (Math.random() - 0.5) * 15.0,
      life: 1.4,
      maxLife: 1.4,
      initialScale
    });
  }
}

/**
 * 5. 매 프레임 파티클 물리 이동 및 생명주기 관리
 * @param {number} deltaTime 
 * @param {THREE.Scene} scene 
 */
export function updateParticles(deltaTime, scene) {
  if (!scene || activeParticles.length === 0) return;

  for (let i = activeParticles.length - 1; i >= 0; i--) {
    const p = activeParticles[i];
    p.life -= deltaTime;

    if (p.life <= 0) {
      // 씬에서 제거 및 리소스 해제
      scene.remove(p.mesh);
      if (p.mesh.material) p.mesh.material.dispose();
      activeParticles.splice(i, 1);
      continue;
    }

    // 위치 업데이트
    p.velocity.y += p.gravity * deltaTime;
    p.mesh.position.x += p.velocity.x * deltaTime;
    p.mesh.position.y += p.velocity.y * deltaTime;
    p.mesh.position.z += p.velocity.z * deltaTime;

    // 회전 애니메이션
    p.mesh.rotation.x += p.rotSpeed * deltaTime;
    p.mesh.rotation.y += p.rotSpeed * deltaTime;

    // 투명도 및 크기 페이드 아웃
    const progress = Math.max(0, p.life / p.maxLife);
    if (p.mesh.material) {
      p.mesh.material.opacity = progress;
    }
    p.mesh.scale.setScalar(p.initialScale * (0.3 + 0.7 * progress));
  }
}

/**
 * 레벨 재시작 시 잔여 파티클 일괄 정리
 * @param {THREE.Scene} scene 
 */
export function clearAllParticles(scene) {
  if (!scene) return;
  for (const p of activeParticles) {
    scene.remove(p.mesh);
    if (p.mesh.material) p.mesh.material.dispose();
  }
  activeParticles.length = 0;
}
