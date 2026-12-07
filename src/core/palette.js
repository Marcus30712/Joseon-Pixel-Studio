// 조선 팔레트 (32색). 시작 부품 세트는 이 색만 쓴다.
export const JOSEON_PALETTE = [
  // 기와
  { hex: '#2B2D33', name: '먹기와', group: '기와' },
  { hex: '#3E434C', name: '진회', group: '기와' },
  { hex: '#5A616C', name: '회', group: '기와' },
  { hex: '#7D8591', name: '연회', group: '기와' },
  // 단청
  { hex: '#4F7A5A', name: '뇌록', group: '단청' },
  { hex: '#8E3B2B', name: '석간주', group: '단청' },
  { hex: '#C8553D', name: '장단', group: '단청' },
  { hex: '#5BA35E', name: '양록', group: '단청' },
  { hex: '#3C5A9A', name: '삼청', group: '단청' },
  { hex: '#6E8C4A', name: '하엽', group: '단청' },
  { hex: '#D9A93A', name: '석황', group: '단청' },
  // 오방색
  { hex: '#2F5DA8', name: '청', group: '오방색' },
  { hex: '#B8312F', name: '적', group: '오방색' },
  { hex: '#E3B23C', name: '황', group: '오방색' },
  { hex: '#F2EEE3', name: '백', group: '오방색' },
  { hex: '#1A1A1D', name: '흑', group: '오방색' },
  // 목재
  { hex: '#4A3021', name: '짙은 나무', group: '목재' },
  { hex: '#6B4630', name: '나무', group: '목재' },
  { hex: '#8C6440', name: '밝은 나무', group: '목재' },
  { hex: '#A97C4F', name: '마루', group: '목재' },
  // 벽·한지
  { hex: '#E9E4D6', name: '회벽', group: '벽·한지' },
  { hex: '#C9C1AE', name: '회벽 그늘', group: '벽·한지' },
  { hex: '#B08A5E', name: '흙벽', group: '벽·한지' },
  { hex: '#F6F0DC', name: '한지', group: '벽·한지' },
  // 초가
  { hex: '#C9A65A', name: '볏짚', group: '초가' },
  { hex: '#9C7C3C', name: '볏짚 그늘', group: '초가' },
  { hex: '#E0C47E', name: '마른 짚', group: '초가' },
  // 돌
  { hex: '#A7A39A', name: '화강암', group: '돌' },
  { hex: '#7E7A72', name: '돌 그늘', group: '돌' },
  { hex: '#5C5953', name: '짙은 돌', group: '돌' },
  // 사람
  { hex: '#E8B98A', name: '살빛', group: '사람' },
  { hex: '#C48E63', name: '살빛 그늘', group: '사람' },
];

export const PALETTE_GROUPS = ['기와', '단청', '오방색', '목재', '벽·한지', '초가', '돌', '사람'];

/** 이름 → hex (부품 그리기용) */
export const COLOR = Object.fromEntries(JOSEON_PALETTE.map((c) => [c.name, c.hex]));
