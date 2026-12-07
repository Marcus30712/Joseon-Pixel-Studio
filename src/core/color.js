// 색 표현: 픽셀 하나 = 32비트 정수. 0 = 투명, 불투명 = 0xFFRRGGBB.

export const TRANSPARENT = 0;

/** '#RGB', 'RGB', '#RRGGBB', 'RRGGBB'(대소문자 무관) → 불투명 픽셀. 잘못된 입력은 null. */
export function parseHex(input) {
  if (typeof input !== 'string') return null;
  let s = input.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(s)) s = s.split('').map((c) => c + c).join('');
  if (!/^[0-9a-fA-F]{6}$/.test(s)) return null;
  return (0xFF000000 | parseInt(s, 16)) >>> 0;
}

/** 픽셀 → '' (투명) 또는 대문자 '#RRGGBB'. */
export function pxToHex(px) {
  if (!px) return '';
  return '#' + (px & 0xFFFFFF).toString(16).toUpperCase().padStart(6, '0');
}

/** 픽셀 → [r, g, b, a]. */
export function pxToRgba(px) {
  if (!px) return [0, 0, 0, 0];
  return [(px >>> 16) & 0xFF, (px >>> 8) & 0xFF, px & 0xFF, 255];
}
