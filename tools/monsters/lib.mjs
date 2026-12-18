import fs from 'node:fs';
import { PNG } from 'pngjs';

export function read(path) {
  return PNG.sync.read(fs.readFileSync(path));
}

export function write(path, png) {
  fs.writeFileSync(path, PNG.sync.write(png));
}

/**
 * Tira o fundo creme: preenche a partir das bordas tudo que for parecido com a cor do fundo.
 * Devolve um alpha (0–255) por pixel; perto da borda do desenho o alpha fica suave.
 */
export function removeBackground(img, tol = 34) {
  const { width: w, height: h, data } = img;
  // cor do fundo = o canto mais claro (um canto pode ter o selo do elemento)
  const corners = [0, w - 1, (h - 1) * w, h * w - 1];
  const light = (i) => data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2];
  const best = corners.reduce((a, b) => (light(b) > light(a) ? b : a));
  const bg = [0, 1, 2].map((c) => data[best * 4 + c]);
  const dist = (i) => Math.hypot(data[i * 4] - bg[0], data[i * 4 + 1] - bg[1], data[i * 4 + 2] - bg[2]);

  const isBg = new Uint8Array(w * h);
  const stack = [];
  const push = (i) => {
    if (!isBg[i] && dist(i) < tol) {
      isBg[i] = 1;
      stack.push(i);
    }
  };
  for (let x = 0; x < w; x++) {
    push(x);
    push((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    push(y * w);
    push(y * w + w - 1);
  }
  while (stack.length) {
    const i = stack.pop();
    const x = i % w;
    const y = (i - x) / w;
    if (x > 0) push(i - 1);
    if (x < w - 1) push(i + 1);
    if (y > 0) push(i - w);
    if (y < h - 1) push(i + w);
  }

  const alpha = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (isBg[i]) continue;
    // borda do desenho: se encosta no fundo, alpha proporcional à diferença de cor
    const x = i % w;
    const y = (i - x) / w;
    const touches = (x > 0 && isBg[i - 1]) || (x < w - 1 && isBg[i + 1]) || (y > 0 && isBg[i - w]) || (y < h - 1 && isBg[i + w]);
    alpha[i] = touches ? Math.min(255, Math.round((dist(i) / (tol * 2.2)) * 255)) : 255;
  }
  return alpha;
}

/** Recorta (x, y, w, h) aplicando o alpha. Se square, centraliza num quadrado transparente. */
export function crop(img, alpha, x0, y0, cw, ch, square = false) {
  const side = square ? Math.max(cw, ch) : 0;
  const ow = square ? side : cw;
  const oh = square ? side : ch;
  const ox = square ? Math.floor((side - cw) / 2) : 0;
  const oy = square ? Math.floor((side - ch) / 2) : 0;
  const out = new PNG({ width: ow, height: oh });
  out.data.fill(0);
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const sx = x0 + x;
      const sy = y0 + y;
      if (sx < 0 || sy < 0 || sx >= img.width || sy >= img.height) continue;
      const si = sy * img.width + sx;
      const di = (y + oy) * ow + (x + ox);
      out.data[di * 4] = img.data[si * 4];
      out.data[di * 4 + 1] = img.data[si * 4 + 1];
      out.data[di * 4 + 2] = img.data[si * 4 + 2];
      out.data[di * 4 + 3] = alpha ? alpha[si] : 255;
    }
  }
  return out;
}

/** Caixa que envolve os pixels visíveis dentro de uma faixa de linhas [y0, y1]. */
export function bbox(img, alpha, y0, y1, x0 = 0, x1 = img.width - 1) {
  let minX = Infinity, minY = Infinity, maxX = -1, maxY = -1;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (alpha[y * img.width + x] > 128) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}
