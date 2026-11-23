import Phaser from 'phaser';

/**
 * Mini editor de pixel art em código: desenha numa grade pequena (ex.: 26×20)
 * e vira uma textura do Phaser. Com pixelArt: true, ao aumentar a escala os
 * pixels ficam nítidos.
 */
export class PixelArt {
  private data: (number | null)[];

  constructor(public w: number, public h: number) {
    this.data = new Array(w * h).fill(null);
  }

  set(x: number, y: number, c: number | null) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.data[y * this.w + x] = c;
  }

  get(x: number, y: number) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
    return this.data[y * this.w + x];
  }

  /** Vários pixels de uma vez: [[x,y], ...] */
  dots(points: [number, number][], c: number) {
    for (const [x, y] of points) this.set(x, y, c);
  }

  rect(x: number, y: number, w: number, h: number, c: number) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, c: number) {
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.data[y * this.w + x] = c;
      }
    }
  }

  /** Linha de pixels (Bresenham). */
  line(x0: number, y0: number, x1: number, y1: number, c: number) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
    const dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.set(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }

  /** Triângulo preenchido. */
  triangle(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: number) {
    const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    if (area === 0) return;
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const px = x + 0.5, py = y + 0.5;
        const w0 = ((x1 - px) * (y2 - py) - (x2 - px) * (y1 - py)) / area;
        const w1 = ((x2 - px) * (y0 - py) - (x0 - px) * (y2 - py)) / area;
        const w2 = 1 - w0 - w1;
        if (w0 >= -0.02 && w1 >= -0.02 && w2 >= -0.02) this.data[y * this.w + x] = c;
      }
    }
  }

  /** Polígono qualquer (pontos em ordem). */
  polygon(pts: [number, number][], c: number) {
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const px = x + 0.5, py = y + 0.5;
        let inside = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const [xi, yi] = pts[i];
          const [xj, yj] = pts[j];
          if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
        }
        if (inside) this.data[y * this.w + x] = c;
      }
    }
  }

  /** Troca uma cor por outra (ex.: versão dourada). */
  recolor(map: Record<number, number>) {
    this.data = this.data.map((c) => (c !== null && map[c] !== undefined ? map[c] : c));
  }

  /** Copia outro desenho pra dentro deste, deslocado. */
  blit(src: PixelArt, ox: number, oy: number) {
    for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
      const c = src.get(x, y);
      if (c !== null) this.set(x + ox, y + oy, c);
    }
  }

  /** Pixels crus (pra renderizar fora do Phaser, ex.: ferramentas de teste). */
  pixels() {
    return this.data;
  }

  clone() {
    const a = new PixelArt(this.w, this.h);
    a.data = [...this.data];
    return a;
  }

  /** Contorno de 1 pixel em volta de tudo que já foi desenhado. */
  outline(c: number) {
    const add: number[] = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.get(x, y) !== null) continue;
        if (this.get(x - 1, y) !== null || this.get(x + 1, y) !== null || this.get(x, y - 1) !== null || this.get(x, y + 1) !== null) {
          add.push(y * this.w + x);
        }
      }
    }
    for (const i of add) this.data[i] = c;
  }

  toTexture(scene: Phaser.Scene, key: string) {
    if (scene.textures.exists(key)) scene.textures.remove(key);
    const tex = scene.textures.createCanvas(key, this.w, this.h)!;
    const ctx = tex.getContext();
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const c = this.data[y * this.w + x];
        if (c === null) continue;
        ctx.fillStyle = `#${c.toString(16).padStart(6, '0')}`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    tex.refresh();
  }
}
