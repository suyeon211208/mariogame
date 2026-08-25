/**
 * 7단계: 외부 JSON 레벨 데이터 비동기 로더 모듈
 */

// 기본 스테이지 폴백 데이터 (fetch 실패 시 즉시 사용)
const DEFAULT_STAGE_FALLBACK = {
  stageId: "stage_1_procedural",
  stageName: "World 1-1 (Procedural)",
  spawnPoint: { x: 0.0, y: 0.6, z: 0.0 },
  cameraBounds: { minX: -8.0, maxX: 82.0 },
  goalPoint: {
    id: "goal_flag",
    x: 84.0,
    y: 0.0,
    z: 0.0,
    poleHeight: 7.0,
    flagWidth: 1.6,
    flagHeight: 1.1,
    color: 2278750
  },
  fixedStartPlatforms: [
    { id: "plat_head_test", x: -5.0, y: 2.8, z: 0.0, width: 3.0, height: 0.8, depth: 3.0, color: 16104971, label: "Head-Bump Block" },
    { id: "plat_step_1", x: 5.0, y: 1.4, z: 0.0, width: 3.5, height: 0.8, depth: 3.0, color: 14251782, label: "Fixed Start Step" }
  ],
  fixedEndPlatforms: [
    { id: "plat_pipe_giant", x: 71.0, y: 1.6, z: 0.0, width: 3.6, height: 3.2, depth: 3.6, color: 1483690, label: "Giant Warp Pipe" },
    { id: "plat_goal_base", x: 78.0, y: 1.6, z: 0.0, width: 4.0, height: 0.8, depth: 3.0, color: 14251782, label: "Goal Approach Platform" }
  ]
};

/**
 * 지정된 경로의 레벨 JSON 데이터를 fetch로 로드 (실패 시 안전한 폴백 제공)
 * @param {string} path 
 * @returns {Promise<Object>}
 */
export async function loadLevel(path) {
  try {
    const response = await fetch(path);
    if (!response.ok) {
      console.warn(`⚠️ [LevelLoader] fetch 실패 (${response.status}): ${path}. 기본 내장 레벨 데이터를 사용합니다.`);
      return DEFAULT_STAGE_FALLBACK;
    }
    const levelData = await response.json();
    console.log(`🗺️ [LevelLoader] 레벨 로드 완료: ${levelData.stageName || path}`);
    return levelData;
  } catch (error) {
    console.warn('⚠️ [LevelLoader] 레벨 로드 중 오류 발생, 기본 내장 레벨로 폴백합니다:', error);
    return DEFAULT_STAGE_FALLBACK;
  }
}

