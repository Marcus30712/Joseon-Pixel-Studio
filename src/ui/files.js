// 파일 내보내기·읽기
export function safeFileStem(name, fallback = '작품') {
  return String(name ?? '').replace(/[^\p{L}\p{N}_-]/gu, '_') || fallback;
}

/** 폰에서 공유(이미지 저장 등)가 되면 공유 창, 아니면 다운로드 */
export async function deliverFile(blob, fileName) {
  try {
    const file = new File([blob], fileName, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ files: [file], title: fileName });
      return;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return; // 사용자가 공유 창을 닫음
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function jsonBlob(obj) {
  return new Blob([JSON.stringify(obj)], { type: 'application/json' });
}

export function readTextFile(file) {
  return file.text();
}
