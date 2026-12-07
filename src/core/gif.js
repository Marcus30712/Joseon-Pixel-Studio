// 움직이는 GIF 만들기 (GIF89a). 바깥 라이브러리 없이 직접 쓴다.
// - 전역 색표 하나, 0번 색 = 투명
// - 칸마다 "배경으로 되돌리기"(disposal 2)라 앞 칸 그림이 겹쳐 남지 않는다
// - NETSCAPE2.0 확장으로 끝없이 반복
export const MSG_GIF_COLORS = '색이 255가지를 넘어서 GIF로 만들 수 없어요';

const MAX_CODES = 4096;

/** GIF식 LZW 압축 (가변 코드 길이, 표가 차면 지우기 코드) */
function lzwEncode(indices, minCodeSize) {
  const clear = 1 << minCodeSize;
  const eoi = clear + 1;
  let codeSize = minCodeSize + 1;
  let next = eoi + 1;
  const dict = new Map();
  const out = [];
  let cur = 0;
  let curBits = 0;
  const emit = (code) => {
    cur |= code << curBits;
    curBits += codeSize;
    while (curBits >= 8) {
      out.push(cur & 0xFF);
      cur >>>= 8;
      curBits -= 8;
    }
  };
  emit(clear);
  let prefix = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i];
    const key = prefix * 256 + k;
    const found = dict.get(key);
    if (found !== undefined) { prefix = found; continue; }
    emit(prefix);
    if (next < MAX_CODES) {
      dict.set(key, next++);
      if (next > (1 << codeSize) && codeSize < 12) codeSize++;
    } else {
      emit(clear);
      dict.clear();
      next = eoi + 1;
      codeSize = minCodeSize + 1;
    }
    prefix = k;
  }
  emit(prefix);
  emit(eoi);
  if (curBits > 0) out.push(cur & 0xFF);
  return out;
}

/**
 * @param {{ width: number, height: number, frames: Uint32Array[], delays: number[] }} opts
 *   frames: 칸마다 앱 도트 값(0 = 투명) width×height개, delays: 칸마다 1/100초
 * @returns {Uint8Array}
 */
export function encodeGif({ width, height, frames, delays }) {
  // 색표: 0번은 투명, 그 뒤로 쓰인 색
  const index = new Map();
  const colors = [];
  for (const f of frames) {
    for (const px of f) {
      if (!px || index.has(px)) continue;
      if (colors.length >= 255) throw new Error(MSG_GIF_COLORS);
      index.set(px, colors.length + 1);
      colors.push(px);
    }
  }
  let bits = 1;
  while ((1 << bits) < colors.length + 1) bits++;
  const minCodeSize = Math.max(2, bits);

  const out = [];
  const u8 = (v) => out.push(v & 0xFF);
  const u16 = (v) => { u8(v); u8(v >> 8); };
  const ascii = (s) => { for (const ch of s) u8(ch.charCodeAt(0)); };

  ascii('GIF89a');
  u16(width);
  u16(height);
  u8(0x80 | (7 << 4) | (bits - 1)); // 전역 색표 있음, 2^bits칸
  u8(0); // 배경 색 번호
  u8(0); // 픽셀 비율
  for (let i = 0; i < 1 << bits; i++) {
    const px = i === 0 || i > colors.length ? 0 : colors[i - 1];
    u8(px >>> 16); u8(px >>> 8); u8(px);
  }
  // 끝없이 반복
  u8(0x21); u8(0xFF); u8(11); ascii('NETSCAPE2.0'); u8(3); u8(1); u16(0); u8(0);

  frames.forEach((f, n) => {
    u8(0x21); u8(0xF9); u8(4);
    u8((2 << 2) | 1); // 배경으로 되돌리기 + 투명 색 있음
    u16(delays[n] ?? 10);
    u8(0); // 투명 색 번호
    u8(0);
    u8(0x2C); u16(0); u16(0); u16(width); u16(height); u8(0);
    u8(minCodeSize);
    const indices = new Array(f.length);
    for (let i = 0; i < f.length; i++) indices[i] = f[i] ? index.get(f[i]) : 0;
    const data = lzwEncode(indices, minCodeSize);
    for (let i = 0; i < data.length; i += 255) {
      const block = data.slice(i, i + 255);
      u8(block.length);
      for (const byte of block) u8(byte);
    }
    u8(0);
  });
  u8(0x3B);
  return Uint8Array.from(out);
}
