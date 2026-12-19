import Phaser from 'phaser';
import { FONT, H, W } from './ui';
import { sfx, setSfxEnabled, unlockAudio } from './audio';
import { loadSettings } from './settings';
import { Fighter } from './Fighter';
import { Scenery, Biome } from './Scenery';
import { monsterSkin } from './monsterSkin';
import { BATTLE, actionInterval, damage } from './battle';
import { addItem, count, fragmentDrop, fragmentKey, itemName } from './evolution';
import { Hunt, TUTORIAL, TUTORIAL_GIFT_WAVES, huntBiome, huntById, makeHuntWave, pickGift } from './hunts';
import {
  BEATS, BaseStats, ELEMENTS, Element, OwnedMonster, Species, elementMultiplier, faceKey, fullKey, gainXp, speciesById, statsAt, xpToNext,
} from './monsters';
import { Profile, addMonster, loadProfile, saveProfile, teamMonsters } from './profile';
import { GEAR_X } from './UIScene';

// =====================================================================
//  FARM — o time (até 3 monstros) luta sozinho numa hunt (src/hunts.ts):
//  10 lutas, a 10ª é o chefe, e a hunt recomeça até o jogador sair.
//  No tutorial, as lutas 5 e 10 dão monstros novos.
//  Regras e números em src/battle.ts; elementos em src/monsters.ts.
// =====================================================================

const GROUND_Y = 420;
const TEAM_X = [330, 235, 140]; // o 1º fica na frente
const WILD_X = [640, 735, 830];
const UNIT_H = 86; // altura da arte na tela
const SPEEDS = [1, 2, 4];

type Side = 'team' | 'wild';

interface Unit {
  side: Side;
  species: Species;
  owned?: OwnedMonster; // só no time
  level: number;
  boss: boolean;
  stats: BaseStats; // vida máxima, ataque, defesa, velocidade
  hp: number;
  energy: number;
  actTimer: number;
  skill2Cd: number;
  alive: boolean;
  fighter: Fighter;
  card?: TeamCard;
}

interface TeamCard {
  bg: Phaser.GameObjects.Rectangle;
  name: Phaser.GameObjects.Text;
  hpFill: Phaser.GameObjects.Rectangle;
  enFill: Phaser.GameObjects.Rectangle;
  xpFill: Phaser.GameObjects.Rectangle;
  ult: Phaser.GameObjects.Text;
  face: Phaser.GameObjects.Image;
}

export class FarmScene extends Phaser.Scene {
  private profile!: Profile;
  private scenery!: Scenery;
  private team: Unit[] = [];
  private wild: Unit[] = [];
  private hunt: Hunt = TUTORIAL;
  private wave = 1;
  private phase: 'fighting' | 'between' | 'wiped' = 'between';
  private clock = 0;
  private speed = 1;
  private autoUlt = true;
  private saveClock = 0;

  // HUD
  private stageText!: Phaser.GameObjects.Text;
  private biomeText!: Phaser.GameObjects.Text;
  private waveText!: Phaser.GameObjects.Text;
  private waveDots: Phaser.GameObjects.Arc[] = [];
  private goldText!: Phaser.GameObjects.Text;
  private fragText?: Phaser.GameObjects.Text;
  private fragsThisRun = 0;
  private speedBtns: Phaser.GameObjects.Text[] = [];
  private autoBtn!: Phaser.GameObjects.Text;

  constructor() {
    super('farm');
  }

  init(data: { hunt?: string }) {
    this.hunt = (data?.hunt && huntById(data.hunt)) || TUTORIAL;
    this.fragsThisRun = 0;
    this.fragText = undefined;
    this.team = [];
    this.wild = [];
    this.waveDots = [];
    this.speedBtns = [];
    this.phase = 'between';
    this.clock = 0;
    this.saveClock = 0;
  }

  create() {
    this.profile = loadProfile();
    this.wave = 1;
    setSfxEnabled(loadSettings().sfx);
    this.input.on('pointerdown', () => unlockAudio());
    this.cameras.main.fadeIn(250, 0, 0, 0);

    this.scenery = new Scenery(this, GROUND_Y);
    this.scenery.build(huntBiome(this.hunt) as Biome);

    this.buildHud();
    this.spawnTeam();
    this.setSpeed(1);
    this.refreshHud();
    this.time.delayedCall(400, () => this.startWave());
  }

  // ------------------------------------------------------------------
  //  Montagem
  // ------------------------------------------------------------------
  private makeUnit(side: Side, sp: Species, level: number, stats: BaseStats, x: number, boss = false, owned?: OwnedMonster): Unit {
    const h = boss ? UNIT_H * BATTLE.bossScale : UNIT_H;
    const short = sp.name.split(' ')[0];
    const f = new Fighter(this, x, GROUND_Y, 56, ELEMENTS[sp.element].color, side === 'team' ? 1 : -1, `${short} Nv${level}`, monsterSkin(this, sp, h, side === 'team'));
    f.root.setDepth(side === 'team' ? 10 + x / 100 : 10 + (W - x) / 100);
    f.maxHp = stats.hp;
    f.setHp(stats.hp);
    if (boss) f.addCrown();
    return {
      side, species: sp, owned, level, boss, stats, hp: stats.hp, energy: 0, alive: true, fighter: f,
      actTimer: actionInterval(stats.speed) * (0.3 + Math.random() * 0.5), skill2Cd: BATTLE.skill2Cooldown * 0.5,
    };
  }

  private spawnTeam() {
    teamMonsters(this.profile).forEach((m) => this.addTeamUnit(m));
    this.refreshCards();
  }

  private addTeamUnit(m: OwnedMonster) {
    const sp = speciesById(m.species);
    const i = this.team.length;
    if (!sp || i >= BATTLE.teamSize) return null;
    const u = this.makeUnit('team', sp, m.level, statsAt(sp, m.level), TEAM_X[i], false, m);
    u.card = this.makeCard(u, i);
    this.team.push(u);
    return u;
  }

  private get starterEl() {
    return this.profile.starter ? (speciesById(this.profile.starter)?.element ?? null) : null;
  }

  private startWave() {
    for (const u of this.wild) u.fighter.destroy();
    this.wild = makeHuntWave(this.hunt, this.wave, this.starterEl).map((w, i) => {
      const x = w.boss ? WILD_X[1] : WILD_X[i];
      const u = this.makeUnit('wild', w.species, w.level, w.stats, x + 320, w.boss);
      // entra andando pela direita
      this.tweens.add({ targets: u.fighter.root, x, duration: 650, ease: 'Quad.easeOut' });
      return u;
    });
    if (this.wild[0]?.boss) {
      sfx('boss');
      this.banner('CHEFE!', '#fca5a5');
    }
    this.time.delayedCall(650, () => {
      if (this.phase !== 'wiped') this.phase = 'fighting';
    });
    this.refreshHud();
  }

  // ------------------------------------------------------------------
  //  Loop
  // ------------------------------------------------------------------
  update(_t: number, deltaMs: number) {
    const dt = Math.min(0.1, deltaMs / 1000) * this.speed;
    this.clock += dt;
    this.scenery.update(dt);
    for (const u of [...this.team, ...this.wild]) if (u.alive) u.fighter.idle(this.clock + u.fighter.x * 0.01);

    this.saveClock += dt;
    if (this.saveClock > 10) {
      this.saveClock = 0;
      saveProfile(this.profile);
    }
    if (this.phase !== 'fighting') return;

    for (const u of [...this.team, ...this.wild]) {
      if (!u.alive) continue;
      u.skill2Cd -= dt;
      u.actTimer -= dt;
      if (u.actTimer <= 0) {
        u.actTimer = actionInterval(u.stats.speed);
        this.act(u);
        if (this.phase !== 'fighting') return;
      }
    }
  }

  private foes(u: Unit) {
    return (u.side === 'team' ? this.wild : this.team).filter((x) => x.alive);
  }
  private allies(u: Unit) {
    return (u.side === 'team' ? this.team : this.wild).filter((x) => x.alive);
  }

  /** Uma ação: ultimate (se cheia), habilidade 2 (se pronta) ou habilidade 1. */
  private act(u: Unit) {
    const foes = this.foes(u);
    if (!foes.length) return;
    const ultReady = u.energy >= BATTLE.energyMax;
    if (ultReady && (u.side === 'wild' || this.autoUlt)) {
      this.ultimate(u);
      return;
    }
    const sk2 = u.species.skills[1];
    if (u.skill2Cd <= 0) {
      if (sk2.heal) {
        const hurt = this.allies(u).sort((a, b) => a.hp / a.stats.hp - b.hp / b.stats.hp)[0];
        if (hurt && hurt.hp / hurt.stats.hp < 0.85) {
          u.skill2Cd = BATTLE.skill2Cooldown;
          this.heal(u, hurt, sk2.name);
          this.addEnergy(u, BATTLE.energyPerAction);
          return;
        }
      } else {
        u.skill2Cd = BATTLE.skill2Cooldown;
        this.strike(u, foes[0], BATTLE.skill2Mul, sk2.name);
        this.addEnergy(u, BATTLE.energyPerAction);
        return;
      }
    }
    this.strike(u, foes[0], BATTLE.skill1Mul);
    this.addEnergy(u, BATTLE.energyPerAction);
  }

  private strike(u: Unit, target: Unit, mul: number, skillName?: string) {
    u.fighter.lunge(u.side === 'team' ? 1 : -1);
    if (skillName) this.floatText(u.fighter.x, u.fighter.headY - 34, skillName, '#ffffff', 12);
    sfx(skillName ? 'crit' : 'hit');
    this.hit(u, target, mul);
  }

  private hit(u: Unit, target: Unit, mul: number) {
    if (!target.alive) return;
    const dmg = damage(u.stats.attack, mul, target.stats.defense, u.species.element, target.species.element);
    const eff = elementMultiplier(u.species.element, target.species.element);
    target.hp = Math.max(0, target.hp - dmg);
    target.fighter.setHp(target.hp);
    target.fighter.flash();
    this.spark(target.fighter.x, target.fighter.centerY, ELEMENTS[u.species.element].color);
    const color = eff > 1 ? '#fde047' : eff < 1 ? '#9ca3af' : '#ffffff';
    this.floatText(target.fighter.x, target.fighter.headY - 8, `${dmg}${eff > 1 ? '!' : ''}`, color, eff > 1 ? 20 : 16);
    if (eff > 1) this.floatText(target.fighter.x, target.fighter.headY + 12, 'Eficaz', '#fde047', 10);
    this.addEnergy(target, BATTLE.energyWhenHit);
    if (target.hp <= 0) this.kill(target);
  }

  private heal(u: Unit, target: Unit, skillName: string) {
    const amount = Math.round(u.stats.attack * BATTLE.healMul);
    target.hp = Math.min(target.stats.hp, target.hp + amount);
    target.fighter.setHp(target.hp);
    sfx('potion');
    this.floatText(u.fighter.x, u.fighter.headY - 34, skillName, '#86efac', 12);
    this.floatText(target.fighter.x, target.fighter.headY - 8, `+${amount}`, '#4ade80', 18);
    const glow = this.add.circle(target.fighter.x, target.fighter.centerY, 30, 0x4ade80, 0.4).setDepth(30);
    this.tweens.add({ targets: glow, scale: 1.8, alpha: 0, duration: 450, onComplete: () => glow.destroy() });
  }

  private ultimate(u: Unit) {
    u.energy = 0;
    this.refreshCards();
    const el = ELEMENTS[u.species.element];
    sfx('ultimate');
    this.cameras.main.shake(180, 0.006);
    this.floatText(u.fighter.x, u.fighter.headY - 40, u.species.ultimate.name, el.css, 16);
    u.fighter.lunge(u.side === 'team' ? 1 : -1);
    for (const f of this.foes(u)) {
      const burst = this.add.circle(f.fighter.x, f.fighter.centerY, 24, el.color, 0.75).setDepth(30);
      this.tweens.add({ targets: burst, scale: 3, alpha: 0, duration: 420, onComplete: () => burst.destroy() });
      this.hit(u, f, BATTLE.ultMul);
    }
  }

  private addEnergy(u: Unit, n: number) {
    if (!u.alive) return;
    u.energy = Math.min(BATTLE.energyMax, u.energy + n);
    if (u.card) this.refreshCards();
  }

  private kill(u: Unit) {
    u.alive = false;
    u.fighter.hideBars();
    u.fighter.lieDown(u.side === 'team' ? -1 : 1);
    this.tweens.add({ targets: u.fighter.root, alpha: 0, delay: 600, duration: 400 });
    sfx(u.side === 'team' ? 'dragonDeath' : 'splat');

    if (u.side === 'wild') this.reward(u);
    this.refreshCards();

    if (!this.wild.some((w) => w.alive)) this.waveCleared();
    else if (!this.team.some((t) => t.alive)) this.teamWiped();
  }

  /** Ouro pro jogador e XP pra cada monstro vivo do time. */
  private reward(w: Unit) {
    const mul = w.boss ? BATTLE.bossRewardMul : 1;
    const gold = BATTLE.goldPerKill(w.level) * mul;
    const xp = BATTLE.xpPerKill(w.level) * mul;
    this.profile.gold += gold;
    sfx('coin');
    this.floatText(w.fighter.x, w.fighter.headY - 30, `+${gold} ouro`, '#facc15', 12);
    // fragmentos do elemento da hunt
    if (this.hunt.element) {
      const n = fragmentDrop(this.hunt.tier) * (w.boss ? 2 : 1);
      if (n > 0) {
        const key = fragmentKey(this.hunt.element);
        addItem(this.profile.items, key, n);
        this.fragsThisRun += n;
        const icon = this.add.image(w.fighter.x - 40, w.fighter.headY - 48, key).setScale(1.6).setDepth(41);
        this.tweens.add({ targets: icon, y: icon.y - 26, alpha: 0, duration: 900, onComplete: () => icon.destroy() });
        this.floatText(w.fighter.x + 8, w.fighter.headY - 48, `+${n} ${itemName(key)}`, ELEMENTS[this.hunt.element].css, 11);
      }
    }
    for (const t of this.team) {
      if (!t.alive || !t.owned) continue;
      if (gainXp(t.owned, xp) > 0) this.levelUp(t);
    }
    this.refreshHud();
  }

  private levelUp(t: Unit) {
    const m = t.owned!;
    const next = statsAt(t.species, m.level);
    t.hp = Math.min(next.hp, t.hp + (next.hp - t.stats.hp) + Math.round(next.hp * 0.2));
    t.stats = next;
    t.level = m.level;
    t.fighter.maxHp = next.hp;
    t.fighter.setHp(t.hp);
    t.fighter.setName(`${t.species.name.split(' ')[0]} Nv${m.level}`);
    sfx('levelUp');
    this.floatText(t.fighter.x, t.fighter.headY - 30, 'Subiu de nível!', '#93c5fd', 13);
    saveProfile(this.profile);
  }

  // ------------------------------------------------------------------
  //  Fim de onda / fase / derrota
  // ------------------------------------------------------------------
  private waveCleared() {
    this.phase = 'between';
    // descanso entre lutas: recupera um pouco de vida
    for (const t of this.team) {
      if (!t.alive) continue;
      t.hp = Math.min(t.stats.hp, t.hp + Math.round(t.stats.hp * 0.2));
      t.fighter.setHp(t.hp);
    }
    this.refreshCards();
    const tutorial = this.hunt.tier === 0;
    const giftIdx = TUTORIAL_GIFT_WAVES.indexOf(this.wave);
    const gift = tutorial && giftIdx >= 0 && this.profile.tutorialGifts <= giftIdx;
    const last = this.wave >= BATTLE.wavesPerHunt;

    this.time.delayedCall(900, () => {
      if (gift) {
        this.giveMonster(() => (last ? this.huntCleared() : this.nextWave()));
        return;
      }
      if (last) this.huntCleared();
      else this.nextWave();
    });
  }

  private nextWave() {
    this.wave++;
    saveProfile(this.profile);
    this.startWave();
  }

  /** Venceu a luta 10: marca a hunt como vencida e recomeça (o tutorial termina aqui). */
  private huntCleared() {
    if (!this.profile.cleared.includes(this.hunt.id)) this.profile.cleared.push(this.hunt.id);
    if (this.hunt.tier === 0) {
      this.profile.tutorialDone = true;
      saveProfile(this.profile);
      this.showPopup(
        'Tutorial concluído!',
        'As hunts de todos os elementos (Nv 1–10)\nforam liberadas. Escolha onde caçar!',
        null,
        'Ver hunts ▶',
        () => this.leave(),
      );
      return;
    }
    this.banner('Hunt concluída! Recomeçando...', '#86efac');
    this.wave = 1;
    this.reviveTeam(0.5);
    saveProfile(this.profile);
    this.startWave();
  }

  /** Presente do tutorial: um monstro de outro elemento, que entra direto no time. */
  private giveMonster(then: () => void) {
    const sp = pickGift(this.profile.monsters.map((m) => m.species));
    this.profile.tutorialGifts++;
    if (!sp) {
      saveProfile(this.profile);
      then();
      return;
    }
    const m = addMonster(this.profile, sp.id);
    saveProfile(this.profile);
    sfx('levelUp');
    const inTeam = this.profile.team.includes(m.uid);
    this.showPopup(
      'Novo monstro!',
      `O Dr. Alvin mandou um reforço:\n${sp.name} (${ELEMENTS[sp.element].name})${inTeam ? '\nEle entrou no seu time!' : ''}`,
      sp,
      'Continuar ▶',
      () => {
        if (inTeam) {
          const u = this.addTeamUnit(m);
          if (u) {
            const x = u.fighter.root.x;
            u.fighter.root.x = -80;
            this.tweens.add({ targets: u.fighter.root, x, duration: 600, ease: 'Quad.easeOut' });
          }
          this.refreshCards();
        }
        then();
      },
    );
  }

  /** Janela no meio da tela (a luta fica parada enquanto ela está aberta). */
  private showPopup(title: string, body: string, sp: Species | null, button: string, onClose: () => void) {
    const d = 80;
    const box = this.add.container(0, 0).setDepth(d);
    box.add(this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.6).setInteractive());
    const pw = 420;
    const ph = sp ? 300 : 190;
    const top = H / 2 - ph / 2;
    box.add(this.add.rectangle(W / 2, H / 2, pw, ph, 0x0f172a).setStrokeStyle(3, sp ? ELEMENTS[sp.element].color : 0xf97316));
    box.add(this.add.text(W / 2, top + 26, title, { fontFamily: FONT, fontSize: '22px', color: '#fde047', fontStyle: 'bold' }).setOrigin(0.5));
    let y = top + 50;
    if (sp) {
      const art = this.add.image(W / 2, y + 60, fullKey(sp.id));
      art.setScale(Math.min(120 / art.height, 200 / art.width));
      art.setFlipX(!!sp.facesLeft);
      box.add(art);
      this.tweens.add({ targets: art, y: art.y - 6, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      y += 128;
    }
    box.add(this.add.text(W / 2, y + 6, body, { fontFamily: FONT, fontSize: '14px', color: '#ffffff', align: 'center', lineSpacing: 4 }).setOrigin(0.5, 0));
    const btn = this.add
      .text(W / 2, top + ph - 26, button, { fontFamily: FONT, fontSize: '15px', color: '#ffffff', fontStyle: 'bold', backgroundColor: '#c2410c', padding: { x: 14, y: 7 } })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    btn.on('pointerdown', () => {
      sfx('click');
      box.destroy();
      onClose();
    });
    box.add(btn);
    box.setAlpha(0);
    this.tweens.add({ targets: box, alpha: 1, duration: 200 });
  }

  private teamWiped() {
    this.phase = 'wiped';
    this.banner('Time derrotado...', '#fca5a5');
    this.time.delayedCall(2200, () => {
      // recomeça a hunt da luta 1
      this.wave = 1;
      saveProfile(this.profile);
      this.reviveTeam(1);
      this.phase = 'between';
      this.startWave();
    });
  }

  /** Levanta quem caiu e cura (fração da vida máxima, no mínimo). */
  private reviveTeam(minFrac: number) {
    for (const t of this.team) {
      if (!t.alive) {
        t.alive = true;
        t.fighter.standUp();
        t.fighter.root.setAlpha(1);
        t.fighter.showBars();
        t.hp = 0;
      }
      t.hp = Math.max(t.hp, Math.round(t.stats.hp * minFrac));
      t.fighter.setHp(t.hp);
      t.energy = Math.min(t.energy, BATTLE.energyMax);
    }
    this.refreshCards();
  }

  // ------------------------------------------------------------------
  //  HUD
  // ------------------------------------------------------------------
  private buildHud() {
    const d = 50;
    // fase e ondas
    this.add.rectangle(12, 10, 300, 78, 0x0b1220, 0.75).setOrigin(0).setStrokeStyle(2, 0xffffff, 0.12).setDepth(d);
    this.stageText = this.add.text(24, 16, '', { fontFamily: FONT, fontSize: '15px', color: '#ffffff', fontStyle: 'bold' }).setDepth(d);
    this.biomeText = this.add.text(24, 38, '', { fontFamily: FONT, fontSize: '11px', color: '#d1d5db' }).setDepth(d);
    this.waveText = this.add.text(24, 62, '', { fontFamily: FONT, fontSize: '11px', color: '#ffffff' }).setOrigin(0, 0.5).setDepth(d);
    if (this.hunt.element) {
      this.add.rectangle(12, 94, 300, 24, 0x0b1220, 0.75).setOrigin(0).setStrokeStyle(1, 0xffffff, 0.12).setDepth(d);
      this.add.image(28, 106, fragmentKey(this.hunt.element)).setScale(1.3).setDepth(d);
      this.fragText = this.add.text(42, 106, '', { fontFamily: FONT, fontSize: '11px', color: '#ffffff' }).setOrigin(0, 0.5).setDepth(d);
    }
    for (let i = 0; i < BATTLE.wavesPerHunt; i++) {
      this.waveDots.push(this.add.circle(128 + i * 17, 62, 5, 0x374151).setStrokeStyle(1, 0x000000).setDepth(d));
    }

    // ciclo de elementos (quem é forte contra quem)
    let x = W / 2 - 130;
    const y = 24;
    this.add.rectangle(W / 2, y, 290, 34, 0x0b1220, 0.75).setStrokeStyle(2, 0xffffff, 0.12).setDepth(d);
    const cycle: Element[] = ['fire'];
    while (cycle.length < 6) cycle.push(BEATS[cycle[cycle.length - 1]]);
    cycle.forEach((el, i) => {
      this.add.image(x, y, ELEMENTS[el].icon).setScale(1.6).setDepth(d);
      if (i < cycle.length - 1) this.add.text(x + 23, y, '>', { fontFamily: FONT, fontSize: '14px', color: '#9ca3af' }).setOrigin(0.5).setDepth(d);
      x += 46;
    });

    // ouro e voltar ao laboratório
    this.add.rectangle(GEAR_X - 202, 26, 110, 30, 0x0b1220, 0.85).setStrokeStyle(1, 0x374151).setDepth(d);
    this.add.image(GEAR_X - 244, 26, 'coin').setScale(2).setDepth(d);
    this.goldText = this.add.text(GEAR_X - 152, 26, '0', { fontFamily: FONT, fontSize: '14px', color: '#facc15' }).setOrigin(1, 0.5).setDepth(d);
    const exit = this.add
      .text(GEAR_X - 32, 26, 'Sair da hunt', { fontFamily: FONT, fontSize: '12px', color: '#ffffff', backgroundColor: '#7f1d1d', padding: { x: 8, y: 6 } })
      .setOrigin(1, 0.5)
      .setDepth(d)
      .setInteractive({ useHandCursor: true });
    exit.on('pointerdown', () => {
      sfx('click');
      this.leave();
    });

    // velocidade, ultimate automática e modo
    const by = 64;
    SPEEDS.forEach((s, i) => this.speedBtns.push(this.smallButton(W - 250 + i * 44, by, `${s}x`, () => this.setSpeed(s))));
    this.autoBtn = this.smallButton(W - 118, by, '', () => {
      this.autoUlt = !this.autoUlt;
      this.updateToggles();
    });
    this.updateToggles();
  }

  private smallButton(x: number, y: number, label: string, onClick: () => void) {
    const b = this.add
      .text(x, y, label, { fontFamily: FONT, fontSize: '12px', color: '#ffffff', backgroundColor: '#374151', padding: { x: 7, y: 4 } })
      .setDepth(51)
      .setInteractive({ useHandCursor: true });
    b.on('pointerdown', () => {
      sfx('click');
      onClick();
    });
    return b;
  }

  private updateToggles() {
    this.autoBtn.setText(`Ult auto: ${this.autoUlt ? 'sim' : 'não'}`).setBackgroundColor(this.autoUlt ? '#065f46' : '#374151');
  }

  private setSpeed(s: number) {
    this.speed = s;
    this.tweens.timeScale = s;
    this.time.timeScale = s;
    this.speedBtns.forEach((b, i) => b.setBackgroundColor(SPEEDS[i] === s ? '#c2410c' : '#374151'));
  }

  private refreshHud() {
    const h = this.hunt;
    this.stageText.setText(h.tier === 0 ? 'Tutorial' : `${h.name} · Nv ${h.min}–${h.max}`);
    if (h.element) this.biomeText.setText(`só monstros de ${ELEMENTS[h.element].name}`).setColor(ELEMENTS[h.element].css);
    else this.biomeText.setText(`monstro novo nas lutas ${TUTORIAL_GIFT_WAVES.join(' e ')}`).setColor('#fdba74');
    this.waveText.setText(`Luta ${this.wave}/${BATTLE.wavesPerHunt}`);
    this.waveDots.forEach((dot, i) => {
      const n = i + 1;
      const boss = n === BATTLE.wavesPerHunt;
      dot.setFillStyle(n < this.wave ? 0x4ade80 : n === this.wave ? (boss ? 0xef4444 : 0xfacc15) : boss ? 0x7f1d1d : 0x374151);
    });
    this.goldText.setText(String(this.profile.gold));
    if (this.fragText && this.hunt.element) {
      const have = count(this.profile.items, fragmentKey(this.hunt.element));
      this.fragText.setText(`Fragmentos: ${have}  (+${this.fragsThisRun} nesta hunt)`);
    }
  }

  /** Cartões do time embaixo: rosto, vida, energia (ultimate) e XP. Clique = solta a ultimate. */
  private makeCard(u: Unit, i: number): TeamCard {
    const x = 16 + i * 236;
    const y = 448;
    const d = 60;
    const el = ELEMENTS[u.species.element];
    const bg = this.add.rectangle(x, y, 226, 82, 0x0b1220, 0.88).setOrigin(0).setStrokeStyle(2, el.color).setDepth(d).setInteractive({ useHandCursor: true });
    this.add.rectangle(x + 8, y + 8, 52, 52, 0x1f2937).setOrigin(0).setDepth(d);
    const face = this.add.image(x + 34, y + 34, faceKey(u.species.id)).setDepth(d);
    face.setScale(50 / Math.max(face.width, face.height));
    this.add.image(x + 14, y + 14, el.icon).setScale(1.2).setDepth(d);
    const name = this.add.text(x + 68, y + 6, '', { fontFamily: FONT, fontSize: '12px', color: '#ffffff', fontStyle: 'bold' }).setDepth(d);
    const bar = (yy: number, color: number, label: string) => {
      this.add.text(x + 68, yy - 1, label, { fontFamily: FONT, fontSize: '9px', color: '#9ca3af' }).setDepth(d);
      this.add.rectangle(x + 92, yy, 124, 8, 0x1f2937).setOrigin(0).setDepth(d);
      return this.add.rectangle(x + 92, yy, 0, 8, color).setOrigin(0).setDepth(d);
    };
    const hpFill = bar(y + 26, 0x4ade80, 'VIDA');
    const enFill = bar(y + 40, 0xfacc15, 'ULT');
    const xpFill = bar(y + 54, 0x60a5fa, 'XP');
    const ult = this.add
      .text(x + 34, y + 70, 'ULT!', { fontFamily: FONT, fontSize: '10px', color: '#111827', backgroundColor: '#facc15', padding: { x: 4, y: 1 }, fontStyle: 'bold' })
      .setOrigin(0.5)
      .setDepth(d + 1)
      .setVisible(false);
    this.tweens.add({ targets: ult, scale: 1.15, duration: 350, yoyo: true, repeat: -1 });
    bg.on('pointerdown', () => {
      if (u.alive && u.energy >= BATTLE.energyMax && this.phase === 'fighting' && this.foes(u).length) this.ultimate(u);
    });
    return { bg, name, hpFill, enFill, xpFill, ult, face };
  }

  private refreshCards() {
    for (const u of this.team) {
      const c = u.card;
      if (!c) continue;
      const m = u.owned!;
      c.name.setText(`${u.species.name}  Nv${m.level}`);
      c.hpFill.width = 124 * (u.hp / u.stats.hp);
      c.hpFill.setFillStyle(u.hp / u.stats.hp > 0.5 ? 0x4ade80 : u.hp / u.stats.hp > 0.25 ? 0xfacc15 : 0xef4444);
      c.enFill.width = 124 * (u.energy / BATTLE.energyMax);
      c.xpFill.width = 124 * Math.min(1, m.xp / xpToNext(m.level));
      c.ult.setVisible(u.alive && u.energy >= BATTLE.energyMax);
      c.face.setAlpha(u.alive ? 1 : 0.3);
      c.bg.setAlpha(u.alive ? 1 : 0.6);
    }
  }

  // ------------------------------------------------------------------
  //  Efeitos
  // ------------------------------------------------------------------
  private floatText(x: number, y: number, text: string, color: string, size: number) {
    const t = this.add
      .text(x, y, text, { fontFamily: FONT, fontSize: `${size}px`, color, fontStyle: 'bold' })
      .setOrigin(0.5)
      .setStroke('#000000', 4)
      .setDepth(40);
    this.tweens.add({ targets: t, y: y - 26, alpha: 0, duration: 800, ease: 'Quad.easeOut', onComplete: () => t.destroy() });
  }

  private spark(x: number, y: number, color: number) {
    const c = this.add.circle(x, y, 10, color, 0.85).setDepth(30);
    this.tweens.add({ targets: c, scale: 2.4, alpha: 0, duration: 260, onComplete: () => c.destroy() });
  }

  private banner(text: string, color: string) {
    const t = this.add
      .text(W / 2, 190, text, { fontFamily: FONT, fontSize: '32px', color, fontStyle: 'bold' })
      .setOrigin(0.5)
      .setStroke('#000000', 6)
      .setDepth(70)
      .setScale(0.6)
      .setAlpha(0);
    this.tweens.add({ targets: t, scale: 1, alpha: 1, duration: 200, ease: 'Back.easeOut' });
    this.tweens.add({ targets: t, alpha: 0, delay: 1300, duration: 400, onComplete: () => t.destroy() });
  }

/** Volta pra tela de hunts. */
  private leave() {
    saveProfile(this.profile);
    this.phase = 'between';
    this.setSpeed(1);
    this.cameras.main.fadeOut(250, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('hunts', { hunt: this.hunt.id }));
  }
}
