// 테스트 공용: 작은 GIF 해독기 (테스트 파일이 아님). 앱의 GIF 인코더가 만든 파일을 다시 읽어 확인한다.
// 지원: GIF89a, 전역 색표, 그래픽 제어 확장, NETSCAPE2.0 반복, 인터레이스 없는 이미지.

function lzwDecode(bytes, minCodeSize, pixelCount) {
  const clear = 1 << minCodeSize;
  const eoi = clear + 1;
  let size = minCodeSize + 1;
  let dict = [];
  const reset = () => {
    dict = [];
    for (let i = 0; i < clear; i++) dict[i] = [i];
    dict[clear] = [];
    dict[eoi] = [];
    size = minCodeSize + 1;
  };
  reset();
  const out = [];
  let bitPos = 0;
  let prev = null;
  const read = () => {
    let code = 0;
    for (let i = 0; i < size; i++) {
      const byte = bytes[(bitPos + i) >> 3];
      if (byte === undefined) return -1;
      code |= ((byte >> ((bitPos + i) & 7)) & 1) << i;
    }
    bitPos += size;
    return code;
  };
  for (;;) {
    const code = read();
    if (code < 0) throw new Error('데이터가 끝났는데 EOI가 없어요');
    if (code === clear) { reset(); prev = null; continue; }
    if (code === eoi) break;
    let entry;
    if (code < dict.length) entry = dict[code];
    else if (code === dict.length && prev) entry = [...prev, prev[0]];
    else throw new Error(`잘못된 코드 ${code}`);
    out.push(...entry);
    if (prev) {
      dict.push([...prev, entry[0]]);
      if (dict.length === 1 << size && size < 12) size++;
    }
    prev = entry;
  }
  if (out.length !== pixelCount) throw new Error(`도트 수가 달라요: ${out.length} != ${pixelCount}`);
  return out;
}

/** @returns {{ header, width, height, palette, loop, frames: [{ delay, disposal, transparentIndex, indices }] }} */
export function decodeGif(buf) {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let p = 0;
  const u8 = () => b[p++];
  const u16 = () => { const v = b[p] | (b[p + 1] << 8); p += 2; return v; };
  const header = String.fromCharCode(...b.slice(0, 6));
  p = 6;
  const width = u16();
  const height = u16();
  const packed = u8();
  u8(); u8(); // 배경 색 번호, 비율
  let palette = [];
  if (packed & 0x80) {
    const n = 1 << ((packed & 7) + 1);
    for (let i = 0; i < n; i++) palette.push([u8(), u8(), u8()]);
  }
  let loop = null;
  let gce = null;
  const frames = [];
  const subBlocks = () => {
    const out = [];
    for (let n = u8(); n; n = u8()) { out.push(...b.slice(p, p + n)); p += n; }
    return out;
  };
  for (;;) {
    const tag = u8();
    if (tag === 0x3B) break;
    if (tag === 0x21) {
      const label = u8();
      if (label === 0xF9) {
        u8(); // 블록 크기 4
        const f = u8();
        const delay = u16();
        const ti = u8();
        u8(); // 끝
        gce = { disposal: (f >> 2) & 7, transparentIndex: f & 1 ? ti : null, delay };
      } else if (label === 0xFF) {
        const n = u8();
        const id = String.fromCharCode(...b.slice(p, p + n));
        p += n;
        const data = subBlocks();
        if (id === 'NETSCAPE2.0') loop = data[1] | (data[2] << 8);
      } else {
        subBlocks();
      }
    } else if (tag === 0x2C) {
      const x = u16(); const y = u16(); const w = u16(); const h = u16();
      const f = u8();
      if (f & 0x80) throw new Error('지역 색표는 지원하지 않아요');
      if (f & 0x40) throw new Error('인터레이스는 지원하지 않아요');
      const min = u8();
      const indices = lzwDecode(subBlocks(), min, w * h);
      frames.push({ x, y, w, h, ...(gce || { disposal: 0, transparentIndex: null, delay: 0 }), indices });
      gce = null;
    } else {
      throw new Error(`알 수 없는 블록 0x${tag.toString(16)}`);
    }
  }
  palette = palette.map(([r, g, bb]) => (0xFF000000 | (r << 16) | (g << 8) | bb) >>> 0);
  return { header, width, height, palette, loop, frames };
}

/** 프레임을 앱 도트 값 배열로 (투명 = 0) */
export function framePixels(gif, frame) {
  return frame.indices.map((i) => (i === frame.transparentIndex ? 0 : gif.palette[i]));
}
