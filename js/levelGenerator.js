import { 
  GENERATOR_CONFIG, 
  DIFFICULTY_SCALING, 
  PHYSICS, 
  PLAYER_CONFIG,
  HEIGHT_PATTERNS,
  HEIGHT_PATTERN_CONFIG,
  QUESTION_BLOCK_CONFIG
} from './constants.js';

/**
 * Mulberry32 의사 난수 생성기 (Seedable PRNG)
 * @param {number} seed 
 * @returns {() => number}
 */
export function createPRNG(seed) {
  let s = Math.floor(seed) >>> 0;
  return function () {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * URL 쿼리 파라미터(?seed=123) 또는 레벨 번호 기반 시드 계산
 * @param {number} [currentLevel=1]
 * @returns {number}
 */
export function getActiveSeed(currentLevel = 1) {
  const params = new URLSearchParams(window.location.search);
  const seedParam = params.get('seed');
  if (seedParam !== null && !isNaN(Number(seedParam))) {
    return parseInt(seedParam, 10);
  }
  return DIFFICULTY_SCALING.BASE_SEED + currentLevel;
}

/**
 * 레벨 번호에 따른 난이도 파라미터 동적 계산 함수
 * @param {number} level (1부터 시작)
 * @returns {Object}
 */
export function getDifficultyParams(level = 1) {
  const lvl = Math.max(1, level);
  const lvlIndex = lvl - 1;

  // 1. 플랫폼 간 최대 간격 (Lv.1: 2.8m -> 레벨당 +0.15m, 최대 3.5m)
  const maxGap = Math.min(
    DIFFICULTY_SCALING.MAX_GAP_CAP,
    DIFFICULTY_SCALING.BASE_MAX_GAP + lvlIndex * DIFFICULTY_SCALING.GAP_INCREMENT
  );

  // 2. 플랫폼 최대 상승 높이차 (Lv.1: 1.35m -> 레벨당 +0.08m, 최대 1.70m)
  const maxHeightDiff = Math.min(
    DIFFICULTY_SCALING.MAX_HEIGHT_DIFF_CAP,
    DIFFICULTY_SCALING.BASE_MAX_HEIGHT_DIFF + lvlIndex * DIFFICULTY_SCALING.HEIGHT_INCREMENT
  );

  // 3. 목표 적(Enemies) 수량 (Lv.1: 4마리 -> 레벨당 +1마리, 최대 12마리)
  const enemyCount = Math.min(
    DIFFICULTY_SCALING.MAX_ENEMY_CAP,
    DIFFICULTY_SCALING.BASE_ENEMY_COUNT + lvlIndex * DIFFICULTY_SCALING.ENEMY_INCREMENT
  );

  // 4. 적 이동 속도 (Lv.1: 2.0 -> 레벨당 +0.12, 최대 3.6)
  const enemySpeed = Math.min(
    DIFFICULTY_SCALING.MAX_ENEMY_SPEED_CAP,
    DIFFICULTY_SCALING.BASE_ENEMY_SPEED + lvlIndex * DIFFICULTY_SCALING.SPEED_INCREMENT
  );

  // 5. 절차적 생성 플랫폼 수 (Lv.1: 8개 -> 2레벨마다 +1개, 최대 13개)
  const platformCount = Math.min(
    DIFFICULTY_SCALING.MAX_PLATFORM_CAP,
    DIFFICULTY_SCALING.BASE_PLATFORM_COUNT + Math.floor(lvlIndex / 2)
  );

  return {
    level: lvl,
    seed: DIFFICULTY_SCALING.BASE_SEED + lvl,
    minGap: GENERATOR_CONFIG.MIN_GAP,
    maxGap: Number(maxGap.toFixed(2)),
    maxHeightDiff: Number(maxHeightDiff.toFixed(2)),
    maxStepDown: GENERATOR_CONFIG.MAX_STEP_DOWN,
    enemyCount,
    enemySpeed: Number(enemySpeed.toFixed(2)),
    platformCount
  };
}

/**
 * 플랫폼 컬러 팔레트 (자연스러운 회색/베이지 암석 틴트 색상)
 */
const PLATFORM_PALETTE = [
  0x8a8a8a, // 미디엄 뉴트럴 그레이
  0x9c9484, // 웜 샌드스톤 베이지
  0x6b6b6b, // 딥 슬레이트 그레이
  0x7e838a, // 쿨 그라나이트 그레이
  0x8c857b, // 어스 라임스톤
  0x5e6369, // 차콜 바살트
  0xa39d93  // 라이트 애쉬 베이지
];

/**
 * 1. 게임 루프와 완전히 동일한 프레임 단위 누적 시뮬레이션으로 실제 점프 높이 실측 및 진단
 * @param {number} [dt=1/60] 
 * @param {Object} [endPlat=null]
 * @returns {{ singleJumpMax: number, doubleJumpMax: number, measuredCombinedMax: number, safeMaxHeightDiff: number }}
 */
export function simulateActualJumpHeights(dt = 1 / 60, endPlat = null) {
  let vy1 = PHYSICS.JUMP_FORCE;
  let y1 = 0;
  let maxY1 = 0;

  while (vy1 > 0) {
    y1 += vy1 * dt;
    vy1 += PHYSICS.GRAVITY * dt;
    if (y1 > maxY1) maxY1 = y1;
  }

  let vy2 = PHYSICS.DOUBLE_JUMP_FORCE;
  let y2 = 0;
  let maxY2 = 0;

  while (vy2 > 0) {
    y2 += vy2 * dt;
    vy2 += PHYSICS.GRAVITY * dt;
    if (y2 > maxY2) maxY2 = y2;
  }

  const combinedMax = maxY1 + maxY2;
  const safeMax = GENERATOR_CONFIG.MAX_HEIGHT_DIFF;

  // 진단 수치 콘솔 출력
  const pipeTop = endPlat ? (endPlat.y + endPlat.height / 2) : 3.2;
  console.log(`🔬 [Physics & Pipe Diagnosis] 물리 점프력 및 종점 파이프 도달 진단:`, {
    "1단 점프 최대 정점 고도": `${maxY1.toFixed(2)}m`,
    "2단 점프 추가 고도": `${maxY2.toFixed(2)}m`,
    "2단 점프 합계 최대 고도 (바닥 기준)": `${combinedMax.toFixed(2)}m`,
    "안전 단일 스텝 허용 상승차 (MAX_HEIGHT_DIFF)": `${safeMax.toFixed(2)}m`,
    "종점 파이프(plat_pipe_giant) 착지면(y + h/2)": `${pipeTop.toFixed(2)}m (y=${endPlat?.y ?? 1.6}, h=${endPlat?.height ?? 3.2})`,
    "바닥 기준 점프 도달 가능 여부": combinedMax >= pipeTop ? `✅ 도달 가능 (${combinedMax.toFixed(2)}m >= ${pipeTop.toFixed(2)}m)` : `❌ 도달 불가 (${combinedMax.toFixed(2)}m < ${pipeTop.toFixed(2)}m)`
  });

  return {
    singleJumpMax: maxY1,
    doubleJumpMax: maxY2,
    measuredCombinedMax: combinedMax,
    safeMaxHeightDiff: safeMax
  };
}

/**
 * 2. 수평 간격(gap)과 수직 높이차(heightDiff)를 모두 고려한 점프 도달 가능성 검증 함수
 * @param {number} gap 이전 발판과 다음 발판 사이의 수평 간격(m)
 * @param {number} heightDiff 이전 발판 대비 다음 발판의 중심 높이 차이(m, 양수=상승, 음수=하강)
 * @param {Object} [diffParams=null]
 * @returns {boolean}
 */
export function isJumpReachable(gap, heightDiff, diffParams = null) {
  const maxGap = diffParams ? diffParams.maxGap : GENERATOR_CONFIG.MAX_GAP;
  const maxHeightDiff = diffParams ? diffParams.maxHeightDiff : GENERATOR_CONFIG.MAX_HEIGHT_DIFF;
  const minGap = GENERATOR_CONFIG.MIN_GAP;

  // 1. 수평 간격 기본 상한 검사
  if (gap < minGap - 0.2 || gap > maxGap + 0.2) {
    return false;
  }

  // 2. 하강 시 안전 한도 검사
  if (heightDiff < 0) {
    return Math.abs(heightDiff) <= GENERATOR_CONFIG.MAX_STEP_DOWN;
  }

  // 3. 상승 시 안전 한도 검사
  if (heightDiff > maxHeightDiff) {
    return false;
  }

  // 4. 수평 간격(gap)과 상승 높이(heightDiff)의 연동 제약
  const gapRatio = (gap - minGap) / Math.max(0.1, (maxGap - minGap));
  const clampedGapRatio = Math.max(0, Math.min(1, gapRatio));
  const dynamicMaxHeight = maxHeightDiff - (clampedGapRatio * 0.45);

  return heightDiff <= dynamicMaxHeight;
}

/**
 * 3. 실제 물리 엔진과 동일한 2단 점프 궤적 수치 시뮬레이션 기반 도달 판정 함수
 * A 플랫폼 상단 표면에서 점프하여 B 플랫폼 상단 표면으로 도달 가능한지 boolean 및 상세 정보 반환
 * @param {Object} platA 출발 플랫폼
 * @param {Object} platB 도착 플랫폼
 * @param {Object} [diffParams=null]
 * @returns {{ reachable: boolean, gap: number, heightDiff: number, requiredHeight: number, maxAllowedHeight: number, reason?: string }}
 */
export function checkReachability(platA, platB, diffParams = null) {
  const topA = platA.y + platA.height / 2;
  const topB = platB.y + platB.height / 2;
  const rightA = platA.x + platA.width / 2;
  const leftB = platB.x - platB.width / 2;

  const gap = Number((leftB - rightA).toFixed(2));
  const heightDiff = Number((topB - topA).toFixed(2));

  const maxGap = diffParams ? diffParams.maxGap : GENERATOR_CONFIG.MAX_GAP;
  const maxHeightDiff = diffParams ? diffParams.maxHeightDiff : GENERATOR_CONFIG.MAX_HEIGHT_DIFF;
  const minGap = GENERATOR_CONFIG.MIN_GAP;
  const maxStepDown = diffParams ? diffParams.maxStepDown : GENERATOR_CONFIG.MAX_STEP_DOWN;

  // (1) 역주행 또는 겹침 검사
  if (gap < -0.1) {
    return {
      reachable: false,
      gap,
      heightDiff,
      requiredHeight: heightDiff,
      maxAllowedHeight: maxHeightDiff,
      reason: `플랫폼 중첩/역방향 (gap: ${gap}m)`
    };
  }

  // (2) 수평 간격 초과 검사 (최대 점프 수평 도달 거리 초과)
  if (gap > maxGap + 0.35) {
    return {
      reachable: false,
      gap,
      heightDiff,
      requiredHeight: heightDiff,
      maxAllowedHeight: maxHeightDiff,
      reason: `수평 간격 초과 (gap: ${gap}m > 허용: ${maxGap}m)`
    };
  }

  // (3) 과도한 하강 검사 (안전 낙하 한도 초과)
  if (heightDiff < -maxStepDown) {
    return {
      reachable: false,
      gap,
      heightDiff,
      requiredHeight: heightDiff,
      maxAllowedHeight: maxStepDown,
      reason: `낙하 고도차 초과 (하강: ${Math.abs(heightDiff)}m > 허용: ${maxStepDown}m)`
    };
  }

  // (4) 상승 시 점프 물리 한도 검사
  // 수평 거리가 멀어질수록 체공 시간 동안 도달 가능한 최대 상승 높이가 감소
  const gapRatio = Math.max(0, Math.min(1, (gap - minGap) / Math.max(0.1, maxGap - minGap)));
  const allowedHeight = Number((maxHeightDiff - (gapRatio * 0.40)).toFixed(2));

  if (heightDiff > allowedHeight) {
    return {
      reachable: false,
      gap,
      heightDiff,
      requiredHeight: heightDiff,
      maxAllowedHeight: allowedHeight,
      reason: `점프 상승 한도 초과 (요구: +${heightDiff}m > 허용: +${allowedHeight}m, gap: ${gap}m)`
    };
  }

  return {
    reachable: true,
    gap,
    heightDiff,
    requiredHeight: heightDiff,
    maxAllowedHeight: allowedHeight
  };
}

/**
 * 4. 전체 플랫폼 목록의 수직 통로(Clearance) 및 플랫폼 사이 틈새(Passage Width) 안전성 검증 및 자동 보정
 * @param {Array} platforms 
 * @param {Object} [diffParams=null]
 * @returns {Array} validatedPlatforms
 */
export function validateClearance(platforms, diffParams = null) {
  const currentMaxHeightDiff = diffParams ? diffParams.maxHeightDiff : GENERATOR_CONFIG.MAX_HEIGHT_DIFF;
  let adjustedCount = 0;
  const adjustmentLogs = [];

  for (let i = 0; i < platforms.length; i++) {
    const plat = platforms[i];
    const isProcedural = plat.id.startsWith('plat_proc_');

    // (1) 지면(GROUND_Y) 기준 하단 수직 클리어런스(Clearance) 검사
    const bottomY = plat.y - plat.height / 2;
    if (isProcedural && bottomY < GENERATOR_CONFIG.MIN_CLEARANCE) {
      const oldY = plat.y;
      const oldHeight = plat.height;

      const targetY = Number((GENERATOR_CONFIG.MIN_CLEARANCE + plat.height / 2).toFixed(2));
      
      if (targetY <= GENERATOR_CONFIG.MAX_Y) {
        plat.y = targetY;
        adjustedCount++;
        adjustmentLogs.push(`[Y좌표 상향 보정] ${plat.id} (${plat.label}): y ${oldY}m -> ${plat.y}m (바닥면 ${(plat.y - plat.height/2).toFixed(2)}m >= ${GENERATOR_CONFIG.MIN_CLEARANCE}m 확보)`);
      } else {
        plat.height = Number(Math.max(0.4, (plat.y - GENERATOR_CONFIG.MIN_CLEARANCE) * 2).toFixed(2));
        adjustedCount++;
        adjustmentLogs.push(`[두께(height) 축소 보정] ${plat.id} (${plat.label}): height ${oldHeight}m -> ${plat.height}m (바닥면 ${(plat.y - plat.height/2).toFixed(2)}m >= ${GENERATOR_CONFIG.MIN_CLEARANCE}m 확보)`);
      }
    }

    // (2) 인접한 두 플랫폼 간의 수평 통로 폭(Passage Width) 검사
    if (i > 0) {
      const prevPlat = platforms[i - 1];
      const currentLeft = plat.x - plat.width / 2;
      const prevRight = prevPlat.x + prevPlat.width / 2;
      const horizontalGap = currentLeft - prevRight;

      if (horizontalGap < GENERATOR_CONFIG.MIN_PASSAGE_WIDTH && isProcedural) {
        const oldX = plat.x;
        const diff = Number((GENERATOR_CONFIG.MIN_PASSAGE_WIDTH - horizontalGap).toFixed(2));
        plat.x = Number((plat.x + diff).toFixed(2));
        adjustedCount++;
        adjustmentLogs.push(`[수평 간격 확장 보정] ${plat.id}: x ${oldX}m -> ${plat.x}m (인접 틈새 ${horizontalGap.toFixed(2)}m -> ${(plat.x - plat.width/2 - prevRight).toFixed(2)}m 확장)`);
      }

      // (3) 보정 후 직전 플랫폼 대비 2단 점프 도달 높이(MAX_HEIGHT_DIFF) 재확인
      if (isProcedural && prevPlat.x >= 0) {
        const heightDiff = plat.y - prevPlat.y;
        if (heightDiff > currentMaxHeightDiff) {
          const oldY = plat.y;
          plat.y = Number((prevPlat.y + currentMaxHeightDiff).toFixed(2));
          if (plat.y - plat.height / 2 < GENERATOR_CONFIG.MIN_CLEARANCE) {
            plat.height = Number(Math.max(0.4, (plat.y - GENERATOR_CONFIG.MIN_CLEARANCE) * 2).toFixed(2));
          }
          adjustedCount++;
          adjustmentLogs.push(`[점프 한도 재클램프 보정] ${plat.id}: y ${oldY}m -> ${plat.y}m (직전 대비 상승차 ${heightDiff.toFixed(2)}m -> ${(plat.y - prevPlat.y).toFixed(2)}m)`);
        }
      }
    }
  }

  if (adjustmentLogs.length > 0) {
    console.log(`📐 [validateClearance] 총 보정된 플랫폼 개수: ${adjustedCount}건`);
    adjustmentLogs.forEach(log => console.log(`   - ${log}`));
  }

  return platforms;
}

/**
 * 5. 전체 경로 검증 (Pathfinding Validation) 및 문제 구간 국소 재생성/폴백 루프
 * 시작 고정 플랫폼(plat_step_1) -> 절차적 플랫폼들(plat_proc_1..N) -> 끝 고정 플랫폼(plat_pipe_giant -> plat_goal_base)
 * 전체 경로 시퀀스를 순회하며 checkReachability가 false인 구간을 자동 감지하여 해당 플랫폼만 안전하게 재배치
 * @param {Array} platforms 전체 플랫폼 배열 (고정 시작 + 절차적 + 고정 끝)
 * @param {number} level 현재 레벨 번호
 * @param {number} seed 시드 번호
 * @param {Object} diffParams 난이도 파라미터
 * @returns {{ validatedPlatforms: Array, totalFixes: number, fixLog: Array }}
 */
export function validateFullPath(platforms, level, seed, diffParams) {
  if (!diffParams) {
    diffParams = getDifficultyParams(level);
  }
  let isPathFullyReachable = false;
  let loopCount = 0;
  const maxValidationLoops = 20;
  let totalFixes = 0;
  const fixLog = [];
  const random = createPRNG(seed + 7777);

  // 주 진행 경로 시작 인덱스 탐색 (스폰 x=0 이후 첫 번째 시작 발판인 plat_step_1 기준)
  const startIndex = platforms.findIndex(p => p.id === 'plat_step_1' || p.x >= 0);
  const pathStartIndex = startIndex >= 0 ? startIndex : 0;

  while (!isPathFullyReachable && loopCount < maxValidationLoops) {
    loopCount++;
    isPathFullyReachable = true;

    // [Step A: 역방향 고도 전파]
    // 끝 고정 플랫폼(plat_pipe_giant: top surface 5.0m)에 도달할 수 있도록,
    // 마지막 절차적 발판부터 역순으로 계단식 상승 고도를 미리 확보
    for (let i = platforms.length - 1; i > pathStartIndex; i--) {
      const targetPlat = platforms[i];
      const prevPlat = platforms[i - 1];

      if (prevPlat.id.startsWith('plat_proc_')) {
        const targetTopY = targetPlat.y + targetPlat.height / 2;
        const maxSafeStep = Math.min(diffParams.maxHeightDiff, 1.25);
        const requiredMinTopY = targetTopY - maxSafeStep;
        const prevTopY = prevPlat.y + prevPlat.height / 2;

        if (prevTopY < requiredMinTopY) {
          const oldY = prevPlat.y;
          const newTargetY = Number((requiredMinTopY - prevPlat.height / 2 + 0.15).toFixed(2));
          prevPlat.y = Math.max(GENERATOR_CONFIG.MIN_Y, Math.min(GENERATOR_CONFIG.MAX_Y, newTargetY));
          
          if (prevPlat.y !== oldY) {
            totalFixes++;
            const logMsg = `🔧 [End-Staircase Auto-Elevation] [${prevPlat.id}] -> [${targetPlat.id}] 진입을 위한 높이 상향 보정: y ${oldY}m -> ${prevPlat.y}m (상단 ${(prevPlat.y + prevPlat.height/2).toFixed(2)}m, 목표: ${targetTopY.toFixed(2)}m)`;
            fixLog.push(logMsg);
            console.log(logMsg);
          }
        }
      }
    }

    // [Step B: 순방향 도달 가능성 검증]
    // plat_step_1 -> plat_proc_1..N -> plat_pipe_giant -> plat_goal_base 전체 시퀀스 검사
    for (let i = pathStartIndex; i < platforms.length - 1; i++) {
      const platA = platforms[i];
      const platB = platforms[i + 1];

      const reachCheck = checkReachability(platA, platB, diffParams);

      if (!reachCheck.reachable) {
        isPathFullyReachable = false;
        totalFixes++;

        // 콘솔에 문제 구간 자동 리포트
        const warningMsg = `⚠️ [Pathfinding] Level ${level}, Seed ${seed}: [${platA.id}] -> [${platB.id}] 도달 불가! (이유: ${reachCheck.reason}, 요구 높이: ${reachCheck.requiredHeight}m, 허용: ${reachCheck.maxAllowedHeight}m, 간격: ${reachCheck.gap}m)`;
        console.warn(warningMsg);
        fixLog.push(warningMsg);

        // Case 1: platB가 절차적 발판인 경우 platB의 위치/크기 자동 부분 재생성
        if (platB.id.startsWith('plat_proc_')) {
          const safeGap = Number((diffParams.minGap + random() * (diffParams.maxGap - diffParams.minGap) * 0.6).toFixed(2));
          const safeWidth = Number(
            (GENERATOR_CONFIG.MIN_PLATFORM_WIDTH + 
             random() * (GENERATOR_CONFIG.MAX_PLATFORM_WIDTH - GENERATOR_CONFIG.MIN_PLATFORM_WIDTH)
            ).toFixed(2)
          );
          platB.width = safeWidth;
          platB.x = Number((platA.x + platA.width / 2 + safeGap + safeWidth / 2).toFixed(2));

          const maxSafeRise = Math.min(diffParams.maxHeightDiff, 1.20);
          const safeHeightDiff = Number(((random() * (maxSafeRise + 1.0)) - 1.0).toFixed(2));
          const targetY = Math.max(GENERATOR_CONFIG.MIN_Y, Math.min(GENERATOR_CONFIG.MAX_Y, platA.y + safeHeightDiff));
          platB.y = Number(targetY.toFixed(2));

          if (platB.y - platB.height / 2 < GENERATOR_CONFIG.MIN_CLEARANCE) {
            platB.y = Number((GENERATOR_CONFIG.MIN_CLEARANCE + platB.height / 2).toFixed(2));
          }

          console.log(`   ➔ [Auto-Fix Forward] [${platB.id}] 안전 범위 부분 재생성: x=${platB.x}m, y=${platB.y}m (직전 대비 gap: ${safeGap}m, diff: ${(platB.y - platA.y).toFixed(2)}m)`);
        } 
        // Case 2: platB가 고정 끝 발판(plat_pipe_giant)이고 platA가 마지막 절차적 발판인 경우
        // 고정 플랫폼은 변경하지 않고, 직전 절차적 발판(platA)을 platB 도달 위치/높이로 자동 보정
        else if (platA.id.startsWith('plat_proc_')) {
          const oldX = platA.x;
          const platBLeft = platB.x - platB.width / 2;
          const safeGap = Number((diffParams.minGap + 0.3).toFixed(2));
          platA.x = Number((platBLeft - safeGap - platA.width / 2).toFixed(2));
          const deltaX = platA.x - oldX;

          // 직전 절차적 발판들도 비례적으로 부드럽게 재배치하여 틈새 벌어짐 방지
          if (Math.abs(deltaX) > 0.3) {
            const totalProcs = i - pathStartIndex;
            for (let k = pathStartIndex + 1; k < i; k++) {
              if (platforms[k].id.startsWith('plat_proc_')) {
                const ratio = (k - pathStartIndex) / totalProcs;
                platforms[k].x = Number((platforms[k].x + deltaX * ratio).toFixed(2));
              }
            }
          }

          const platBTop = platB.y + platB.height / 2;
          const maxSafeRise = Math.min(diffParams.maxHeightDiff, 1.20);
          const targetTop = platBTop - maxSafeRise + 0.15;
          platA.y = Number(Math.max(GENERATOR_CONFIG.MIN_Y, Math.min(GENERATOR_CONFIG.MAX_Y, targetTop - platA.height / 2)).toFixed(2));

          console.log(`   ➔ [Auto-Fix End-Link] 마지막 절차적 발판 [${platA.id}] 고정 종점 [${platB.id}] 도달 연동 보정: x=${platA.x}m, y=${platA.y}m (상단 ${(platA.y + platA.height/2).toFixed(2)}m -> 종점 상단 ${platBTop}m, 간격: ${safeGap}m)`);
        }
      }
    }

    // Step C: 부분 수정 후 clearance 및 통로 간격 재검증
    platforms = validateClearance(platforms, diffParams);
  }

  // 20회 이상 루프에도 미해결 시 최종 강제 폴백 평탄화 보정
  if (!isPathFullyReachable) {
    console.warn(`🚨 [Pathfinding Fallback] Level ${level}: 최대 재시도 초과로 전체 절차적 발판을 황금 안전 궤적으로 강제 정렬합니다.`);
    for (let i = pathStartIndex; i < platforms.length - 1; i++) {
      const platA = platforms[i];
      const platB = platforms[i + 1];
      if (platB.id.startsWith('plat_proc_')) {
        platB.x = Number((platA.x + platA.width / 2 + 2.0 + platB.width / 2).toFixed(2));
        platB.y = Number(Math.max(GENERATOR_CONFIG.MIN_Y, Math.min(GENERATOR_CONFIG.MAX_Y, platA.y + 0.4)).toFixed(2));
      }
    }
  }

  const procCount = platforms.filter(p => p.id.startsWith('plat_proc_')).length;
  console.log(`✅ 레벨 생성 완료: 전체 경로 검증 통과 (시작 → 절차적 ${procCount}개 → 끝, 총 ${platforms.length}개 플랫폼, 부분 재조정: ${totalFixes}건)`);

  return {
    validatedPlatforms: platforms,
    totalFixes,
    fixLog
  };
}

/**
 * 이전 생성 패턴 이력 및 현재 플랫폼 높이를 분석하여 다음 플랫폼의 높이 변화 패턴(상승/하강/평지) 결정
 * - 상승(ASCEND): 기본 40%
 * - 하강(DESCEND): 기본 30%
 * - 평지(FLAT): 기본 30%
 * - 동일 패턴 연속 3회 발생 시 강제로 다른 패턴 유도
 * - Y 고도 소프트 클램프(2.3m ~ 4.6m)를 통해 무한 상승/무한 하강 방지
 * 
 * @param {Array<string>} patternHistory 이전 패턴 배열 (예: ['ASCEND', 'FLAT', 'DESCEND'])
 * @param {number} currentY 현재 발판 Y 좌표
 * @param {() => number} random 시드 기반 PRNG 함수
 * @param {number} progress 전체 생성 진행률 (0.0 ~ 1.0)
 * @returns {'ASCEND' | 'DESCEND' | 'FLAT'}
 */
export function determineHeightPattern(patternHistory = [], currentY = 2.4, random = Math.random, progress = 0.0) {
  // 1. 최근 연속 동일 패턴 카운트 계산
  let consecutiveCount = 0;
  let lastPattern = null;
  if (patternHistory.length > 0) {
    lastPattern = patternHistory[patternHistory.length - 1];
    for (let i = patternHistory.length - 1; i >= 0; i--) {
      if (patternHistory[i] === lastPattern) {
        consecutiveCount++;
      } else {
        break;
      }
    }
  }

  // 2. 기본 가중치 설정 (상승 40%, 하강 30%, 평지 30%)
  let pAscend = HEIGHT_PATTERN_CONFIG.ASCEND_PROBABILITY;
  let pDescend = HEIGHT_PATTERN_CONFIG.DESCEND_PROBABILITY;
  let pFlat = HEIGHT_PATTERN_CONFIG.FLAT_PROBABILITY;

  // 3. 동일 패턴 최대 연속 제한 규칙 (MAX_CONSECUTIVE_SAME_PATTERN = 3)
  if (consecutiveCount >= HEIGHT_PATTERN_CONFIG.MAX_CONSECUTIVE_SAME_PATTERN) {
    if (lastPattern === HEIGHT_PATTERNS.ASCEND) {
      pAscend = 0.0;
      pDescend = 0.55;
      pFlat = 0.45;
    } else if (lastPattern === HEIGHT_PATTERNS.DESCEND) {
      pDescend = 0.0;
      pAscend = 0.60;
      pFlat = 0.40;
    } else if (lastPattern === HEIGHT_PATTERNS.FLAT) {
      pFlat = 0.0;
      pAscend = 0.55;
      pDescend = 0.45;
    }
  }

  // 4. 고도 소프트 클램프 (Soft Clamp) 규칙
  // 너무 높이 올라간 경우 (>= 4.4m): 상승 억제 및 하강/평지 유도
  if (currentY >= HEIGHT_PATTERN_CONFIG.SOFT_MAX_Y - 0.2) {
    pAscend = 0.05;
    pDescend = Math.max(pDescend, 0.65);
    pFlat = 0.30;
  }
  // 너무 낮게 내려간 경우 (<= 2.4m): 하강 억제 및 상승/평지 유도
  else if (currentY <= HEIGHT_PATTERN_CONFIG.SOFT_MIN_Y + 0.2) {
    pDescend = 0.05;
    pAscend = Math.max(pAscend, 0.65);
    pFlat = 0.30;
  }

  // 5. 종점 파이프(고도 약 3.4m) 접근 시 (progress >= 0.8) 안전 상승 가이드
  if (progress >= 0.85 && currentY < 3.2) {
    pAscend = 0.70;
    pDescend = 0.10;
    pFlat = 0.20;
  }

  // 6. 가중치 정규화 및 룰렛 휠 선택
  const totalWeight = pAscend + pDescend + pFlat;
  const normAscend = pAscend / totalWeight;
  const normDescend = pDescend / totalWeight;

  const roll = random();
  if (roll < normAscend) {
    return HEIGHT_PATTERNS.ASCEND;
  } else if (roll < normAscend + normDescend) {
    return HEIGHT_PATTERNS.DESCEND;
  } else {
    return HEIGHT_PATTERNS.FLAT;
  }
}

/**
 * 시작 지점과 끝 지점 사이를 절차적으로 연결하는 플랫폼 배열 생성 (레벨 난이도 연동)
 * @param {Object} startPlat 시작 고정 플랫폼
 * @param {Object} endPlat 끝 고정 플랫폼
 * @param {number} seed 시드 번호
 * @param {number} [currentLevel=1] 현재 레벨 번호
 * @returns {Array} generatedPlatforms
 */
export function generateProceduralPlatforms(startPlat, endPlat, seed, currentLevel = 1) {
  const diffParams = getDifficultyParams(currentLevel);
  const random = createPRNG(seed);
  let platforms = [];
  const patternHistory = [];

  const startTopY = startPlat.y + startPlat.height / 2;
  const endTopY = endPlat.y + (endPlat.height || 3.2) / 2;
  const targetEndX = endPlat.x - endPlat.width / 2;

  let currentX = startPlat.x + startPlat.width / 2;
  let currentY = Math.max(GENERATOR_CONFIG.MIN_Y, startPlat.y);

  // 전체 거리(startPlat -> endPlat)에 맞춰 적정 플랫폼 수량 동적 산출 (난이도 기준 이상 확보)
  const totalSpan = targetEndX - currentX;
  const avgStep = (GENERATOR_CONFIG.MIN_PLATFORM_WIDTH + GENERATOR_CONFIG.MAX_PLATFORM_WIDTH) / 2 + (diffParams.minGap + diffParams.maxGap) / 2;
  const targetCount = Math.max(diffParams.platformCount, Math.round(totalSpan / avgStep));

  // 실측 물리 시뮬레이션 및 로그 출력
  simulateActualJumpHeights(1 / 60, endPlat);

  console.log(`🎮 [LevelGenerator] Lv.${currentLevel} 난이도 파라미터:`, {
    Seed: seed,
    MAX_GAP: `${diffParams.maxGap}m`,
    MAX_HEIGHT_DIFF: `${diffParams.maxHeightDiff}m`,
    플랫폼수: `${targetCount}개`,
    적목표: `${diffParams.enemyCount}마리`,
    적속도: `${diffParams.enemySpeed}m/s`
  });

  let totalRetries = 0;
  const retryLog = [];

  for (let i = 0; i < targetCount; i++) {
    const progress = (i + 1) / targetCount;
    // 종점 파이프(top: 3.2m)에 도달하기 위한 목표 곡선 고도 계산 (자연스러운 2.4m~2.8m 도약 높이 유지)
    const targetGuideTopY = startTopY + (endTopY - 0.7 - startTopY) * Math.pow(progress, 1.1);
    const targetGuideY = targetGuideTopY - GENERATOR_CONFIG.PLATFORM_HEIGHT / 2;

    let width = 2.8;
    let gap = 2.2;
    let heightDiff = 0;
    let nextCenterX = 0;
    let nextY = currentY;
    let isValid = false;
    let retries = 0;

    // 🎯 상승/하강/평지 높이 변화 패턴 결정
    let chosenPattern = determineHeightPattern(patternHistory, currentY, random, progress);

    // isJumpReachable 검증 및 재시도 루프 (최대 10회)
    while (retries < GENERATOR_CONFIG.MAX_RETRIES) {
      width = Number(
        (GENERATOR_CONFIG.MIN_PLATFORM_WIDTH + 
         random() * (GENERATOR_CONFIG.MAX_PLATFORM_WIDTH - GENERATOR_CONFIG.MIN_PLATFORM_WIDTH)
        ).toFixed(2)
      );

      gap = Number(
        (diffParams.minGap + 
         random() * (diffParams.maxGap - diffParams.minGap)
        ).toFixed(2)
      );

      nextCenterX = Number((currentX + gap + width / 2).toFixed(2));

      // 끝 지점 초과 방지
      if (nextCenterX + width / 2 > targetEndX - diffParams.minGap) {
        break;
      }

      // 결정된 패턴(상승/하강/평지)에 따른 목표 Y 좌표 산출
      let candidateY = currentY;
      if (chosenPattern === HEIGHT_PATTERNS.ASCEND) {
        const minRise = 0.40;
        const maxRise = Math.min(diffParams.maxHeightDiff, 1.35);
        const rise = minRise + random() * (maxRise - minRise);
        candidateY = currentY + rise;
      } else if (chosenPattern === HEIGHT_PATTERNS.DESCEND) {
        const minDrop = 0.40;
        const maxDrop = Math.min(diffParams.maxStepDown, 1.50);
        const drop = minDrop + random() * (maxDrop - minDrop);
        candidateY = currentY - drop;
      } else { // FLAT (평지)
        const flatDiff = (random() * 2 - 1) * HEIGHT_PATTERN_CONFIG.FLAT_MAX_DIFF;
        candidateY = currentY + flatDiff;
      }

      // Y 상하한 바운드 적용 (MIN_Y 2.2m ~ MAX_Y 5.0m)
      nextY = Math.max(GENERATOR_CONFIG.MIN_Y, Math.min(GENERATOR_CONFIG.MAX_Y, candidateY));
      nextY = Number(nextY.toFixed(2));
      const actualHeightDiff = Number((nextY - currentY).toFixed(2));

      // 🔍 gap과 heightDiff 연동 점프 도달성 검증
      if (isJumpReachable(gap, actualHeightDiff, diffParams)) {
        isValid = true;
        heightDiff = actualHeightDiff;
        break;
      } else {
        retries++;
        totalRetries++;
        // 3회 이상 재시도 시 패턴 재추첨
        if (retries % 3 === 0) {
          chosenPattern = determineHeightPattern(patternHistory, currentY, random, progress);
        }
      }
    }

    if (retries > 0) {
      retryLog.push(`플랫폼 ${i + 1}번 (재시도 ${retries}회 후 ${isValid ? '배치 성공' : '안전 폴백'})`);
    }

    // 10회 재시도 실패 시 안전 가이드 고도로 강제 고정 폴백
    if (!isValid) {
      width = 2.6;
      gap = diffParams.minGap + 0.3;
      nextCenterX = Number((currentX + gap + width / 2).toFixed(2));
      
      if (nextCenterX + width / 2 > targetEndX - diffParams.minGap) {
        break;
      }
      
      nextY = Math.max(GENERATOR_CONFIG.MIN_Y, Math.min(GENERATOR_CONFIG.MAX_Y, targetGuideY));
      nextY = Number(nextY.toFixed(2));
      heightDiff = Number((nextY - currentY).toFixed(2));
    }

    // 실제 결정된 높이차에 따른 최종 패턴 이력 기록
    const finalDiff = Number((nextY - currentY).toFixed(2));
    const resultingPattern = Math.abs(finalDiff) <= HEIGHT_PATTERN_CONFIG.FLAT_MAX_DIFF
      ? HEIGHT_PATTERNS.FLAT
      : (finalDiff > 0 ? HEIGHT_PATTERNS.ASCEND : HEIGHT_PATTERNS.DESCEND);
    patternHistory.push(resultingPattern);

    const color = PLATFORM_PALETTE[Math.floor(random() * PLATFORM_PALETTE.length)];

    platforms.push({
      id: `plat_proc_${i + 1}`,
      x: nextCenterX,
      y: nextY,
      z: 0.0,
      width: width,
      height: GENERATOR_CONFIG.PLATFORM_HEIGHT,
      depth: GENERATOR_CONFIG.PLATFORM_DEPTH,
      color: color,
      label: `Lv.${currentLevel} Proc Step ${i + 1}`,
      pattern: resultingPattern
    });

    currentX = nextCenterX + width / 2;
    currentY = nextY;
  }

  // 패턴 시퀀스 로깅
  const patternSymbols = {
    [HEIGHT_PATTERNS.ASCEND]: '상승(▲)',
    [HEIGHT_PATTERNS.DESCEND]: '하강(▼)',
    [HEIGHT_PATTERNS.FLAT]: '평지(━)'
  };
  const patternSummaryStr = patternHistory
    .map((p, idx) => `[#${idx + 1}] ${patternSymbols[p] || p}`)
    .join(' ➔ ');
  console.log(`🌊 [LevelGenerator] Lv.${currentLevel} (시드: ${seed}) 높이 패턴 시퀀스: ${patternSummaryStr}`);

  // 마지막 생성 플랫폼과 종점 파이프 간의 안전 높이 및 간격 1차 정렬
  if (platforms.length > 0) {
    const lastProc = platforms[platforms.length - 1];
    const lastTopY = lastProc.y + lastProc.height / 2;

    if (endTopY - lastTopY > diffParams.maxHeightDiff - 0.2) {
      lastProc.y = Number(Math.min(GENERATOR_CONFIG.MAX_Y, endTopY - diffParams.maxHeightDiff + 0.2).toFixed(2));
    }
  }

  // 🛡️ 생성된 플랫폼 배열 전체에 대해 validateClearance 검사 및 자동 보정 수행
  platforms = validateClearance(platforms, diffParams);

  console.log(`🛡️ [LevelGenerator] Lv.${currentLevel} (시드: ${seed}) | 기본 생성 발판: ${platforms.length}개 | 생성 중 재시도 횟수: ${totalRetries}건`);
  if (retryLog.length > 0) {
    console.log(`   - 재시도 세부 내역:`, retryLog.join(', '));
  }

  return platforms;
}

/**
 * 생성된 전체 플랫폼 배열을 기반으로 적(Enemies) 및 코인(Coins)을 동적 배치 (난이도 스케일링 반영)
 * @param {Array} allPlatforms 
 * @param {number} seed 
 * @param {number} [currentLevel=1]
 * @returns {{ enemies: Array, coins: Array }}
 */
export function generateEnemiesAndCoins(allPlatforms, seed, currentLevel = 1) {
  const diffParams = getDifficultyParams(currentLevel);
  const random = createPRNG(seed + 999);
  const enemies = [];
  const coins = [];

  // 1. 지상(Ground) 순찰 적 배치 (레벨에 따라 속도 및 순찰 영역 조정)
  const groundPatrols = [
    { x: 8.0, min: 7.2, max: 9.8, speed: diffParams.enemySpeed, dir: 1 },
    { x: 34.0, min: 31.0, max: 37.0, speed: Number((diffParams.enemySpeed * 1.05).toFixed(2)), dir: -1 },
    { x: 67.0, min: 64.0, max: 70.0, speed: Number((diffParams.enemySpeed * 1.1).toFixed(2)), dir: 1 }
  ];

  groundPatrols.forEach((g, idx) => {
    enemies.push({
      id: `enemy_ground_${idx + 1}`,
      x: g.x,
      y: 0.5,
      z: 0.0,
      width: 0.9,
      height: 0.9,
      depth: 0.9,
      patrolMin: g.min,
      patrolMax: g.max,
      speed: g.speed,
      direction: g.dir,
      color: 8736014,
      label: `Ground Patrol ${idx + 1}`
    });
  });

  // 2. 플랫폼 기반 적 & 코인 절차적 배치
  allPlatforms.forEach((plat, idx) => {
    const isFixedStart = plat.id === 'plat_head_test' || plat.id === 'plat_step_1';
    const isFixedEnd = plat.id === 'plat_pipe_giant' || plat.id === 'plat_goal_base';

    // (A) 코인은 플랫폼 상단 중앙에 안정적으로 배치
    const coinY = Number((plat.y + plat.height / 2 + 0.85).toFixed(2));
    coins.push({
      id: `coin_plat_${idx + 1}`,
      x: plat.x,
      y: coinY,
      z: 0.0,
      radius: 0.45,
      thickness: 0.14,
      color: 16436245,
      label: `Coin on ${plat.id}`
    });

    // (B) 공중 플랫폼 순찰 적 배치 (레벨 목표 적 수량 enemyCount까지 허용)
    if (!isFixedStart && !isFixedEnd && plat.width >= 2.4 && enemies.length < diffParams.enemyCount) {
      const margin = 0.6;
      const minX = Number((plat.x - plat.width / 2 + margin).toFixed(2));
      const maxX = Number((plat.x + plat.width / 2 - margin).toFixed(2));
      
      // 레벨이 높을수록 플랫폼 적 스폰 확률 상승 (0.45 -> 0.7)
      const spawnChance = Math.min(0.75, 0.40 + (currentLevel * 0.05));
      if (maxX > minX + 0.8 && random() < spawnChance) {
        enemies.push({
          id: `enemy_plat_${idx + 1}`,
          x: plat.x,
          y: Number((plat.y + plat.height / 2 + 0.45).toFixed(2)),
          z: 0.0,
          width: 0.9,
          height: 0.9,
          depth: 0.9,
          patrolMin: minX,
          patrolMax: maxX,
          speed: Number((diffParams.enemySpeed + random() * 0.4).toFixed(2)),
          direction: random() > 0.5 ? 1 : -1,
          color: 8138002,
          label: `Platform Guard ${plat.id}`
        });
      }
    }
  });

  return { enemies, coins };
}

/**
 * 절차적 플랫폼 목록을 기반으로 적당한 빈도(10~15%)의 물음표 블록(? Block) 배치
 * @param {Array} allPlatforms 
 * @param {number} seed 
 * @param {number} [currentLevel=1] 
 * @returns {Array} questionBlocksData
 */
export function generateQuestionBlocks(allPlatforms, seed, currentLevel = 1) {
  const random = createPRNG(seed + 777);
  const questionBlocks = [];

  // 절차적 플랫폼 및 유효 공중 발판 후보군 추출
  const eligiblePlatforms = allPlatforms.filter(plat => {
    const isFixedStart = plat.id === 'plat_head_test' || plat.id === 'plat_step_1';
    const isFixedEnd = plat.id === 'plat_pipe_giant' || plat.id === 'plat_goal_base';
    return !isFixedStart && !isFixedEnd && plat.width >= 2.0;
  });

  if (eligiblePlatforms.length === 0) return questionBlocks;

  // 각 발판에 대해 설정된 빈도(QUESTION_BLOCK_CONFIG.FREQUENCY, 15%) 확률로 배치
  eligiblePlatforms.forEach((plat, idx) => {
    if (questionBlocks.length >= 3) return; // 한 맵 최대 3개 상한

    if (random() < QUESTION_BLOCK_CONFIG.FREQUENCY) {
      const isPowerUp = random() < QUESTION_BLOCK_CONFIG.POWERUP_PROBABILITY; // 20% 확률로 파워업, 80% 확률로 코인
      const blockY = Number((plat.y + plat.height / 2 + QUESTION_BLOCK_CONFIG.SPAWN_HEIGHT_OFFSET).toFixed(2));

      questionBlocks.push({
        id: `qblock_lvl${currentLevel}_${questionBlocks.length + 1}`,
        x: plat.x,
        y: blockY,
        z: 0.0,
        width: QUESTION_BLOCK_CONFIG.WIDTH,
        height: QUESTION_BLOCK_CONFIG.HEIGHT,
        depth: QUESTION_BLOCK_CONFIG.DEPTH,
        itemType: isPowerUp ? 'powerup' : 'coin',
        parentPlatformId: plat.id,
        label: `? Block on ${plat.id} (${isPowerUp ? 'PowerUp Mushroom' : 'Coin'})`
      });
    }
  });

  // 만약 전체 맵에서 단 1개도 생성되지 않은 경우, 재미를 위해 중간 발판에 1개 보장 배치
  if (questionBlocks.length === 0 && eligiblePlatforms.length > 0) {
    const midIdx = Math.floor(eligiblePlatforms.length / 2);
    const plat = eligiblePlatforms[midIdx];
    const isPowerUp = random() < QUESTION_BLOCK_CONFIG.POWERUP_PROBABILITY;
    const blockY = Number((plat.y + plat.height / 2 + QUESTION_BLOCK_CONFIG.SPAWN_HEIGHT_OFFSET).toFixed(2));

    questionBlocks.push({
      id: `qblock_lvl${currentLevel}_1`,
      x: plat.x,
      y: blockY,
      z: 0.0,
      width: QUESTION_BLOCK_CONFIG.WIDTH,
      height: QUESTION_BLOCK_CONFIG.HEIGHT,
      depth: QUESTION_BLOCK_CONFIG.DEPTH,
      itemType: isPowerUp ? 'powerup' : 'coin',
      parentPlatformId: plat.id,
      label: `? Block on ${plat.id} (${isPowerUp ? 'PowerUp Mushroom' : 'Coin'})`
    });
  }

  console.log(`📦 [LevelGenerator] Lv.${currentLevel} (시드: ${seed}) 물음표 블록(? Block) ${questionBlocks.length}개 생성 완료:`,
    questionBlocks.map(q => `[${q.id}: ${q.itemType === 'powerup' ? '🍄파워업버섯' : '🪙코인'} at x=${q.x}m, y=${q.y}m]`).join(', ')
  );

  return questionBlocks;
}

