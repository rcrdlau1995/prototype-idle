import Phaser from 'phaser';
import { PixelArt } from './pixel';

// =====================================================================
//  DRAGÃO — FORMA FINAL (v3), baseada na referência do usuário:
//  contorno escuro em CADA parte (asa, braço, perna, cabeça, placas),
//  cores chapadas com luz em cima/esquerda e sombra embaixo/direita.
//  Em pé, corpo em 3/4 e rosto de lado (1 olho). Uma asa grande e outra
//  menor escondida atrás. Rabo enrolado com faixa creme até a ponta e
//  fogo grande. Garras grandes.
// =====================================================================

const OUT = 0x2a1208;
const INK = 0x120808;
const WHITE = 0xffffff;
const FIRE_R = 0xff4a1f;
const FIRE_O = 0xffa53a;
const FIRE_Y = 0xffe590;
const MOUTH = 0x4a1410;
const TONGUE = 0xff7a9a;

const C = {
  main: 0xdb7a30,
  light: 0xf4a95c,
  shade: 0x9c4a1a,
  // partes "de longe" (mais escuras)
  main2: 0xb2602a,
  light2: 0xd88c4a,
  shade2: 0x7a3814,
  // placas (armadura de escama): marrom
  arm: 0x8a4a22,
  armLight: 0xc47a3c,
  armShade: 0x4e260f,
  cream: 0xfbe8c4,
  creamS: 0xdcb27c,
  tan: 0xcfa070,
  tanHi: 0xeccb9a,
  tanFar: 0x9c6c48,
  tanFarHi: 0xb98a5e,
  bone: 0x4a2210,
  horn: 0xf4e6c8,
  hornS: 0xb09468,
  claw: 0xf6ead2,
  clawS: 0xc9b58f,
  eye: 0xffe14a,
};

type Pose = 'walk1' | 'walk2' | 'attack' | 'cast' | 'dead';
export const FINAL_POSES: Pose[] = ['walk1', 'walk2', 'attack', 'cast', 'dead'];

// ---------------------------------------------------------------------
//  ferramentas
// ---------------------------------------------------------------------
/** Luz em cima/esquerda, sombra embaixo/direita, só nos pixels `main`. */
function bevel(p: PixelArt, main: number, light: number, shade: number) {
  const s = p.clone();
  for (let y = 0; y < p.h; y++) {
    for (let x = 0; x < p.w; x++) {
      if (s.get(x, y) !== main) continue;
      const up = s.get(x, y - 1) === null;
      const left = s.get(x - 1, y) === null;
      const down = s.get(x, y + 1) === null;
      const right = s.get(x + 1, y) === null;
      if (down || right) p.set(x, y, shade);
      else if (up || left) p.set(x, y, light);
      else if (s.get(x, y + 2) === null || s.get(x + 2, y) === null) p.set(x, y, shade);
    }
  }
}

/** Desenha uma parte do corpo numa folha separada, com contorno escuro próprio, e cola em cima. */
function part(a: PixelArt, draw: (p: PixelArt) => void, cols?: [number, number, number]) {
  const p = new PixelArt(a.w, a.h);
  draw(p);
  if (cols) bevel(p, cols[0], cols[1], cols[2]);
  p.outline(OUT);
  a.blit(p, 0, 0);
}

/** Linha grossa passando por vários pontos [x, y, raio]. */
function tube(p: PixelArt, pts: [number, number, number][], c: number, dx = 0, dy = 0, dr = 0) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0, r0] = pts[i];
    const [x1, y1, r1] = pts[i + 1];
    const n = Math.max(6, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5));
    for (let t = 0; t <= n; t++) {
      const k = t / n;
      const r = Math.max(0.5, r0 + (r1 - r0) * k + dr);
      p.ellipse(x0 + (x1 - x0) * k + dx, y0 + (y1 - y0) * k + dy, r, r, c);
    }
  }
}

function flame(a: PixelArt, cx: number, by: number, s: number, flick: boolean) {
  a.ellipse(cx, by + 0.4 * s, 2.4 * s, 1.4 * s, FIRE_R);
  if (flick) {
    a.triangle(cx - 2.4 * s, by + s, cx - 1 * s, by - 3 * s, cx + 0.4 * s, by + s, FIRE_R);
    a.triangle(cx - 0.4 * s, by + s, cx + 1.4 * s, by - 4 * s, cx + 2.6 * s, by + s, FIRE_R);
    a.triangle(cx - 1 * s, by + s, cx + 0.6 * s, by - 2.2 * s, cx + 1.8 * s, by + s, FIRE_O);
  } else {
    a.triangle(cx - 2.4 * s, by + s, cx - 0.4 * s, by - 4 * s, cx + 1 * s, by + s, FIRE_R);
    a.triangle(cx, by + s, cx + 2 * s, by - 2.6 * s, cx + 2.6 * s, by + s, FIRE_R);
    a.triangle(cx - 1.2 * s, by + s, cx, by - 2.6 * s, cx + 1.2 * s, by + s, FIRE_O);
  }
  a.ellipse(cx, by - 0.3 * s, 1.0 * s, 1.6 * s, FIRE_Y);
}

/** Garra grande apontando numa direção (ux, uy). */
function claw(p: PixelArt, x: number, y: number, ux: number, uy: number, len: number) {
  const px = -uy;
  const py = ux;
  p.triangle(x + px * 1.4, y + py * 1.4, x - px * 1.4, y - py * 1.4, x + ux * len, y + uy * len, C.claw);
  p.set(x + ux * (len - 1), y + uy * (len - 1), C.clawS);
}

/** Asa: osso do braço da raiz até o "pulso", dedos com membrana recortada. */
function wing(
  p: PixelArt,
  root: [number, number],
  wrist: [number, number],
  tips: [number, number][],
  back: [number, number],
  mem: number,
  memHi: number,
) {
  const pts: [number, number][] = [root, wrist];
  for (let i = 0; i < tips.length; i++) {
    pts.push(tips[i]);
    if (i < tips.length - 1) {
      const mx = (tips[i][0] + tips[i + 1][0]) / 2;
      const my = (tips[i][1] + tips[i + 1][1]) / 2;
      pts.push([mx + (wrist[0] - mx) * 0.4, my + (wrist[1] - my) * 0.4]);
    }
  }
  pts.push(back);
  p.polygon(pts, mem);
  // faixa clara perto de cada osso
  for (const t of tips) {
    const k = 0.62;
    p.line(wrist[0] + 1, wrist[1] + 2, wrist[0] + (t[0] - wrist[0]) * k + 1, wrist[1] + (t[1] - wrist[1]) * k + 1, memHi);
  }
  for (const t of tips) {
    p.line(wrist[0], wrist[1], t[0], t[1], C.bone);
  }
  for (let i = 0; i < 3; i++) p.line(root[0] + i, root[1], wrist[0] + i, wrist[1], C.bone);
  p.set(wrist[0] + 1, wrist[1] + 1, C.horn);
  // garra do pulso
  p.triangle(wrist[0] - 2, wrist[1] + 1, wrist[0] + 1, wrist[1] - 4, wrist[0] + 2, wrist[1] + 1, C.claw);
}

// ---------------------------------------------------------------------
//  cabeça (de lado, 1 olho) — mini-canvas, centro do crânio em (22,22)
// ---------------------------------------------------------------------
const HW = 56;
const HH = 38;
const HX = 22;
const HY = 22;

function headSide(pose: Pose): PixelArt {
  const h = new PixelArt(HW, HH);
  const dead = pose === 'dead';
  const open = pose === 'attack' || pose === 'cast' || dead;
  const jd = pose === 'cast' ? 5 : pose === 'attack' ? 4 : dead ? 2 : 0;
  const X = (x: number) => x + HX;
  const Y = (y: number) => y + HY;
  const poly = (p: PixelArt, pts: [number, number][], c: number) => p.polygon(pts.map(([x, y]) => [X(x), Y(y)] as [number, number]), c);
  const ell = (p: PixelArt, cx: number, cy: number, rx: number, ry: number, c: number) => p.ellipse(X(cx), Y(cy), rx, ry, c);
  const px = (p: PixelArt, x: number, y: number, c: number) => p.set(X(x), Y(y), c);
  const ln = (p: PixelArt, x0: number, y0: number, x1: number, y1: number, c: number) => p.line(X(x0), Y(y0), X(x1), Y(y1), c);

  // chifre de longe (fino, escuro) e chifre grande (curva pra trás e sobe)
  part(h, (p) => {
    tube(p, [[X(3), Y(-5), 1.5], [X(5), Y(-10), 1.1], [X(4.5), Y(-15), 0.6]], C.hornS);
  });
  part(h, (p) => {
    tube(p, [[X(-3), Y(-5), 3.0], [X(-9), Y(-6.5), 2.5], [X(-13), Y(-10), 1.8], [X(-13.5), Y(-15), 0.7]], C.horn);
    ln(p, -8, -5, -12, -9, C.hornS);
    ln(p, -10.5, -7.5, -13, -12, C.hornS);
  }, [C.horn, 0xffffff, C.hornS]);

  // interior da boca (aparece quando abre)
  if (open) {
    poly(h, [[2, 5], [16, 5], [16, 5 + jd], [3, 4 + jd * 0.5]], pose === 'cast' ? FIRE_O : MOUTH);
  }
  // mandíbula de baixo (com faixa creme por baixo)
  part(h, (p) => {
    poly(p, [[-1, 5], [16, 5 + jd], [15, 8 + jd], [7, 10 + jd * 0.7], [-2, 9]], C.main);
    ln(p, -1, 9, 7, 10 + jd * 0.7, C.cream);
    ln(p, 7, 10 + jd * 0.7, 15, 8 + jd, C.cream);
    ln(p, 0, 8, 7, 9 + jd * 0.7, C.cream);
    if (open && !dead) {
      for (let i = 0; i < 3; i++) {
        const tx = 4.5 + i * 3.8;
        const ty = 5 + (jd * (tx + 1)) / 17;
        px(p, tx, ty - 1, WHITE);
        px(p, tx, ty - 2, WHITE);
        px(p, tx + 1, ty - 1, C.clawS);
      }
    }
    if (dead) { px(p, 9, 8.5, TONGUE); px(p, 10, 8.5, TONGUE); px(p, 11, 9.5, TONGUE); px(p, 10, 9.5, TONGUE); }
  }, [C.main, C.light, C.shade]);

  // crânio + focinho
  part(h, (p) => {
    ell(p, 0, 0, 8, 7, C.main);
    poly(p, [[2, -4], [10, -3], [16, -0.5], [17, 3], [16, 5.5], [10, 6], [2, 6]], C.main);
    ell(p, 15, 1, 2.6, 2.6, C.main); // nariz
    // testa/brow
    ln(p, -4, -4.6, 5, -4, C.shade);
    px(p, 15, 0, INK); // narina
    px(p, 14, 0.5, INK);
    // boca fechada
    if (!open) {
      ln(p, 0, 5.6, 15, 5.2, C.shade);
      for (const tx of [7, 12]) {
        px(p, tx, 6.2, WHITE);
        px(p, tx, 7.2, WHITE);
        px(p, tx + 1, 6.2, C.clawS);
      }
    } else if (!dead) {
      for (let i = 0; i < 4; i++) {
        const tx = 4 + i * 3.4;
        px(p, tx, 6.4, WHITE);
        px(p, tx, 7.6, WHITE);
        px(p, tx + 1, 6.4, WHITE);
      }
    }
    // olho único (de lado)
    if (dead) {
      ln(p, 1.5, -3.2, 5.5, 0.6, INK);
      ln(p, 5.5, -3.2, 1.5, 0.6, INK);
    } else {
      p.rect(X(2), Y(-2.2), 4, 3, C.eye);
      p.rect(X(5), Y(-2.2), 1, 3, INK);
      px(p, 2, -2.2, WHITE);
      ln(p, 1, -3.4, 7, -2.4, C.shade); // sobrancelha sobre o olho
    }
    if (open) ln(p, 0, -4.6, 7, -2, INK);
    // escamas da bochecha
    px(p, -3, 1, C.shade); px(p, -2, 3.4, C.shade); px(p, -5, 3, C.shade); px(p, 0, -1, C.shade);
  }, [C.main, C.light, C.shade]);

  // espinhos da bochecha/nuca
  part(h, (p) => {
    poly(p, [[-6, 3], [-12, 6], [-5, 7.4]], C.arm);
    poly(p, [[-7, -1], [-13, 0.5], [-6.5, 2.4]], C.arm);
  });

  if (pose === 'cast') {
    // jato de fogo saindo da boca
    const fx = X(18);
    const fy = Y(6);
    h.ellipse(fx + 5, fy + 1, 5, 2.6, FIRE_R);
    h.triangle(fx, fy - 2, fx + 12, fy + 1, fx, fy + 5, FIRE_R);
    h.triangle(fx, fy - 1, fx + 9, fy + 1.5, fx, fy + 4, FIRE_O);
    h.triangle(fx, fy, fx + 5, fy + 1.5, fx, fy + 3, FIRE_Y);
  }
  return h;
}

// ---------------------------------------------------------------------
//  dragão completo
// ---------------------------------------------------------------------
const W = 66;
const H = 72;

function dragon(pose: Pose): PixelArt {
  if (pose === 'dead') return dragonDead();
  const a = new PixelArt(W, H);
  const walk2 = pose === 'walk2';
  const atk = pose === 'attack';
  const cast = pose === 'cast';
  const b = walk2 ? 1 : 0; // o corpo desce no passo
  const flick = walk2;
  const lx = walk2 ? 1.5 : 0; // perna de perto
  const fx = walk2 ? -1.5 : 0; // perna de longe
  const MAIN: [number, number, number] = [C.main, C.light, C.shade];
  const FAR: [number, number, number] = [C.main2, C.light2, C.shade2];
  const ARM: [number, number, number] = [C.arm, C.armLight, C.armShade];

  // ---- asas: a pequena fica escondida atrás da grande ----
  part(a, (p) => wing(p, [27, 33 + b], [22, 4 + b], [[12, 4 + b], [13, 14 + b], [18, 26 + b]], [28, 36 + b], C.tanFar, C.tanFarHi));
  part(a, (p) => wing(p, [23, 37 + b], [7, 7 + b], [[0, 16 + b], [0, 31 + b], [6, 45 + b]], [22, 48 + b], C.tan, C.tanHi));

  // ---- rabo: enrola pra cima, faixa creme (barriga) até a ponta, fogo grande ----
  const tail: [number, number, number][] = [[23, 58 + b, 5.2], [14, 66, 4.4], [7, 67.5, 3.4], [2.8, 63, 2.6], [2.6, 57, 2.0], [4.5, 52, 1.2]];
  part(a, (p) => {
    tube(p, tail, C.cream);
    tube(p, tail, C.main, 1.2, -1.2, -0.3);
  }, MAIN);
  // linhas de placas da barriga do rabo
  part(a, (p) => flame(p, 4.5, 52, 2.1, flick));

  // ---- perna de longe e braço de longe (mais escuros) ----
  part(a, (p) => {
    p.ellipse(35 + fx, 59, 6, 7.6, C.main2);
    tube(p, [[35 + fx, 62, 4.4], [36 + fx, 68, 3.2]], C.main2);
    p.ellipse(38 + fx, 68.6, 7.6, 2.2, C.main2);
    claw(p, 44 + fx, 67.4, 1, 0.1, 4);
    claw(p, 43 + fx, 69.2, 1, 0.3, 4);
    claw(p, 41 + fx, 70.4, 1, 0.5, 3.4);
  }, FAR);
  part(a, (p) => {
    const hand: [number, number] = atk ? [47, 45 + b] : [44, 50 + b];
    tube(p, [[36, 38 + b, 3.4], atk ? [43, 42 + b, 3.0] : [41, 45 + b, 3.0], [hand[0], hand[1], 2.7]], C.main2);
    p.ellipse(hand[0], hand[1], 3.2, 2.8, C.main2);
    claw(p, hand[0] + 2, hand[1] - 1, 1, 0, 4.4);
    claw(p, hand[0] + 1.6, hand[1] + 1, 0.9, 0.4, 4.4);
    claw(p, hand[0] + 0.5, hand[1] + 2.4, 0.6, 0.8, 4);
  }, FAR);

  // ---- tronco e bacia ----
  part(a, (p) => {
    p.ellipse(28, 42 + b, 11.6, 13, C.main);
    p.ellipse(28, 56 + b, 10, 6.2, C.main);
    // barriga/peito creme em placas
    for (let y = 26; y < 64; y++) {
      for (let x = 20; x < 42; x++) {
        if (p.get(x, y + b) !== C.main) continue;
        const dx = (x + 0.5 - 35) / 6.6;
        const dy = (y + 0.5 - 45) / 17;
        if (dx * dx + dy * dy <= 1) p.set(x, y + b, (y - 26) % 3 === 2 ? C.creamS : C.cream);
      }
    }
  }, MAIN);

  // ---- perna de perto ----
  part(a, (p) => {
    p.ellipse(22 + lx, 59, 7.2, 8, C.main);
    tube(p, [[21.5 + lx, 63, 4.8], [20 + lx, 68, 3.6]], C.main);
    p.ellipse(22 + lx, 68.6, 8.4, 2.3, C.main);
    claw(p, 30 + lx, 67.4, 1, 0.1, 4.4);
    claw(p, 29.4 + lx, 69.2, 1, 0.3, 4.4);
    claw(p, 27 + lx, 70.6, 1, 0.5, 3.6);
  }, MAIN);
  // greva de placas na canela
  part(a, (p) => p.ellipse(20.6 + lx, 63.5, 4.2, 2.3, C.arm), ARM);

  // ombro de longe: fica atrás do pescoço (só um pedacinho aparece)
  for (let i = 0; i < 2; i++) {
    part(a, (p) => p.ellipse(38.5, 38.5 + b - i * 2.2, 4.4 - i * 0.7, 2.6, C.arm), ARM);
  }

  // ---- pescoço: faixa creme na frente (garganta), espinhos atrás ----
  const neck: [number, number, number][] = [[31, 36 + b, 5.6], [34, 29 + b, 5], [37, 22 + b, 4.4]];
  part(a, (p) => {
    tube(p, neck, C.cream, 1.8, 0, 0);
    tube(p, neck, C.main, -0.8, 0, 0);
    for (let y = 14; y < 40; y += 3) for (let x = 24; x < 46; x++) if (p.get(x, y + b) === C.cream) p.set(x, y + b, C.creamS);
  }, MAIN);
  part(a, (p) => {
    p.triangle(30, 36 + b, 25, 31 + b, 29, 29 + b, C.arm);
    p.triangle(32.5, 30 + b, 28.5, 24 + b, 32, 24 + b, C.arm);
    p.triangle(35, 24 + b, 32, 18 + b, 35.5, 18.5 + b, C.arm);
  }, ARM);

  // ---- cabeça (de lado) ----
  a.blit(headSide(pose), 40 - HX, 17 + b + (atk ? 1 : 0) - HY);

  // ---- braço de perto (por cima do peito), manopla de placas, garras grandes ----
  const hand: [number, number] = atk ? [32, 48 + b] : cast ? [29, 50 + b] : [25, 56 + b];
  const elbow: [number, number] = atk ? [18, 47 + b] : cast ? [20, 48 + b] : [21.5, 48 + b];
  part(a, (p) => {
    tube(p, [[20, 40 + b, 3.8], [elbow[0], elbow[1], 3.4], [hand[0], hand[1], 3.0]], C.main);
    p.ellipse(hand[0], hand[1], 3.6, 3.2, C.main);
    const ux = atk ? 1 : 0.3;
    const uy = atk ? 0.15 : 0.95;
    claw(p, hand[0] + (atk ? 2 : -1.6), hand[1] + (atk ? -1.4 : 1.6), ux, uy, 5);
    claw(p, hand[0] + (atk ? 2 : 0.2), hand[1] + (atk ? 0.6 : 2.2), ux, uy, 5.4);
    claw(p, hand[0] + (atk ? 1 : 2), hand[1] + (atk ? 2.4 : 1.6), atk ? 0.9 : 0.55, atk ? 0.5 : 0.8, 4.6);
  }, MAIN);
  const gx = (elbow[0] + hand[0]) / 2;
  const gy = (elbow[1] + hand[1]) / 2;
  part(a, (p) => p.ellipse(gx, gy - (atk ? 0 : 1), atk ? 4.4 : 3, atk ? 2.8 : 3.4, C.arm), ARM);
  // ombreira de 2 placas (a de baixo maior)
  for (let i = 0; i < 2; i++) {
    part(a, (p) => p.ellipse(19, 40 + b - i * 2.6, 6 - i * 1.0, 3.2, C.arm), ARM);
  }

  return a;
}


// ---------------------------------------------------------------------
//  morto: caído de barriga no chão, cara x.x, língua de fora
// ---------------------------------------------------------------------
function dragonDead(): PixelArt {
  const DH = 34;
  const a = new PixelArt(W, DH);
  const MAIN: [number, number, number] = [C.main, C.light, C.shade];
  const FAR: [number, number, number] = [C.main2, C.light2, C.shade2];
  const ARM: [number, number, number] = [C.arm, C.armLight, C.armShade];

  // asa de trás, caída por cima das costas
  part(a, (p) => wing(p, [34, 22], [27, 8], [[16, 9], [11, 18], [17, 27]], [30, 27], C.tanFar, C.tanFarHi));
  // rabo esticado no chão, ponta enrolada com uma brasinha
  const tail: [number, number, number][] = [[22, 29, 4.2], [12, 31, 3.4], [5, 30, 2.6], [2.6, 25, 1.9], [3.6, 21, 1.1]];
  part(a, (p) => {
    tube(p, tail, C.cream);
    tube(p, tail, C.main, 0.9, -1.1, -0.3);
  }, MAIN);
  part(a, (p) => flame(p, 3.6, 21, 0.8, false));
  // perna de longe esticada pra trás
  part(a, (p) => {
    p.ellipse(25, 28, 5, 3.6, C.main2);
    tube(p, [[22, 29, 3.2], [13, 31, 2.6]], C.main2);
    p.ellipse(11, 31, 3.6, 2.4, C.main2);
    claw(p, 8.5, 29.6, -1, -0.1, 4);
    claw(p, 8, 31.4, -1, 0.1, 4);
    claw(p, 8.6, 32.8, -1, 0.3, 3.4);
  }, FAR);
  // tronco deitado
  part(a, (p) => {
    p.ellipse(31, 27, 14, 7, C.main);
    for (let x = 24; x < 46; x++) for (let y = 29; y < 34; y++) if (p.get(x, y) === C.main) p.set(x, y, (x % 3 === 0) ? C.creamS : C.cream);
  }, MAIN);
  // perna de perto esticada pra trás
  part(a, (p) => {
    p.ellipse(27, 30, 5.6, 3.8, C.main);
    tube(p, [[24, 31, 3.4], [14, 32.5, 2.8]], C.main);
    p.ellipse(12, 32.4, 3.6, 1.8, C.main);
    claw(p, 9.4, 31.4, -1, -0.1, 4);
    claw(p, 9, 33, -1, 0.2, 3.8);
  }, MAIN);
  // pescoço e cabeça caída
  const neck: [number, number, number][] = [[39, 25, 4.6], [43, 21, 4.2]];
  part(a, (p) => {
    tube(p, neck, C.cream, 0, 1.6);
    tube(p, neck, C.main, 0, -0.6);
  }, MAIN);
  // ombro
  part(a, (p) => p.ellipse(38, 22, 5, 2.8, C.arm), ARM);
  part(a, (p) => p.ellipse(38, 20, 4, 2.2, C.arm), ARM);
  a.blit(headSide('dead'), 49 - HX, 19 - HY);
  // braço esticado pra frente, no chão
  part(a, (p) => {
    tube(p, [[40, 28, 3.2], [50, 31, 2.8], [55, 32, 2.6]], C.main);
    p.ellipse(56, 32, 3.2, 2.6, C.main);
    claw(p, 58.4, 30.8, 1, 0, 4.6);
    claw(p, 58.4, 32.6, 1, 0.1, 4.6);
    claw(p, 57.4, 34, 0.8, 0.5, 3.6);
  }, MAIN);
  // fumacinha
  for (const [x, y] of [[44, 2], [46, 1], [43, 0]] as [number, number][]) a.set(x, y, 0x9ca3af);
  return a;
}

// =====================================================================
//  Texturas
// =====================================================================
export const OLD_VARIANTS: { id: string; draw: (p: Pose) => PixelArt }[] = [];
export const FINAL_VARIANTS: { id: string; draw: (p: Pose) => PixelArt }[] = [{ id: 'D', draw: dragon }];

export function createFinalTextures(scene: Phaser.Scene) {
  for (const v of FINAL_VARIANTS) for (const p of FINAL_POSES) v.draw(p).toTexture(scene, `final${v.id}-${p}`);
}
