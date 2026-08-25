import * as THREE from 'three';
import { QUESTION_BLOCK_CONFIG } from './constants.js';
import { playBlockHitSound, playCoinSound, playPowerupAppearSound } from './audio.js';
import { createSparkleParticle, createDustParticle } from './particles.js';
import { createPowerUp } from './powerups.js';

// 텍스처 캐시
let activeQuestionTexture = null;
let usedQuestionTexture = null;

/**
 * HTML Canvas 2D를 이용한 마리오 스타일 물음표(?) 및 사용 완료 블록 텍스처 생성
 * @param {boolean} isUsed 
 * @returns {THREE.CanvasTexture}
 */
export function getQuestionBlockTexture(isUsed = false) {
  if (isUsed && usedQuestionTexture) return usedQuestionTexture;
  if (!isUsed && activeQuestionTexture) return activeQuestionTexture;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  if (!isUsed) {
    // 1. 활성 상태: 골드 옐로우/오렌지 물음표 블록
    const grad = ctx.createLinearGradient(0, 0, 128, 128);
    grad.addColorStop(0, '#fbbf24'); // 밝은 골드 옐로우
    grad.addColorStop(0.5, '#f59e0b');
    grad.addColorStop(1, '#d97706'); // 앰버 오렌지

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    // 외곽 굵은 테두리
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 120, 120);

    // 내부 베벨 하이라이트
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, 108, 108);

    // 네 귀퉁이 리벳/볼트 점
    ctx.fillStyle = '#78350f';
    const rivets = [[16, 16], [112, 16], [16, 112], [112, 112]];
    rivets.forEach(([rx, ry]) => {
      ctx.beginPath();
      ctx.arc(rx, ry, 4, 0, Math.PI * 2);
      ctx.fill();
    });

    // 중앙 '?' 마크 (도톰한 산세리프 + 그림자 엠보싱)
    ctx.font = 'bold 78px "Arial Black", "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // 물음표 그림자
    ctx.fillStyle = '#78350f';
    ctx.fillText('?', 67, 67);

    // 물음표 본체
    ctx.fillStyle = '#ffffff';
    ctx.fillText('?', 64, 64);
  } else {
    // 2. 사용 완료(비활성) 상태: 짙은 스톤 브라운/회색 빈 블록
    const grad = ctx.createLinearGradient(0, 0, 128, 128);
    grad.addColorStop(0, '#78716c');
    grad.addColorStop(1, '#57534e');

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    // 외곽 테두리
    ctx.strokeStyle = '#292524';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 120, 120);

    // 내부 음각 프레임
    ctx.strokeStyle = '#44403c';
    ctx.lineWidth = 4;
    ctx.strokeRect(12, 12, 104, 104);

    // 네 귀퉁이 리벳 점
    ctx.fillStyle = '#292524';
    const rivets = [[16, 16], [112, 16], [16, 112], [112, 112]];
    rivets.forEach(([rx, ry]) => {
      ctx.beginPath();
      ctx.arc(rx, ry, 4, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;

  if (isUsed) {
    usedQuestionTexture = texture;
  } else {
    activeQuestionTexture = texture;
  }

  return texture;
}

/**
 * 단일 물음표 블록 3D 메쉬 생성
 * @param {Object} data 
 * @returns {THREE.Mesh}
 */
export function createQuestionBlockMesh(data) {
  const width = data.width || QUESTION_BLOCK_CONFIG.WIDTH;
  const height = data.height || QUESTION_BLOCK_CONFIG.HEIGHT;
  const depth = data.depth || QUESTION_BLOCK_CONFIG.DEPTH;

  const geometry = new THREE.BoxGeometry(width, height, depth);
  const texture = getQuestionBlockTexture(false);

  const material = new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 0.35,
    metalness: 0.2
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(data.x, data.y, data.z || 0.0);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = data.id || 'question_block';

  return mesh;
}

/**
 * 복수 물음표 블록 3D 오브젝트 초기화 및 씬 등록
 * @param {THREE.Scene} scene 
 * @param {Array} blocksData 
 * @returns {{ blocks: Array, group: THREE.Group }}
 */
export function createQuestionBlocks(scene, blocksData = []) {
  const group = new THREE.Group();
  group.name = 'question_blocks_group';

  const blocks = blocksData.map((data, index) => {
    const mesh = createQuestionBlockMesh(data);
    group.add(mesh);

    return {
      id: data.id || `qblock_${index + 1}`,
      x: data.x,
      y: data.y,
      baseY: data.y,
      z: data.z || 0.0,
      width: data.width || QUESTION_BLOCK_CONFIG.WIDTH,
      height: data.height || QUESTION_BLOCK_CONFIG.HEIGHT,
      depth: data.depth || QUESTION_BLOCK_CONFIG.DEPTH,
      halfWidth: (data.width || QUESTION_BLOCK_CONFIG.WIDTH) / 2,
      halfHeight: (data.height || QUESTION_BLOCK_CONFIG.HEIGHT) / 2,
      itemType: data.itemType || (Math.random() < QUESTION_BLOCK_CONFIG.POWERUP_PROBABILITY ? 'powerup' : 'coin'),
      mesh,
      isUsed: false,
      isBumping: false,
      bumpTimer: 0,
      bumpDuration: 0.16,
      bobTimer: Math.random() * Math.PI * 2, // 위상 분산
      minX: data.x - (data.width || QUESTION_BLOCK_CONFIG.WIDTH) / 2,
      maxX: data.x + (data.width || QUESTION_BLOCK_CONFIG.WIDTH) / 2,
      minY: data.y - (data.height || QUESTION_BLOCK_CONFIG.HEIGHT) / 2,
      maxY: data.y + (data.height || QUESTION_BLOCK_CONFIG.HEIGHT) / 2
    };
  });

  scene.add(group);

  return {
    blocks,
    group
  };
}

/**
 * 물음표 블록 애니메이션 업데이트 (둥실둥실 bobbing 및 머리 피격 bump bounce)
 * @param {Array} blocks 
 * @param {number} delta 
 */
export function updateQuestionBlocks(blocks, delta) {
  if (!blocks || blocks.length === 0) return;

  for (const block of blocks) {
    // 1. 머리 피격 시 위로 퉁! 튀어오르는 bump 애니메이션
    if (block.isBumping) {
      block.bumpTimer += delta;
      const progress = block.bumpTimer / block.bumpDuration;

      if (progress >= 1.0) {
        block.isBumping = false;
        block.y = block.baseY;
      } else {
        // 부드러운 사인 포물선 범프
        const bumpOffset = Math.sin(progress * Math.PI) * QUESTION_BLOCK_CONFIG.BUMP_HEIGHT;
        block.y = block.baseY + bumpOffset;
      }
    } 
    // 2. 미사용 블록의 은은한 둥실둥실(bobbing) 애니메이션
    else if (!block.isUsed) {
      block.bobTimer += delta * QUESTION_BLOCK_CONFIG.BOB_SPEED;
      const bobOffset = Math.sin(block.bobTimer) * QUESTION_BLOCK_CONFIG.BOB_AMPLITUDE;
      block.y = block.baseY + bobOffset;
    } else {
      block.y = block.baseY;
    }

    // AABB 경계 갱신
    block.minY = block.y - block.halfHeight;
    block.maxY = block.y + block.halfHeight;
    block.minX = block.x - block.halfWidth;
    block.maxX = block.x + block.halfWidth;

    if (block.mesh) {
      block.mesh.position.y = block.y;
    }
  }
}

/**
 * 플레이어가 아래에서 머리로 블록을 쳤을 때 실행되는 핵심 핸들러
 * @param {Object} block 
 * @param {import('./player.js').Player} player 
 * @param {THREE.Scene} scene 
 * @param {import('./ui.js').GameUI} [ui] 
 * @param {Array} [powerupsList] 
 */
export function hitQuestionBlock(block, player, scene, ui = null, powerupsList = []) {
  if (!block) return;

  // 1. 이미 사용된 블록인 경우: 묵직한 딱딱한 타격음만 재생
  if (block.isUsed) {
    playBlockHitSound();
    block.isBumping = true;
    block.bumpTimer = 0;
    return;
  }

  // 2. 미사용 블록 첫 타격: 아이템 지급 및 사용 완료 상태 전환
  block.isUsed = true;
  block.isBumping = true;
  block.bumpTimer = 0;

  // 블록 텍스처를 '사용 완료' 스톤 브라운으로 교체
  if (block.mesh && block.mesh.material) {
    const usedTexture = getQuestionBlockTexture(true);
    block.mesh.material.map = usedTexture;
    block.mesh.material.roughness = 0.6;
    block.mesh.material.metalness = 0.1;
    block.mesh.material.needsUpdate = true;
  }

  // 타격 사운드 재생
  playBlockHitSound();

  // 타격 지점 먼지 파티클
  createDustParticle({ x: block.x, y: block.baseY - block.halfHeight, z: block.z }, scene);

  // 3. 아이템 방출 처리
  if (block.itemType === 'coin') {
    // (A) 코인 아이템 방출: 솟구쳐 오르는 반짝임 + 즉시 코인 +1 및 사운드
    player.coins += 1;
    playCoinSound();
    
    // 블록 위 코인 팝 반짝임 파티클
    const popPos = { x: block.x, y: block.baseY + block.height / 2 + 0.6, z: block.z };
    createSparkleParticle(popPos, scene);

    if (ui) {
      ui.updateScore(player.coins);
      ui.playScoreEffect();
    }

    console.log(`🪙 [? Block] 코인 획득! (현재 코인: ${player.coins})`);
  } else if (block.itemType === 'powerup') {
    // (B) 파워업(슈퍼 버섯) 아이템 방출
    const spawnPos = {
      x: block.x,
      y: block.baseY + block.halfHeight + 0.1,
      z: block.z
    };
    
    const powerupItem = createPowerUp(scene, spawnPos, 'mushroom');
    if (powerupsList) {
      powerupsList.push(powerupItem);
    }

    playPowerupAppearSound();
    createSparkleParticle(spawnPos, scene);

    console.log(`🍄 [? Block] 슈퍼 버섯이 블록 위로 튀어나왔습니다!`);
  }
}
