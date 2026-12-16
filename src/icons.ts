import Phaser from 'phaser';

// Ícones desenhados com formas simples, centrados em (0,0), cabendo num quadrado de lado s.
export type IconKind = 'claw' | 'fireball' | 'flameClaw' | 'ultimate';

export function drawIcon(g: Phaser.GameObjects.Graphics, kind: IconKind, s: number) {
  g.clear();
  switch (kind) {
    case 'claw':
      drawClaw(g, s, 0xf3f4f6, 0x374151);
      break;
    case 'flameClaw':
      drawClaw(g, s, 0xff7a1a, 0x7c1d06, 0xffd166);
      break;
    case 'fireball':
      drawFireball(g, s);
      break;
    case 'ultimate':
      drawDragonHead(g, s);
      break;
  }
}

/**
 * Três rasgos de garra: cada um é uma lâmina curva, grossa no meio e
 * bem pontuda nas duas pontas, na diagonal (de cima/direita pra baixo/esquerda).
 */
function drawClaw(g: Phaser.GameObjects.Graphics, s: number, main: number, edge: number, core?: number) {
  for (let i = -1; i <= 1; i++) {
    const off = i * s * 0.2;
    const x0 = s * 0.3 + off;
    const y0 = -s * 0.42 + Math.abs(i) * s * 0.06;
    const x1 = -s * 0.3 + off;
    const y1 = s * 0.42 - Math.abs(i) * s * 0.04;
    slash(g, x0, y0, x1, y1, s * 0.09, s * 0.2, edge);
    slash(g, x0, y0, x1, y1, s * 0.09, s * 0.13, main);
    if (core !== undefined) slash(g, x0, y0, x1, y1, s * 0.09, s * 0.05, core);
  }
}

/** Uma lâmina afinando nas pontas (largura máx. no meio), levemente curva. */
function slash(g: Phaser.GameObjects.Graphics, x0: number, y0: number, x1: number, y1: number, bend: number, width: number, color: number) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  const nx = -dy / len;
  const ny = dx / len;
  const left: Phaser.Math.Vector2[] = [];
  const right: Phaser.Math.Vector2[] = [];
  const N = 14;
  for (let k = 0; k <= N; k++) {
    const t = k / N;
    const curve = bend * Math.sin(Math.PI * t);
    const px = x0 + dx * t + nx * curve;
    const py = y0 + dy * t + ny * curve;
    // mais grossa perto do começo (raiz da unha) e fina até a ponta
    const w = (width / 2) * Math.pow(Math.sin(Math.PI * t), 1.6) * (1.15 - 0.5 * t);
    left.push(new Phaser.Math.Vector2(px + nx * w, py + ny * w));
    right.push(new Phaser.Math.Vector2(px - nx * w, py - ny * w));
  }
  g.fillStyle(color, 1);
  g.fillPoints([...left, ...right.reverse()], true);
}

function drawFireball(g: Phaser.GameObjects.Graphics, s: number) {
  // cauda
  g.fillStyle(0xff4d1a, 1);
  g.fillTriangle(-s * 0.4, -s * 0.3, s * 0.05, -s * 0.18, -s * 0.05, s * 0.12);
  g.fillStyle(0xffa53a, 1);
  g.fillTriangle(-s * 0.32, s * 0.02, s * 0.0, -s * 0.06, s * 0.02, s * 0.18);
  // bola
  g.fillStyle(0xff7a1a, 1);
  g.fillCircle(s * 0.08, s * 0.06, s * 0.26);
  g.fillStyle(0xffd166, 1);
  g.fillCircle(s * 0.12, s * 0.04, s * 0.14);
}

function drawDragonHead(g: Phaser.GameObjects.Graphics, s: number) {
  // chamas atrás
  g.fillStyle(0xff4d1a, 1);
  g.fillTriangle(-s * 0.46, -s * 0.28, -s * 0.1, -s * 0.12, -s * 0.12, s * 0.16);
  g.fillStyle(0xffa53a, 1);
  g.fillTriangle(-s * 0.44, s * 0.24, -s * 0.12, -s * 0.04, -s * 0.06, s * 0.2);
  // cabeça (perfil olhando pra direita)
  g.fillStyle(0xff7a1a, 1);
  g.fillPoints(
    [
      new Phaser.Math.Vector2(-s * 0.16, -s * 0.24),
      new Phaser.Math.Vector2(s * 0.06, -s * 0.3),
      new Phaser.Math.Vector2(s * 0.14, -s * 0.18),
      new Phaser.Math.Vector2(s * 0.44, -s * 0.06),
      new Phaser.Math.Vector2(s * 0.42, s * 0.04),
      new Phaser.Math.Vector2(s * 0.16, s * 0.06),
      new Phaser.Math.Vector2(s * 0.38, s * 0.16),
      new Phaser.Math.Vector2(s * 0.12, s * 0.24),
      new Phaser.Math.Vector2(-s * 0.16, s * 0.2),
    ],
    true,
  );
  // chifre
  g.fillStyle(0xffd166, 1);
  g.fillTriangle(-s * 0.1, -s * 0.24, s * 0.02, -s * 0.28, -s * 0.2, -s * 0.42);
  // olho
  g.fillStyle(0x111111, 1);
  g.fillRect(s * 0.08, -s * 0.14, s * 0.08, s * 0.07);
}
