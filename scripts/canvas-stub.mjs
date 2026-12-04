// the builders paint textures on canvases and load images: give them ones that draw nothing
function ctx2d(cv) {
  const img = (w = cv.width, h = cv.height) => ({ data: new Uint8ClampedArray(Math.max(1, w * h * 4)), width: w, height: h });
  const fn = new Proxy(function () {}, { apply: () => grad, get: (_t, k) => (k === 'addColorStop' ? () => {} : undefined) });
  const grad = { addColorStop() {} };
  const special = { getImageData: (_x, _y, w, h) => img(w, h), createImageData: (w, h) => img(w, h), measureText: () => ({ width: 8 }), canvas: cv };
  const store = {};
  return new Proxy(store, { get: (t, k) => (k in special ? special[k] : k in t ? t[k] : fn), set: (t, k, v) => { t[k] = v; return true; } });
}
export function stubDom() {
  const el = () => { const cv = { addEventListener() {}, removeEventListener() {}, style: {}, setAttribute() {}, width: 1, height: 1, toDataURL: () => '' }; cv.getContext = () => ctx2d(cv); return cv; };
  if (!globalThis.document?.createElement?.().getContext?.()) globalThis.document = { createElementNS: el, createElement: el };
  globalThis.self ??= globalThis;
  globalThis.window ??= globalThis;
  globalThis.Image ??= class { constructor() { this.width = 1; this.height = 1; } addEventListener() {} set src(_v) {} };
}

