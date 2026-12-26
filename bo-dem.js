// Bộ đếm theo mẫu đã học: mạng nơ-ron nhỏ chạy ngay trên máy, không gửi ảnh đi đâu.
// Chạy trong Web Worker để màn hình không bị đơ. File .bin trong models/ là "trí nhớ" của từng loại vật tư.
// Nhận:  { id, model, width, height, rgba }  (rgba: ArrayBuffer)
// Trả:   { id, points: [{ x, y, score }], size }  (tọa độ theo ảnh gửi vào) hoặc { id, error }
(() => {
  'use strict';
  const ITEM_SIZE = 60;        // cỡ (điểm ảnh) mà mạng nhìn rõ nhất: ảnh được phóng/thu để 1 cái dài chừng này
  const FIRST_LONG = 640;      // lượt 1: nhìn cả ảnh để biết 1 cái to cỡ nào
  const MIN_LONG = 320, MAX_LONG = 1280;
  const MIN_SCORE = 0.35;     // chọn trên ảnh ghép thử, không chọn trên ảnh thật
  const MIN_SCORE_FIRST = 0.3;

  // ---------- Nhân chập: WASM SIMD (nhanh), máy cũ thì dùng JavaScript ----------
  // Mã C: tools/conv.c
  const CONV_WASM = 'AGFzbQEAAAABDwFgC39/f39/f39/f39/AAIPAQNlbnYGbWVtb3J5AgAQAwIBAAYJAX8BQYCAwAALBwgBBGNvbnYAAAqLBgGIBgQZfwJ7CX8BeyAIQX5tIQsgCUF/aiIMIAJqIAltIQ0CQCAMIAFqIAltIg5BAUgNACAAIAsgA2wgAkEBamxBAnRqIQ8gA0EEdCEQIANBAnQhESAIIANsIgxBBHQhEiADIAJsQQJ0IRMgCSADbCIAQQJ0IRQgDCAIbCIMQQV0IRUgACACbEECdCEWIAQgDEEEdGohF0EAIRgDQAJAIA1BAUgNACAYIA1sIRkgGCAJbCALaiEaQQAhGyAPIRwDQAJAIAdBAUgNACAGIBsgGWogB2xBAnRqIR0gGyAJbCALaiEeQQAhHyAXISAgBCEhA0AgBSAfQQJ0IiJqIQwCQAJAIB9BBHIiIyAHSA0A/QwAAAAAAAAAAAAAAAAAAAAAISQMAQsgDP0AABAhJAsgDP0AAAAhJQJAIAhBAUgNAEEAISYgICEnICEhKCAcISkDQAJAIBogJmoiDEEASA0AIAwgAU4NAEEAISogJyErICghLCApIS0DQAJAIB4gKmoiDEEASA0AIAwgAk4NAAJAICMgB0gNACADQQFIDQEgLCEMIC0hACADIS4DQCAM/QAAACAA/QkAAP3mASAl/eQBISUgDEEQaiEMIABBBGohACAuQX9qIi4NAAwCCwsgA0EBSA0AQQAhDCAtIQAgAyEuA0AgKyAMav0AAAAgAP0JAAAiL/3mASAk/eQBISQgLCAMav0AAAAgL/3mASAl/eQBISUgDEEQaiEMIABBBGohACAuQX9qIi4NAAsLICsgEGohKyAsIBBqISwgLSARaiEtICpBAWoiKiAIRw0ACwsgJyASaiEnICggEmohKCApIBNqISkgJkEBaiImIAhHDQALCyAdICJqIgwgJf0MAAAAAAAAAAAAAAAAAAAAACIv/ekBICUgChv9CwAAAkAgIyAHTg0AIAwgJCAv/ekBICQgChv9CwAQCyAgIBVqISAgISAVaiEhIB9BCGoiHyAHSA0ACwsgHCAUaiEcIBtBAWoiGyANRw0ACwsgDyAWaiEPIBhBAWoiGCAORw0ACwsL';
  const memory = new WebAssembly.Memory({ initial: 16 });
  let wasmConv = null;
  let heapTop = 0;

  function initWasm() {
    try {
      const bytes = Uint8Array.from(atob(CONV_WASM), c => c.charCodeAt(0));
      const inst = new WebAssembly.Instance(new WebAssembly.Module(bytes), { env: { memory } });
      wasmConv = inst.exports.conv;
    } catch { wasmConv = null; }
    heapTop = 131072; // chừa chỗ cho ngăn xếp của WASM
  }

  function alloc(floats) {
    const at = heapTop;
    heapTop = (heapTop + floats * 4 + 15) & ~15;
    const lack = heapTop - memory.buffer.byteLength;
    if (lack > 0) memory.grow(Math.ceil(lack / 65536));
    return at;
  }
  const view = (at, n) => new Float32Array(memory.buffer, at, n);

  function jsConv(inAt, h, w, ci, wtAt, biasAt, outAt, co, k, s, relu) {
    const heap = new Float32Array(memory.buffer);
    const I = inAt >> 2, W = wtAt >> 2, B = biasAt >> 2, O = outAt >> 2;
    const oh = Math.floor((h + s - 1) / s), ow = Math.floor((w + s - 1) / s), pad = k >> 1;
    for (let y = 0; y < oh; y++) for (let x = 0; x < ow; x++) for (let c = 0; c < co; c += 4) {
      let a0 = heap[B + c], a1 = heap[B + c + 1], a2 = heap[B + c + 2], a3 = heap[B + c + 3];
      for (let ky = 0; ky < k; ky++) {
        const iy = y * s + ky - pad;
        if (iy < 0 || iy >= h) continue;
        for (let kx = 0; kx < k; kx++) {
          const ix = x * s + kx - pad;
          if (ix < 0 || ix >= w) continue;
          const p = I + (iy * w + ix) * ci;
          let q = W + c * k * k * ci + (ky * k + kx) * ci * 4;
          for (let i = 0; i < ci; i++, q += 4) {
            const v = heap[p + i];
            a0 += v * heap[q]; a1 += v * heap[q + 1]; a2 += v * heap[q + 2]; a3 += v * heap[q + 3];
          }
        }
      }
      const o = O + (y * ow + x) * co + c;
      heap[o] = relu && a0 < 0 ? 0 : a0;
      heap[o + 1] = relu && a1 < 0 ? 0 : a1;
      heap[o + 2] = relu && a2 < 0 ? 0 : a2;
      heap[o + 3] = relu && a3 < 0 ? 0 : a3;
    }
  }

  // ---------- Đọc file mẫu ----------
  // [độ dài JSON][JSON: layers = [tên, kênh vào, kênh ra, cỡ nhân]][mỗi lớp: hệ số, độ lệch, trọng số int8]
  function parseModel(buffer) {
    const jsonLen = new DataView(buffer).getUint32(0, true);
    const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, jsonLen)));
    let at = 4 + jsonLen;
    const layers = {};
    for (const [name, ci, co, k] of meta.layers) {
      const scale = new Float32Array(buffer, at, co);
      const bias = new Float32Array(buffer, at + co * 4, co);
      const count = co * ci * k * k;
      const q = new Int8Array(buffer, at + co * 8, count);
      at += co * 8 + count + (-count & 3);
      const co4 = (co + 3) & ~3; // làm tròn lên bội của 4 cho SIMD
      const wtAt = alloc(co4 * ci * k * k), biasAt = alloc(co4);
      const wt = view(wtAt, co4 * ci * k * k).fill(0);
      const bs = view(biasAt, co4).fill(0);
      bs.set(bias);
      for (let c = 0; c < co; c++) for (let i = 0; i < ci; i++) for (let p = 0; p < k * k; p++) {
        wt[(c >> 2) * 4 * k * k * ci + (p * ci + i) * 4 + (c & 3)] = q[(c * ci + i) * k * k + p] * scale[c];
      }
      layers[name] = { ci, co: co4, k, wtAt, biasAt };
    }
    return layers;
  }

  function conv(layer, src, stride, relu) {
    const h = Math.ceil(src.h / stride), w = Math.ceil(src.w / stride);
    const at = alloc(h * w * layer.co);
    (wasmConv || jsConv)(src.at, src.h, src.w, layer.ci, layer.wtAt, layer.biasAt, at, layer.co, layer.k, stride, relu ? 1 : 0);
    return { at, h, w, c: layer.co };
  }

  // big += phóng to 2 lần (small)
  function addUpsampled(big, small) {
    const b = view(big.at, big.h * big.w * big.c), s = view(small.at, small.h * small.w * small.c), c = big.c;
    for (let y = 0; y < big.h; y++) for (let x = 0; x < big.w; x++) {
      const p = (y * big.w + x) * c, q = ((y >> 1) * small.w + (x >> 1)) * c;
      for (let i = 0; i < c; i++) b[p + i] += s[q + i];
    }
    return big;
  }

  function forward(net, img) {
    const f2 = conv(net.a, img, 2, true);
    const f4 = conv(net.b2, conv(net.b1, f2, 2, true), 1, true);
    const f8 = conv(net.c2, conv(net.c1, f4, 2, true), 1, true);
    const f16 = conv(net.d3, conv(net.d2, conv(net.d1, f8, 2, true), 1, true), 1, true);
    const u8 = conv(net.u2, addUpsampled(f8, conv(net.u1, f16, 1, true)), 1, true);
    const u4 = conv(net.v2, addUpsampled(f4, conv(net.v1, u8, 1, true)), 1, true);
    return conv(net.h, u4, 1, false);
  }

  // ---------- Thu / phóng ảnh (trung bình diện tích khi thu nhỏ, nội suy khi phóng to) ----------
  function axisWeights(from, to, scale) {
    const list = [];
    for (let i = 0; i < to; i++) {
      const idx = [], wt = [];
      if (scale < 1) {
        const a = i / scale, b = Math.min(from, (i + 1) / scale);
        for (let j = Math.floor(a); j < b; j++) { idx.push(j); wt.push(Math.min(b, j + 1) - Math.max(a, j)); }
      } else {
        const c = Math.min(from - 1, Math.max(0, (i + 0.5) / scale - 0.5)), j = Math.floor(c);
        idx.push(j, Math.min(from - 1, j + 1)); wt.push(1 - (c - j), c - j);
      }
      const sum = wt.reduce((s, v) => s + v, 0);
      list.push([idx, wt.map(v => v / sum)]);
    }
    return list;
  }

  function resizeToInput(rgba, W, H, scale) {
    const w = Math.max(16, Math.floor(W * scale / 16) * 16), h = Math.max(16, Math.floor(H * scale / 16) * 16);
    const xs = axisWeights(W, w, scale), ys = axisWeights(H, h, scale);
    const at = alloc(w * h * 3), out = view(at, w * h * 3).fill(-0.5);
    const rows = new Map(); // các dòng đã thu theo chiều ngang
    const row = y => {
      let r = rows.get(y);
      if (r) return r;
      r = new Float32Array(w * 3);
      for (let x = 0; x < w; x++) {
        const [idx, wt] = xs[x];
        for (let n = 0; n < idx.length; n++) {
          const p = (y * W + idx[n]) * 4, v = wt[n] / 255;
          r[x * 3] += rgba[p] * v; r[x * 3 + 1] += rgba[p + 1] * v; r[x * 3 + 2] += rgba[p + 2] * v;
        }
      }
      rows.set(y, r);
      return r;
    };
    for (let y = 0; y < h; y++) {
      const [idx, wt] = ys[y];
      for (const k of rows.keys()) if (k < idx[0]) rows.delete(k);
      for (let n = 0; n < idx.length; n++) {
        const r = row(idx[n]), o = y * w * 3;
        for (let i = 0; i < w * 3; i++) out[o + i] += r[i] * wt[n];
      }
    }
    return { at, h, w, c: 3 };
  }

  // Đỉnh của bản đồ "tâm vật": mỗi đỉnh là một cái
  function findPeaks(map, minScore) {
    const { h, w, c } = map, v = view(map.at, h * w * c);
    const minLogit = Math.log(minScore / (1 - minScore));
    const peaks = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const s = v[(y * w + x) * c];
      if (s <= minLogit) continue;
      let top = true;
      for (let dy = -3; dy <= 3 && top; dy++) for (let dx = -3; dx <= 3; dx++) {
        if (dx * dx + dy * dy > 10 || (!dx && !dy)) continue;
        const yy = y + dy, xx = x + dx;
        if (yy < 0 || xx < 0 || yy >= h || xx >= w) continue;
        const o = v[(yy * w + xx) * c];
        if (o > s || (o === s && (dy < 0 || (!dy && dx < 0)))) { top = false; break; }
      }
      if (top) peaks.push({ x, y, score: 1 / (1 + Math.exp(-s)), size: Math.exp(v[(y * w + x) * c + 1] + 3) * 60 });
    }
    return peaks;
  }

  function count(net, rgba, W, H) {
    const long = Math.max(W, H), base = heapTop;
    const look = (scale, minScore) => {
      heapTop = base; // dùng lại bộ nhớ của lượt trước
      const peaks = findPeaks(forward(net, resizeToInput(rgba, W, H, scale)), minScore);
      heapTop = base;
      return peaks;
    };
    let scale = FIRST_LONG / long;
    let peaks = look(scale, MIN_SCORE_FIRST);
    if (!peaks.length) return { points: [], size: 0 };
    const sizes = peaks.map(p => p.size).sort((a, b) => a - b);
    scale = Math.min(MAX_LONG / long, Math.max(MIN_LONG / long, scale * ITEM_SIZE / sizes[sizes.length >> 1]));
    peaks = look(scale, MIN_SCORE);
    const s2 = peaks.map(p => p.size).sort((a, b) => a - b);
    return {
      points: peaks.map(p => ({ x: (p.x * 4 + 1.5) / scale, y: (p.y * 4 + 1.5) / scale, score: p.score })),
      size: s2.length ? s2[s2.length >> 1] / scale : 0
    };
  }

  const nets = new Map();
  async function loadNet(url) {
    if (!nets.has(url)) {
      const res = await fetch(url);
      if (!res.ok) throw new Error('Không tải được mẫu đã học. Hãy mở app một lần khi có mạng.');
      const buffer = await res.arrayBuffer();
      if (!nets.has(url)) nets.set(url, parseModel(buffer));
    }
    return nets.get(url);
  }

  initWasm();
  let queue = Promise.resolve();
  self.onmessage = e => {
    const { id, model, width, height, rgba } = e.data;
    queue = queue.then(async () => {
      try {
        const net = await loadNet(model);
        self.postMessage(Object.assign({ id, simd: !!wasmConv }, count(net, new Uint8ClampedArray(rgba), width, height)));
      } catch (err) {
        self.postMessage({ id, error: err.message });
      }
    });
  };
})();
