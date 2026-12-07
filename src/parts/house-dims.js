// 기와집 부품 치수 — 이 파일 한 곳에서만 정한다.
// 의상 세트 캐릭터(약 20×32)가 처마 밑에 서는 비율. 2:1 쿼터뷰.
export const HOUSE = {
  STEP: { dx: 24, dy: -12 }, // 정면 1칸 = 가로 24도트, 위로 12도트
  COLUMN_HEIGHT: 40,         // 기둥 높이 (기단 위부터 도리 위까지)
  MIN_SPANS: 1,
  MAX_SPANS: 5,
  DEFAULT_SPANS: 3,
};

// 부품을 그리는 데 쓰는 세부 치수 (단위: 도트, 쿼터뷰 축 기준)
export const DIMS = {
  BAY: 24,          // 1칸 (정면 방향 u)
  DEPTH: 24,        // 측면 깊이 (v), 1칸
  BASE_Z: 6,        // 기단 높이
  BASE_FRONT: 10,   // 기단이 정면 밖으로 나온 폭
  BASE_MARGIN: 4,   // 기단이 옆·뒤로 나온 폭
  EAVE_OUT: 8,      // 처마가 정면 밖으로 나온 폭
  VERGE_OUT: 6,     // 지붕이 박공 밖으로 나온 폭
  RIDGE_H: 5,       // 용마루 두께
  COLUMN_W: 3,      // 기둥 두께
  MARU_OUT: 7,      // 툇마루 폭
  MARU_TOP: 11,     // 툇마루 윗면 높이
};
