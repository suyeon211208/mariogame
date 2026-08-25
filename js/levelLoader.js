/**
 * 7단계: 외부 JSON 레벨 데이터 비동기 로더 모듈
 */

/**
 * 지정된 경로의 레벨 JSON 데이터를 fetch로 로드
 * @param {string} path 
 * @returns {Promise<Object>}
 */
export async function loadLevel(path) {
  try {
    const response = await fetch(path);
    if (!response.ok) {
      throw new Error(`레벨 파일 로드 실패 (HTTP ${response.status}): ${path}`);
    }
    const levelData = await response.json();
    console.log(`🗺️ [LevelLoader] 레벨 로드 완료: ${levelData.stageName || path}`);
    return levelData;
  } catch (error) {
    console.error('❌ [LevelLoader] 레벨 로드 중 오류 발생:', error);
    throw error;
  }
}
