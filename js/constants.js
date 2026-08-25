/**
 * 게임 전역 물리, 카메라 및 시스템 상수
 */
export const PHYSICS = {
  GRAVITY: -26.0,          // 중력 가속도 (units/sec^2)
  JUMP_FORCE: 11.5,        // 1단 점프 힘 (초기 수직 속도)
  DOUBLE_JUMP_FORCE: 11.0, // 2단 점프 힘 (초기 수직 속도)
  MAX_JUMPS: 2,            // 최대 허용 점프 횟수
  GROUND_Y: 0.0,           // 기본 바닥 표면 y 좌표
  TERMINAL_VELOCITY: -24.0,// 최대 낙하 속도
  RESPAWN_Y: -8.0          // 낙사 판정 y 좌표 임계값
};

export const SPAWN_POINT = {
  x: 0.0,
  y: 0.6, // GROUND_Y + HEIGHT/2
  z: 0.0
};

export const PLAYER_CONFIG = {
  WIDTH: 1.0,
  HEIGHT: 1.2,
  DEPTH: 0.9,
  ACCELERATION: 42.0,
  MAX_SPEED: 8.0,
  FRICTION: 28.0,
  AIR_CONTROL: 0.85        // 공중 제어 비율 (1.0 = 지상과 동일)
};

/**
 * 캐릭터 회전 및 방향 제어 상수
 * - 3D 모델(GLTF/GLB)의 기본 정면(Forward Axis)은 +Z (카메라 방향)
 * - 오른쪽(+X) 이동 시 Y축 회전: +90도 (+π/2 rad)
 * - 왼쪽(-X) 이동 시 Y축 회전: -90도 (-π/2 rad)
 */
export const ROTATION_CONFIG = {
  ROTATION_LERP_SPEED: 14.0, // 방향 전환 회전 부드러운 보간 속도
  FORWARD_AXIS: '+Z',        // 모델 기본 정면 축
  FACING_ANGLES: {
    RIGHT: Math.PI / 2,      // +90도 (+1.5708 rad) - 오른쪽 방향
    LEFT: -Math.PI / 2       // -90도 (-1.5708 rad) - 왼쪽 방향
  }
};

export const CAMERA_CONFIG = {
  CAMERA_LERP: 0.06,       // 카메라 추적 보간 계수 (부드러운 추적 속도)
  OFFSET: {
    x: 0.0,
    y: 3.8,                // 플레이어 기준 y 오프셋
    z: 14.0                // 사이드뷰 z 거리 오프셋
  },
  LOOK_AT_OFFSET_Y: 1.8,   // 카메라 주시 높이 오프셋
  MIN_X: -8.0,             // 카메라 이동 가능 최소 X 좌표 (맵 왼쪽 경계)
  MAX_X: 82.0,             // 카메라 이동 가능 최대 X 좌표 (확장된 맵 오른쪽 경계)
  VERTICAL_TRACKING: 0.3   // Y축 추적 강도 (점프 시 화면 흔들림 방지, 고지대 이동 시 완만하게 추적)
};

/**
 * 프레임 시뮬레이션 기반 물리 측정 결과:
 * - 1단 점프 실측 정점 고도: ~2.54m
 * - 1단 정점 2단 점프 실측 추가 고도: ~2.33m
 * - 2단 점프 실측 합계 최대 고도: ~4.87m
 *
 * 실전 수평 도약 및 35% 보수적 안전 마진 적용:
 * - MAX_HEIGHT_DIFF (단일 스텝 최대 상승차): 1.60m
 * - MAX_STEP_DOWN (단일 스텝 최대 하강차): 2.40m
 * - MIN_GAP: 1.4m, MAX_GAP: 3.2m
 */
export const GENERATOR_CONFIG = {
  DEFAULT_SEED: 12345,     // 기본 시드값 (URL ?seed=... 로 덮어쓰기 가능)
  MIN_PLATFORM_WIDTH: 2.2, // 플랫폼 최소 폭 (기존 3.0m -> 2.2m, 약 27% 축소)
  MAX_PLATFORM_WIDTH: 3.6, // 플랫폼 최대 폭 (기존 5.0m -> 3.6m, 약 28% 축소)
  PLATFORM_HEIGHT: 0.8,    // 플랫폼 두께
  PLATFORM_DEPTH: 2.4,     // 플랫폼 깊이 (기존 3.0m -> 2.4m, 20% 축소)
  
  // 물리 기반 안전 점프 제약
  MIN_GAP: 1.6,            // 발판 사이 최소 수평 간격
  MAX_GAP: 3.2,            // 발판 사이 최대 수평 간격
  MIN_Y: 2.2,              // 플랫폼 중심 Y 최소 높이 (바닥면 >= MIN_CLEARANCE 1.8m 보장)
  MAX_Y: 5.2,              // 플랫폼 중심 Y 최대 높이
  MAX_HEIGHT_DIFF: 1.60,   // 직전 발판 대비 최대 상승 높이 차이 (보수적 안전 마진)
  MAX_STEP_DOWN: 3.20,     // 직전 발판 대비 최대 하강 높이 차이 (거대 파이프 -> 깃발 발판 안전 낙하 포함)
  MAX_RETRIES: 10,         // 유효한 점프 궤적 탐색 최대 재시도 횟수
  
  // 수직 통로 및 틈새 안전 클리어런스
  MIN_CLEARANCE: 1.8,      // 캐릭터 신장(1.2m) 기준 1.5배 최소 수직 공간 (1.8m)
  MIN_PASSAGE_WIDTH: 1.6,  // 캐릭터 폭(1.0m) 기준 최소 통로 수평 폭 (1.6m)
  
  TARGET_COUNT: 9          // 중간 생성 발판 목표 개수
};

/**
 * 물음표 블록(? Block) 및 파워업 아이템 설정 상수
 */
export const QUESTION_BLOCK_CONFIG = {
  FREQUENCY: 0.15,            // 플랫폼당 물음표 블록 생성 확률 (15%)
  COIN_PROBABILITY: 0.80,     // 코인 등장 확률 (80%)
  POWERUP_PROBABILITY: 0.20,  // 파워업(슈퍼 버섯) 등장 확률 (20%)
  WIDTH: 0.9,                 // 물음표 블록 가로 폭
  HEIGHT: 0.9,                // 물음표 블록 세로 높이
  DEPTH: 0.9,                 // 물음표 블록 Z축 깊이
  BOB_SPEED: 2.8,             // 둥실둥실(bobbing) 애니메이션 속도
  BOB_AMPLITUDE: 0.06,        // 둥실둥실 상하 진폭 (±0.06m)
  BUMP_HEIGHT: 0.22,          // 머리로 쳤을 때 튀어오르는 높이
  SPAWN_HEIGHT_OFFSET: 2.25   // 플랫폼 상단면 기준 물음표 블록 중심 높이 오프셋
};

export const POWERUP_CONFIG = {
  GROW_SCALE: 1.3,            // 파워업 시 플레이어 크기 확대 배율 (1.3배)
  INVINCIBLE_DURATION: 2.0,   // 파워업 상태에서 피격 축소 시 무적 시간 (2.0초)
  MUSHROOM_RADIUS: 0.42,      // 버섯 아이템 반경
  POP_SPEED: 4.2,             // 블록에서 위로 튀어나오는 초기 속도
  GRAVITY: -14.0              // 파워업 아이템 낙하 가속도
};

/**
 * 절차적 플랫폼 높이 변화 패턴(상승/하강/평지) 설정
 */
export const HEIGHT_PATTERNS = {
  ASCEND: 'ASCEND',   // 상승 (이전 대비 +0.4m ~ +maxHeightDiff)
  DESCEND: 'DESCEND', // 하강 (이전 대비 -0.4m ~ -1.6m)
  FLAT: 'FLAT'        // 평지 (이전 대비 ±0.0m ~ ±0.25m)
};

export const HEIGHT_PATTERN_CONFIG = {
  ASCEND_PROBABILITY: 0.40,            // 상승 확률 40%
  DESCEND_PROBABILITY: 0.30,           // 하강 확률 30%
  FLAT_PROBABILITY: 0.30,              // 평지 확률 30%
  MAX_CONSECUTIVE_SAME_PATTERN: 3,     // 동일 패턴 최대 연속 허용 횟수 (3회 연속 시 강제 전환)
  FLAT_MAX_DIFF: 0.25,                 // 평지 판정 및 생성 시 최대 고도 편차 (±0.25m)
  SOFT_MIN_Y: 2.3,                     // 권장 소프트 하한 중심 Y (이하로 떨어지면 상승 유도)
  SOFT_MAX_Y: 4.6                      // 권장 소프트 상한 중심 Y (이상으로 올라가면 하강 유도)
};

/**
 * 난이도 점진적 스케일링 설정 (레벨 상승에 따라 절차적 파라미터 연동)
 */
export const DIFFICULTY_SCALING = {
  BASE_SEED: 12340,        // 레벨별 시드 공식: BASE_SEED + currentLevel (예: Lv.1 -> 12341, Lv.2 -> 12342)
  
  // 플랫폼 간 최대 간격(MAX_GAP) 스케일링
  BASE_MAX_GAP: 2.8,       // Lv.1 시작 간격
  GAP_INCREMENT: 0.15,     // 레벨당 증가 간격
  MAX_GAP_CAP: 3.5,        // 물리 안전 상한 (3.5m)
  
  // 플랫폼 최대 상승 높이(MAX_HEIGHT_DIFF) 스케일링
  BASE_MAX_HEIGHT_DIFF: 1.35, // Lv.1 시작 최대 높이차
  HEIGHT_INCREMENT: 0.08,     // 레벨당 증가 높이차
  MAX_HEIGHT_DIFF_CAP: 1.70,  // 점프 안전 상한 (1.70m, 2단 점프 실측 4.87m 대비 65% 안전마진)
  
  // 적(Enemies) 수량 스케일링
  BASE_ENEMY_COUNT: 4,     // Lv.1 시작 총 적 수
  ENEMY_INCREMENT: 1,      // 레벨당 추가 적 수
  MAX_ENEMY_CAP: 12,       // 최대 적 개수 상한
  
  // 적 이동 속도 스케일링
  BASE_ENEMY_SPEED: 2.0,   // Lv.1 적 기본 속도
  SPEED_INCREMENT: 0.12,   // 레벨당 증가 속도
  MAX_ENEMY_SPEED_CAP: 3.6,// 적 속도 상한
  
  // 절차적 생성 플랫폼 수량 스케일링
  BASE_PLATFORM_COUNT: 8,  // Lv.1 생성 발판 수
  PLATFORM_INCREMENT: 1,   // 2레벨마다 1개씩 추가
  MAX_PLATFORM_CAP: 13     // 생성 발판 최대 상한
};
