const MAX_BYTES = 900_000;

/** 浏览器端将图片读为 data URL，超限则 reject */
export function readImageFileAsDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    return Promise.reject(new Error('请选择图片文件'));
  }
  if (file.size > MAX_BYTES) {
    return Promise.reject(new Error(`图片需小于 ${Math.round(MAX_BYTES / 1024)}KB（本地存储限制）`));
  }
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => {
      const url = r.result;
      if (typeof url === 'string') resolve(url);
      else reject(new Error('读取失败'));
    };
    r.onerror = () => reject(new Error('读取失败'));
    r.readAsDataURL(file);
  });
}
