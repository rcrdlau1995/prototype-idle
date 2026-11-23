import Phaser from 'phaser';

import { Biome } from './biomes';
export { BIOMES, BIOME_NAMES, nextBiome } from './biomes';
export type { Biome } from './biomes';

type Obj = Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Transform;

const W = 960;
const H = 540;

/** Cenário com parallax. Tudo fica com depth negativo, atrás dos lutadores. */
export class Scenery {
  private objs: Phaser.GameObjects.GameObject[] = [];
  private scroll: { obj: Obj; factor: number }[] = [];
  private ambientTimer = 0;
  biome: Biome = 'forest';

  constructor(private scene: Phaser.Scene, private groundY: number) {}

  build(biome: Biome) {
    this.objs.forEach((o) => o.destroy());
    this.objs = [];
    this.scroll = [];
    this.biome = biome;
    ({ forest: this.forest, stone: this.stone, ice: this.ice, desert: this.desert, volcano: this.volcano })[biome].call(this);
  }

  scrollBy(dx: number) {
    const span = W + 280;
    for (const s of this.scroll) {
      s.obj.x -= dx * s.factor;
      if (s.obj.x < -260) s.obj.x += span;
    }
  }

  update(dt: number) {
    this.ambientTimer -= dt;
    if (this.ambientTimer > 0) return;
    const sc = this.scene;
    if (this.biome === 'ice') {
      this.ambientTimer = 0.06;
      const f = sc.add.rectangle(Phaser.Math.Between(0, W + 100), -6, 4, 4, 0xffffff, 0.9).setDepth(-1);
      sc.tweens.add({ targets: f, y: this.groundY + 10, x: f.x - 120, duration: 4000, onComplete: () => f.destroy() });
    } else if (this.biome === 'volcano') {
      this.ambientTimer = 0.12;
      const e = sc.add.rectangle(Phaser.Math.Between(0, W), this.groundY + 10, 4, 4, 0xff8a1a).setDepth(-1);
      sc.tweens.add({ targets: e, y: e.y - Phaser.Math.Between(150, 320), alpha: 0, duration: 2600, onComplete: () => e.destroy() });
    } else if (this.biome === 'stone') {
      this.ambientTimer = 0.35;
      const d = sc.add.rectangle(Phaser.Math.Between(0, W), -4, 3, 3, 0xb4b8c6, 0.8).setDepth(-1);
      sc.tweens.add({ targets: d, y: this.groundY + 14, x: d.x - 40, duration: 3500, onComplete: () => d.destroy() });
    } else if (this.biome === 'desert') {
      this.ambientTimer = 0.25;
      const d = sc.add.rectangle(W + 10, this.groundY - Phaser.Math.Between(5, 60), 6, 2, 0xf3d9a4, 0.6).setDepth(-1);
      sc.tweens.add({ targets: d, x: -20, duration: 3000, onComplete: () => d.destroy() });
    } else {
      this.ambientTimer = 0.5;
      const ff = sc.add.rectangle(Phaser.Math.Between(0, W), Phaser.Math.Between(280, this.groundY - 20), 3, 3, 0xfff59d, 0).setDepth(-1);
      sc.tweens.add({ targets: ff, alpha: 1, y: ff.y - 20, duration: 900, yoyo: true, onComplete: () => ff.destroy() });
    }
  }

  // ----------------------------------------------------------------
  private add<T extends Phaser.GameObjects.GameObject>(o: T, depth: number, factor?: number): T {
    (o as unknown as Phaser.GameObjects.Components.Depth).setDepth(depth);
    this.objs.push(o);
    if (factor !== undefined) this.scroll.push({ obj: o as unknown as Obj, factor });
    return o;
  }

  private sky(colors: number[]) {
    const bandH = this.groundY / colors.length;
    colors.forEach((c, i) => this.add(this.scene.add.rectangle(W / 2, bandH * i + bandH / 2, W, bandH + 1, c), -20));
  }

  private ground(base: number, strip: number) {
    const gy = this.groundY;
    this.add(this.scene.add.rectangle(W / 2, gy + (H - gy) / 2, W, H - gy, base), -12);
    this.add(this.scene.add.rectangle(W / 2, gy + 6, W, 12, strip), -12);
  }

  private groundBits(top: number, bottom: number) {
    for (let i = 0; i < 16; i++) {
      const x = i * 70 + 10;
      const o = i % 3 === 0
        ? this.scene.add.rectangle(x, this.groundY + 40 + (i % 2) * 30, 14, 8, bottom)
        : this.scene.add.rectangle(x, this.groundY - 3, 6, 8, top);
      this.add(o, -11, 1);
    }
  }

  private peaks(color: number, cap?: number) {
    for (let i = 0; i < 7; i++) {
      const x = i * 180;
      const h = 110 + ((i * 53) % 70);
      const c = this.scene.add.container(x, this.groundY);
      c.add(this.scene.add.triangle(0, 0, 0, 0, 120, -h, 240, 0, color).setOrigin(0, 0));
      if (cap !== undefined) c.add(this.scene.add.triangle(0, 0, 90, -h * 0.75, 120, -h, 150, -h * 0.75, cap).setOrigin(0, 0));
      this.add(c, -18, 0.15);
    }
  }

  // ---------------- biomas ----------------
  private forest() {
    const s = this.scene;
    this.sky([0x1e3a5f, 0x27497a, 0x335d94, 0x4373ad, 0x5a8cc4]);
    this.add(s.add.rectangle(560, 70, 36, 36, 0xfff3c4), -19);
    this.peaks(0x2b3f5c);
    for (let i = 0; i < 9; i++) {
      const t = s.add.container(i * 130 + 40, this.groundY);
      t.add(s.add.rectangle(0, -20, 14, 40, 0x5b3a1e));
      t.add(s.add.rectangle(0, -60, 54, 50, 0x2f6b3a).setStrokeStyle(2, 0x1d4426));
      t.add(s.add.rectangle(0, -92, 34, 24, 0x3a8048).setStrokeStyle(2, 0x1d4426));
      this.add(t, -15, 0.5);
    }
    this.ground(0x6b4a2b, 0x4d9a3d);
    this.groundBits(0x5fb84a, 0x8a6a4a);
  }

  private stone() {
    const s = this.scene;
    this.sky([0x3b3f55, 0x4a4f67, 0x5c6178, 0x71768b, 0x8a8ea1]);
    this.add(s.add.circle(600, 80, 26, 0xe5e1d3), -19);
    this.peaks(0x2f3347);
    this.peaks(0x40455c);
    for (let i = 0; i < 9; i++) {
      const t = s.add.container(i * 130 + 40, this.groundY);
      const h = 50 + ((i * 37) % 40);
      if (i % 3 === 1) {
        // pilar de pedra
        t.add(s.add.rectangle(0, -h / 2, 34, h, 0x7d8296).setStrokeStyle(2, 0x3a3e52));
        t.add(s.add.rectangle(-6, -h / 2, 8, h - 6, 0x969bb0));
        t.add(s.add.rectangle(0, -h - 3, 40, 8, 0x6a6f84).setStrokeStyle(2, 0x3a3e52));
      } else {
        // pedregulhos
        t.add(s.add.ellipse(0, -12, 54, 28, 0x80859a).setStrokeStyle(2, 0x3a3e52));
        t.add(s.add.ellipse(-8, -18, 22, 12, 0x9a9fb3));
        t.add(s.add.ellipse(26, -8, 24, 16, 0x6f7488).setStrokeStyle(2, 0x3a3e52));
      }
      this.add(t, -15, 0.5);
    }
    this.ground(0x5d6172, 0x8a8fa0);
    this.groundBits(0xa7acbd, 0x484c5d);
  }

  private ice() {
    const s = this.scene;
    this.sky([0x7fa7c9, 0x93b8d6, 0xa9c9e2, 0xc0daec, 0xd8eaf5]);
    this.add(s.add.circle(640, 80, 24, 0xfdfdf0), -19);
    this.peaks(0x8fa9c4, 0xffffff);
    for (let i = 0; i < 9; i++) {
      const t = s.add.container(i * 130 + 40, this.groundY);
      t.add(s.add.rectangle(0, -10, 10, 20, 0x5b3a1e));
      for (let k = 0; k < 3; k++) {
        const w = 60 - k * 14;
        const y = -18 - k * 26;
        t.add(s.add.triangle(0, y, -w / 2, 0, 0, -36, w / 2, 0, 0x1f5f5b).setOrigin(0, 0));
        t.add(s.add.triangle(0, y - 26, -w / 5, 0, 0, -10, w / 5, 0, 0xffffff).setOrigin(0, 0));
      }
      this.add(t, -15, 0.5);
    }
    this.ground(0xe8f1f8, 0xbfe3f5);
    this.groundBits(0xffffff, 0x9fd3ef);
  }

  private desert() {
    const s = this.scene;
    this.sky([0xf59e5b, 0xf7b267, 0xf8c779, 0xfad98f, 0xfbe7ad]);
    this.add(s.add.circle(720, 100, 42, 0xfff1b8), -19);
    for (let i = 0; i < 7; i++) {
      const dune = s.add.ellipse(i * 180, this.groundY + 10, 300, 120 + ((i * 37) % 50), 0xd9a45b);
      this.add(dune, -18, 0.15);
    }
    for (let i = 0; i < 9; i++) {
      const c = s.add.container(i * 130 + 40, this.groundY);
      if (i % 3 === 2) {
        c.add(s.add.rectangle(0, -10, 40, 20, 0xa0764a).setStrokeStyle(2, 0x6e4f2f));
      } else {
        c.add(s.add.rectangle(0, -36, 16, 72, 0x3f8f4a).setStrokeStyle(2, 0x2a6232));
        c.add(s.add.rectangle(-16, -44, 10, 8, 0x3f8f4a));
        c.add(s.add.rectangle(-20, -54, 8, 24, 0x3f8f4a).setStrokeStyle(2, 0x2a6232));
        c.add(s.add.rectangle(15, -34, 10, 8, 0x3f8f4a));
        c.add(s.add.rectangle(19, -42, 8, 20, 0x3f8f4a).setStrokeStyle(2, 0x2a6232));
      }
      this.add(c, -15, 0.5);
    }
    this.ground(0xe2b86b, 0xc99a4e);
    this.groundBits(0xb88a45, 0xcfa060);
  }

  private volcano() {
    const s = this.scene;
    this.sky([0x1a0b12, 0x2b0f16, 0x45131a, 0x67201c, 0x8a3420]);
    this.add(s.add.rectangle(560, 70, 34, 34, 0xff9a6a), -19);
    for (let i = 0; i < 4; i++) {
      const c = s.add.container(i * 330, this.groundY);
      const h = 200 + (i % 2) * 40;
      c.add(s.add.triangle(0, 0, 0, 0, 160, -h, 320, 0, 0x2a1d1d).setOrigin(0, 0));
      c.add(s.add.rectangle(160, -h + 10, 44, 18, 0xff6a00));
      c.add(s.add.triangle(0, 0, 142, -h + 18, 160, -h + 120, 176, -h + 18, 0xff8a1a).setOrigin(0, 0));
      this.add(c, -18, 0.15);
    }
    for (let i = 0; i < 9; i++) {
      const c = s.add.container(i * 130 + 40, this.groundY);
      c.add(s.add.rectangle(0, -22, 50, 44, 0x3a2626).setStrokeStyle(2, 0x1f1212));
      c.add(s.add.rectangle(-6, -24, 4, 30, 0xff6a00));
      c.add(s.add.rectangle(6, -14, 12, 3, 0xff6a00));
      this.add(c, -15, 0.5);
    }
    this.ground(0x2e2020, 0xff6a00);
    this.groundBits(0xff8a1a, 0x4a3434);
  }
}
