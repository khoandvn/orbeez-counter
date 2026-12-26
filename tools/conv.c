// Nhân chập cho bộ nhận dạng (WASM SIMD). Bố cục HWC, số kênh vào/ra chia hết cho 4 (trừ ảnh vào 3 kênh).
// clang --target=wasm32 -O3 -msimd128 -nostdlib -Wl,--no-entry -Wl,--export=conv -Wl,--import-memory
#include <wasm_simd128.h>
// in: h*w*ci, wt: [ngõ ra/4][k*k][ci][4], bias: co, out: oh*ow*co (co là bội của 4)
void conv(const float* in, int h, int w, int ci, const float* wt, const float* bias, float* out, int co, int k, int s, int relu) {
  int oh = (h + s - 1) / s, ow = (w + s - 1) / s, pad = k / 2;
  v128_t zero = wasm_f32x4_splat(0);
  for (int y = 0; y < oh; y++) for (int x = 0; x < ow; x++) {
    int cy = y * s, cx = x * s;
    float* o = out + (y * ow + x) * co;
    for (int c = 0; c < co; c += 8) {
      int two = c + 4 < co;
      const float* w0 = wt + (long)c * k * k * ci; const float* w1 = w0 + 4L * k * k * ci;
      v128_t a = wasm_v128_load(bias + c), b = two ? wasm_v128_load(bias + c + 4) : zero;
      for (int ky = 0; ky < k; ky++) { int iy = cy + ky - pad; if (iy < 0 || iy >= h) continue;
        for (int kx = 0; kx < k; kx++) { int ix = cx + kx - pad; if (ix < 0 || ix >= w) continue;
          const float* p = in + (iy * w + ix) * ci; const float* q0 = w0 + (ky * k + kx) * ci * 4; const float* q1 = w1 + (ky * k + kx) * ci * 4;
          if (two) for (int i = 0; i < ci; i++) { v128_t v = wasm_v128_load32_splat(p + i); a = wasm_f32x4_add(a, wasm_f32x4_mul(v, wasm_v128_load(q0 + i * 4))); b = wasm_f32x4_add(b, wasm_f32x4_mul(v, wasm_v128_load(q1 + i * 4))); }
          else for (int i = 0; i < ci; i++) a = wasm_f32x4_add(a, wasm_f32x4_mul(wasm_v128_load32_splat(p + i), wasm_v128_load(q0 + i * 4)));
        } }
      if (relu) { a = wasm_f32x4_max(a, zero); b = wasm_f32x4_max(b, zero); }
      wasm_v128_store(o + c, a); if (two) wasm_v128_store(o + c + 4, b);
    }
  }
}
