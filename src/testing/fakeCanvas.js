// Test-Hilfe: Ein Schein-Canvas, damit sich Zeichencode in Node ohne Browser ausführen lässt.
// Jeder Zeichenaufruf ist erlaubt und tut nichts; nur Bildabfragen liefern echte Puffer.
export function installFakeCanvas() {
  if (globalThis.document?.createElement && globalThis.__fakeCanvas) return;
  const make = (w = 300, h = 150) => {
    const state = { w, h };
    const grad = { addColorStop() {} };
    const target = {
      createLinearGradient: () => grad,
      createRadialGradient: () => grad,
      createPattern: () => ({}),
      createImageData: (a, b) => ({ width: a, height: b, data: new Uint8ClampedArray(a * b * 4) }),
      getImageData: (x, y, a, b) => ({ width: a, height: b, data: new Uint8ClampedArray(a * b * 4) }),
      measureText: (t) => ({ width: String(t).length * 5 }),
      isPointInPath: () => false,
    };
    const ctx = new Proxy(target, {
      get(t, k) {
        if (k in t) return t[k];
        if (k === 'canvas') return state.cv;
        return () => {};
      },
      set(t, k, v) { t[k] = v; return true; },
    });
    const cv = {
      get width() { return state.w; }, set width(v) { state.w = v; },
      get height() { return state.h; }, set height(v) { state.h = v; },
      style: {},
      getContext: () => ctx,
      toDataURL: () => 'data:image/png;base64,',
      clientWidth: w, clientHeight: h,
    };
    state.cv = cv;
    return cv;
  };
  globalThis.document = { createElement: (tag) => (tag === 'canvas' ? make() : { style: {} }) };
  globalThis.__fakeCanvas = true;
  globalThis.Image = globalThis.Image ?? class { set src(v) { this._s = v; } };
  return make;
}
export const fakeCtx = () => { installFakeCanvas(); return document.createElement('canvas').getContext('2d'); };
