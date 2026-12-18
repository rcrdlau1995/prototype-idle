import Phaser from 'phaser';
import {
  AWAKENINGS, BOSS, BOSS_SPECIAL, DRAGON, GOLDEN_BOSS, SKILL_GAP, GOLDEN, MELEE_RANGE, MONSTER_WALK_SPEED, MONSTERS, MonsterDef, MonsterKind, PHASE, REVIVE,
  SKILLS, SLIME_GOO, UNIT_PX,
} from './config';
import { applyDefense, awakeningFor, dragonStats, DragonStats, monsterStats, xpToNext } from './balance';
import { Fighter } from './Fighter';
import { loadSave, SaveData, writeSave, clearSave } from './save';
import {
  Buffs, Equipped, Inventory, ItemId, ITEMS, NO_BONUS, QuickSlot, StatBonus, addItem, buyItem, countOf, defaultQuick, emptyEquipped, emptyInventory,
  equipRune, itemName, rollDrops, sanitizeInventory, sellItem, sellSlots, shouldAutoUse, takeItem, totalBonus, unequipRune,
} from './items';
import { CONSUMABLES, AUTO_USE, SHOP } from './config';
import { InventoryScreen } from './InventoryScreen';
import { CharacterScreen } from './CharacterScreen';
import { ShopScreen } from './ShopScreen';
import { QuickBar } from './QuickBar';
import { MapScreen } from './MapScreen';
import { CharacterId, CHARACTERS, Roster, characterById, emptyRoster, sanitizeCharacter, sanitizeRoster } from './characters';
import { DK_FILES, DK_FORMS, DK_FX, DkFx } from './art/darkDragon';
import { DIFFICULTIES } from './config';
import {
  Difficulty, Progress, StageChoice, isUnlocked, defaultChoice, emptyProgress, markCleared, monsterPower, sanitizeProgress, stageAt, stageLabel, stageRewardMul,
  stageRuneType, unlockAll, STAGES,
} from './stages';
import { defaultTalents, refreshUnlocks, TALENT_BY_ID, TalentId, Talents, upgradeCost, TALENTS } from './talents';
import { Biome, BIOME_NAMES, Scenery } from './Scenery';
import { SkillBar } from './SkillBar';
import { TalentScreen } from './TalentScreen';
import { drawIcon } from './icons';
import { Skin } from './Fighter';
import { createAllTextures } from './art';
import { sfx, setSfxEnabled, unlockAudio, SfxName } from './audio';
import { loadSettings, saveSettings } from './settings';
import { BestiaryScreen, SettingsPanel } from './Menus';
import { Bestiary, emptyBestiary } from './bestiary';
import { loadProfile } from './profile';
import { Species, fullKey, speciesById } from './monsters';

const W = 960;
const H = 540;
const GROUND_Y = 420;
const DRAGON_X = 250;
const SPAWN_X = W + 60;

type State = 'walking' | 'fighting' | 'monsterDying' | 'dead';
type ProjectileKind = 'fireball' | 'bone' | 'trident' | 'goo' | 'dragonHead';
type HitKind = 'basic' | 'crit' | 'skill' | 'burn' | 'ultimate';
type Movable = Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Transform;

interface Projectile {
  obj: Movable;
  kind: ProjectileKind;
  fromDragon: boolean;
  damage: number;
  target: Fighter;
  sx: number;
  sy: number;
  t: number;
  duration: number;
  trailTimer: number;
  endX?: number; // ultimate: vai até o fim da tela
  hitTargets?: Set<Fighter>; // ultimate: quem já levou dano
  fx?: DkFx; // arte própria do personagem (uma imagem só, sem trocar de quadro)
  base?: number; // escala base da arte própria
}

export class GameScene extends Phaser.Scene {
  // progresso
  private level = 1;
  private xp = 0;
  private gold = 0;
  private progress: Progress = emptyProgress();
  private choice: StageChoice = defaultChoice();
  private phaseKills = 0; // monstros mortos no estágio atual (0…9)
  private totalKills = 0;
  private deaths = 0;
  private talents: Talents = defaultTalents();
  private biome: Biome = 'forest';

  // mundo
  private state: State = 'walking';
  private stats!: DragonStats;
  private dragon!: Fighter;
  private monster: Fighter | null = null;
  private monsterDef: MonsterDef | null = null;
  private monsterBoss = false;
  private monsterGolden = false;
  private projectiles: Projectile[] = [];
  private scenery!: Scenery;
  private slowRemaining = 0;
  private puddle: Phaser.GameObjects.Image | null = null;
  private slowText!: Phaser.GameObjects.Text;
  private aura: Phaser.GameObjects.Arc | null = null;
  private auraTimer = 0;
  private walkClock = 0;
  private bestiary: Bestiary = emptyBestiary();
  private bestiaryScreen!: BestiaryScreen;
  private inv: Inventory = emptyInventory();
  private equipped: Equipped = emptyEquipped();
  private quick: QuickSlot[] = defaultQuick();
  private buffs: Buffs = { fury: 0, speed: 0 };
  private bonus: StatBonus = NO_BONUS;
  private autoClock = 0;
  private mapScreen!: MapScreen;
  private character: CharacterId = 'ember';
  private starter: Species | null = null; // monstro inicial do laboratório (substitui a arte do dragão)
  private form = 0; // forma atual (0 bebê, 1 e 2 despertares)
  private roster: Roster = emptyRoster(); // nível, XP e runas de cada personagem (o ativo fica em level/xp/equipped)
  private autoAdvance = false; // false = repete o estágio; true = avança sozinho
  private modeButton!: Phaser.GameObjects.Text;
  private inventoryScreen!: InventoryScreen;
  private characterScreen!: CharacterScreen;
  private shopScreen!: ShopScreen;
  private quickBar!: QuickBar;
  private settingsPanel!: SettingsPanel;
  private fightClock = 0;
  private burn: { ticks: number; timer: number; dmg: number } | null = null;
  private dragonBurn: { ticks: number; timer: number; dmg: number } | null = null; // fogo rosa no dragão
  private dragonGap = 0; // intervalo entre habilidades do dragão
  private monsterGap = 0; // intervalo entre habilidades do monstro
  private bossFightTime = 0;
  private bossSpecialCd = 0;
  private sparkleTimer = 0;

  // recargas do dragão (segundos restantes)
  private cdFireball = 0;
  private cdFlameClaw = 0;
  private cdUltimate = 0;

  // velocidade do jogo
  private speed = 1;
  private speedButtons: Phaser.GameObjects.Text[] = [];
  private saveClock = 0;

  // HUD
  private levelText!: Phaser.GameObjects.Text;
  private statsText!: Phaser.GameObjects.Text;
  private xpFill!: Phaser.GameObjects.Rectangle;
  private xpText!: Phaser.GameObjects.Text;
  private goldText!: Phaser.GameObjects.Text;
  private phaseText!: Phaser.GameObjects.Text;
  private diffText!: Phaser.GameObjects.Text;
  private killsText!: Phaser.GameObjects.Text;
  private skillBar!: SkillBar;
  private talentScreen!: TalentScreen;
  private talentButton!: Phaser.GameObjects.Text;

  // tela de morte
  private deathPanel!: Phaser.GameObjects.Container;
  private deathCountdown!: Phaser.GameObjects.Text;
  private reviveButton!: Phaser.GameObjects.Text;
  private deathTimer = 0;

  constructor() {
    super('game');
  }

  // zera tudo (scene.restart reaproveita a mesma instância)
  init() {
    this.level = 1;
    this.xp = 0;
    this.gold = 0;
    this.progress = emptyProgress();
    this.choice = defaultChoice();
    this.autoAdvance = false;
    this.phaseKills = 0;
    this.totalKills = 0;
    this.deaths = 0;
    this.talents = defaultTalents();
    this.biome = 'forest';
    this.state = 'walking';
    this.monster = null;
    this.monsterDef = null;
    this.projectiles = [];
    this.slowRemaining = 0;
    this.puddle = null;
    this.aura = null;
    this.burn = null;
    this.speedButtons = [];
    this.saveClock = 0;
    this.cdFireball = 0;
    this.cdFlameClaw = 0;
    this.cdUltimate = 0;
    this.recovering = false;
    this.bestiary = emptyBestiary();
    this.inv = emptyInventory();
    this.equipped = emptyEquipped();
    this.roster = emptyRoster();
    this.quick = defaultQuick();
    this.buffs = { fury: 0, speed: 0 };
    this.bonus = NO_BONUS;
    this.autoClock = 0;
  }

  private recovering = false;

  preload() {
    for (const [key, url] of DK_FILES) if (!this.textures.exists(key)) this.load.image(key, url);
  }

  create() {
    const prof = loadProfile();
    this.starter = prof.starter ? speciesById(prof.starter) ?? null : null;
    const saved = loadSave();
    if (saved) {
      this.gold = saved.gold;
      const sp = sanitizeProgress({ ...(saved.progress as object | undefined), ...(saved.stage as object | undefined) });
      this.progress = sp.progress;
      this.character = sanitizeCharacter(saved.character);
      this.autoAdvance = saved.autoAdvance === true;
      this.choice = sp.choice;
      this.totalKills = saved.totalKills;
      this.deaths = saved.deaths;
      if (saved.talents) for (const d of TALENTS) this.talents[d.id] = Math.max(this.talents[d.id], saved.talents[d.id] ?? 0);
      const legacyEq = (saved.inv as { equipped?: unknown } | undefined)?.equipped;
      this.roster = sanitizeRoster(saved.chars, { level: saved.level, xp: saved.xp, equipped: legacyEq, active: this.character });
      if (saved.inv) {
        const r = sanitizeInventory(saved.inv);
        this.inv = r.inv;
        this.quick = r.quick;
      }
      this.loadCharState(this.character);
      if (saved.bestiary) for (const k of Object.keys(this.bestiary) as MonsterKind[]) Object.assign(this.bestiary[k], saved.bestiary[k] ?? {});
    }
    refreshUnlocks(this.talents, this.level);
    this.biome = stageAt(this.choice.index).biome as Biome;

    createAllTextures(this);
    const settings = loadSettings();
    setSfxEnabled(settings.sfx);
    this.input.on('pointerdown', () => unlockAudio());
    this.scenery = new Scenery(this, GROUND_Y);
    this.scenery.build(this.biome);

    this.dragon = new Fighter(this, DRAGON_X, GROUND_Y, DRAGON.size, DRAGON.color, 1, this.displayName(), this.skinFor(0));
    this.applyDragonStats(true);
    this.applyAwakening(false);

    this.slowText = this.add
      .text(DRAGON_X, GROUND_Y + 22, 'LENTO', { fontFamily: 'monospace', fontSize: '12px', color: '#bef264' })
      .setOrigin(0.5)
      .setStroke('#000000', 3)
      .setVisible(false)
      .setDepth(20);

    this.buildHud();
    this.buildDeathPanel();
    this.talentScreen = new TalentScreen(this, {
      getTalents: () => this.talents,
      getGold: () => this.gold,
      getDragonLevel: () => this.level,
      upgrade: (id) => this.upgradeTalent(id),
      addGold: (n) => {
        this.gold += n;
        this.refreshHud();
      },
    });
    this.input.keyboard?.on('keydown-T', () => this.talentScreen.toggle());
    this.bestiaryScreen = new BestiaryScreen(this, () => this.bestiary);
    this.input.keyboard?.on('keydown-B', () => this.bestiaryScreen.toggle());
    this.settingsPanel = new SettingsPanel(this, settings, (st) => {
      saveSettings(st);
      setSfxEnabled(st.sfx);
    });
    this.mapScreen = new MapScreen(this, {
      progress: () => this.progress,
      current: () => this.choice,
      level: () => this.level,
      select: (i, d) => this.selectStage(i, d),
      autoAdvance: () => this.autoAdvance,
      toggleAuto: () => this.toggleAutoAdvance(),
    });
    this.input.keyboard?.on('keydown-M', () => this.openOnly(this.mapScreen));
    this.buildItemSystem();
    this.iconButton(W - 36, 122, 'icon-gear', 'Configurações', () => this.settingsPanel.toggleOpen());
    this.iconButton(W - 88, 122, 'icon-book', 'Bestiário (B)', () => this.bestiaryScreen.toggle());
    this.iconButton(W - 140, 122, 'icon-shop', 'Loja (L)', () => this.openOnly(this.shopScreen));
    this.iconButton(W - 192, 122, 'icon-hero', 'Personagem (C)', () => this.openOnly(this.characterScreen));
    this.iconButton(W - 244, 122, 'icon-chest', 'Inventário (I)', () => this.openOnly(this.inventoryScreen));
    this.iconButton(W - 296, 122, 'icon-map', 'Mapa (M)', () => this.openOnly(this.mapScreen));
    this.iconButton(W - 348, 122, 'icon-home', 'Laboratório', () => this.backToLab());

    this.spawnMonster();
    this.refreshHud();
    if (this.registry.get('recovered')) {
      this.registry.set('recovered', false);
      this.banner('Recuperado de um erro', '#a5f3fc');
    }
  }

  /** Salva a jornada e volta pro laboratório (menu principal). */
  private backToLab() {
    writeSave(this.snapshot());
    this.setSpeed(1);
    this.cameras.main.fadeOut(250, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('lab'));
  }

  /** Se algo der erro: salva, e recarrega a cena na mesma fase (o save guarda a fase). */
  recover(err: unknown) {
    if (this.recovering) return;
    this.recovering = true;
    console.error('[Dragon Idle] erro, recuperando:', err);
    try {
      writeSave(this.snapshot());
    } catch {
      /* usa o último save bom */
    }
    this.registry.set('recovered', true);
    setTimeout(() => this.scene.restart(), 0);
  }

  // ------------------------------------------------------------------
  //  HUD
  // ------------------------------------------------------------------
  private buildHud() {
    const font = { fontFamily: 'monospace', color: '#ffffff' };
    const panel = this.add.rectangle(12, 12, 300, 146, 0x000000, 0.5).setOrigin(0).setDepth(50);
    panel.setStrokeStyle(2, 0xffffff, 0.15);

    this.levelText = this.add.text(24, 20, '', { ...font, fontSize: '18px' }).setDepth(51);
    this.statsText = this.add.text(24, 44, '', { ...font, fontSize: '12px', color: '#d4d4d8' }).setDepth(51);

    this.add.rectangle(24, 64, 276, 14, 0x1f2937).setOrigin(0).setDepth(51);
    this.xpFill = this.add.rectangle(24, 64, 0, 14, 0x60a5fa).setOrigin(0).setDepth(52);
    this.xpText = this.add.text(162, 71, '', { ...font, fontSize: '11px' }).setOrigin(0.5).setDepth(53);

    this.quickBar = new QuickBar(this, 14, 166, 51, (i) => this.useQuick(i, true), (i) => this.toggleQuickAuto(i));
    this.input.mouse?.disableContextMenu();
    this.skillBar = new SkillBar(this, 24, 88, 51);
    this.updateSkillIcons();

    const rp = this.add.rectangle(W - 212, 12, 200, 92, 0x000000, 0.5).setOrigin(0).setDepth(50);
    rp.setStrokeStyle(2, 0xffffff, 0.15);
    this.goldText = this.add.text(W - 24, 20, '', { ...font, fontSize: '16px', color: '#facc15' }).setOrigin(1, 0).setDepth(51);
    this.phaseText = this.add.text(W - 24, 42, '', { ...font, fontSize: '15px' }).setOrigin(1, 0).setDepth(51);
    this.diffText = this.add.text(W - 24, 61, '', { ...font, fontSize: '12px', color: '#fcd34d' }).setOrigin(1, 0).setDepth(51);
    this.killsText = this.add.text(W - 24, 78, '', { ...font, fontSize: '12px', color: '#d4d4d8' }).setOrigin(1, 0).setDepth(51);

    // modo ao vencer o chefe: repetir ou avançar
    this.modeButton = this.add
      .text(W - 14, 150, '', { fontFamily: 'monospace', fontSize: '11px', color: '#ffffff', backgroundColor: '#374151', padding: { x: 6, y: 3 } })
      .setOrigin(1, 0)
      .setDepth(51)
      .setInteractive({ useHandCursor: true });
    this.modeButton.on('pointerdown', () => this.toggleAutoAdvance());
    this.updateModeButton();

    // talentos
    this.talentButton = this.makeButton(16, H - 86, 'Talentos (T)', () => this.talentScreen.toggle(), '#b45309');

    // velocidade
    this.add.text(16, H - 40, 'Velocidade:', { ...font, fontSize: '14px' }).setDepth(51);
    [1, 2, 5, 10].forEach((s, i) => {
      this.speedButtons.push(this.makeButton(118 + i * 54, H - 44, `${s}x`, () => this.setSpeed(s)));
    });
    this.setSpeed(1);

    // testes
    this.makeButton(W - 330, H - 84, 'Liberar mapa', () => this.debugUnlock());
    this.makeButton(W - 214, H - 84, 'Ir ao chefe', () => this.debugBoss());
    this.makeButton(W - 100, H - 84, '+100 ouro', () => {
      this.gold += 100;
      this.refreshHud();
    }, '#065f46');
    this.makeButton(W - 330, H - 44, '+1 nível', () => this.debugLevels(1));
    this.makeButton(W - 230, H - 44, '+10 níveis', () => this.debugLevels(10));
    let armed = false;
    const reset = this.makeButton(W - 112, H - 44, 'Resetar', () => {
      if (!armed) {
        armed = true;
        reset.setText('Certeza?');
        this.time.delayedCall(2000 * this.speed, () => {
          armed = false;
          reset.setText('Resetar');
        });
        return;
      }
      clearSave();
      this.scene.restart();
    });
  }

  private makeButton(x: number, y: number, label: string, onClick: () => void, bg = '#374151') {
    const b = this.add
      .text(x, y, label, { fontFamily: 'monospace', fontSize: '14px', color: '#ffffff', backgroundColor: bg, padding: { x: 8, y: 6 } })
      .setDepth(51)
      .setInteractive({ useHandCursor: true });
    b.on('pointerdown', onClick);
    b.on('pointerover', () => b.setAlpha(0.8));
    b.on('pointerout', () => b.setAlpha(1));
    return b;
  }

  private iconButton(x: number, y: number, key: string, hint: string, onClick: () => void) {
    const bg = this.add.rectangle(x, y, 44, 44, 0x111827, 0.85).setStrokeStyle(2, 0x4b5563).setDepth(51).setInteractive({ useHandCursor: true });
    this.add.image(x, y, key).setScale(2.5).setDepth(52);
    const tip = this.add
      .text(x, y + 30, hint, { fontFamily: 'monospace', fontSize: '11px', color: '#ffffff', backgroundColor: '#111827', padding: { x: 4, y: 2 } })
      .setOrigin(0.5, 0)
      .setDepth(53)
      .setVisible(false);
    bg.on('pointerdown', () => {
      sfx('click');
      onClick();
    });
    bg.on('pointerover', () => tip.setVisible(true));
    bg.on('pointerout', () => tip.setVisible(false));
  }

  private setSpeed(s: number) {
    this.speed = s;
    this.tweens.timeScale = s;
    this.time.timeScale = s;
    this.speedButtons.forEach((b, i) => b.setBackgroundColor([1, 2, 5, 10][i] === s ? '#b45309' : '#374151'));
  }

  private updateSkillIcons() {
    const fx = this.charFx();
    this.skillBar.setIcon(0, 'claw', fx?.claw.key);
    this.skillBar.setIcon(1, 'fireball', fx?.fire.key);
    this.skillBar.setIcon(2, this.stats.hasFlameClaw ? 'flameClaw' : null, fx?.claw.key);
    this.skillBar.setIcon(3, this.stats.hasUltimate ? 'ultimate' : null, fx?.head.key);
  }

  /** Arte do lutador: o monstro inicial (se tiver) ou o dragão na forma atual. */
  private skinFor(form: number): Skin {
    return this.starter ? starterSkin(this, this.starter) : dragonSkin(this.character, form);
  }

  private displayName() {
    return this.starter?.name ?? characterById(this.character).name;
  }

  /** Efeitos de skill desenhados pro personagem (null = usa os padrão do Dragão Brasa). */
  private charFx() {
    return this.character === 'shade' && !this.starter ? DK_FX[Math.min(2, this.form)] : null;
  }

  /** Mostra um efeito de garrada em cima do monstro (Dragão Sombrio). */
  private clawSlash(m: Fighter, size: number, ms: number) {
    const fx = this.charFx();
    if (!fx) return;
    const k = this.dragon.pixelSize * size;
    // brilha (soma luz) e só apaga no fim, pra dar tempo de ver o golpe
    const half = (fx.claw.h * k) / 2;
    const y = Math.min(m.centerY, GROUND_Y + 6 - half); // não afunda no chão
    const img = this.add.image(m.x - 6, y, fx.claw.key).setDepth(35).setScale(k * 0.8).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: img, scale: k, x: img.x + 10, duration: ms, ease: 'Quad.easeOut' });
    this.tweens.add({ targets: img, alpha: 0, duration: ms, ease: 'Cubic.easeIn', onComplete: () => img.destroy() });
  }

  private refreshHud() {
    const st = this.stats;
    const aw = awakeningFor(this.level);
    this.levelText.setText(`${this.displayName().split(' ')[0]}  Nv ${this.level}${aw ? '  ★'.repeat(AWAKENINGS.indexOf(aw) + 1) : ''}`);
    this.statsText.setText(`Vida ${st.maxHp}  Ataque ${st.attack}  Defesa ${st.defense}`);
    const need = xpToNext(this.level);
    this.xpFill.width = 276 * Math.min(1, this.xp / need);
    this.xpText.setText(`XP ${this.xp}/${need}`);
    this.goldText.setText(`Ouro: ${this.gold}`);
    this.phaseText.setText(`${stageAt(this.choice.index).id} ${BIOME_NAMES[this.biome]}`);
    this.diffText.setText('★'.repeat(this.choice.difficulty) + '☆'.repeat(3 - this.choice.difficulty) + '  ' + DIFFICULTIES[this.choice.difficulty - 1].name);
    const n = Math.min(this.phaseKills + 1, PHASE.monstersPerPhase);
    this.killsText.setText(n === PHASE.monstersPerPhase ? `Monstro ${n}/${n} · CHEFE` : `Monstro ${n}/${PHASE.monstersPerPhase}`);
    const canBuy = TALENTS.some((d) => {
      const c = upgradeCost(this.talents[d.id]);
      return c !== null && this.gold >= c;
    });
    this.talentButton.setText(canBuy ? 'Talentos (T) ●' : 'Talentos (T)');
    this.talentScreen?.refresh();
  }

  // ------------------------------------------------------------------
  //  Dragão: stats, nível, despertar, talentos
  // ------------------------------------------------------------------
  private applyDragonStats(fullHeal: boolean) {
    const oldMax = this.dragon.maxHp;
    this.bonus = totalBonus(this.equipped, this.buffs);
    this.stats = dragonStats(this.level, this.talents, this.bonus);
    const st = this.stats;
    this.dragon.maxHp = st.maxHp;
    this.dragon.attack = st.attack;
    this.dragon.attackInterval = st.attackInterval;
    if (fullHeal) this.dragon.setHp(st.maxHp);
    else this.dragon.setHp(Math.min(st.maxHp, this.dragon.hp + Math.max(0, st.maxHp - oldMax)));
    this.cdFireball = Math.min(this.cdFireball, st.fireballCooldown);
    if (this.skillBar) this.updateSkillIcons();
  }

  private upgradeTalent(id: TalentId) {
    const cost = upgradeCost(this.talents[id]);
    if (cost === null || this.gold < cost) return;
    this.gold -= cost;
    this.talents[id]++;
    this.afterTalentChange();
  }

  private afterTalentChange() {
    const unlocked = refreshUnlocks(this.talents, this.level);
    this.applyDragonStats(false);
    unlocked.forEach((u, i) =>
      this.time.delayedCall(i * 500, () => this.floatText(DRAGON_X, this.dragon.centerY - 90, `Liberado: ${TALENT_BY_ID[u].name}!`, '#86efac', 16)),
    );
    this.refreshHud();
    writeSave(this.snapshot());
  }

  private gainXp(amount: number) {
    this.xp += amount;
    let leveled = false;
    while (this.xp >= xpToNext(this.level)) {
      this.xp -= xpToNext(this.level);
      const before = awakeningFor(this.level);
      this.level++;
      leveled = true;
      const after = awakeningFor(this.level);
      if (after && after !== before) this.time.delayedCall(10, () => this.applyAwakening(true));
    }
    if (leveled) {
      sfx('levelUp');
      this.floatText(DRAGON_X, this.dragon.centerY - 70, `Nível ${this.level}!`, '#93c5fd', 20);
      this.afterTalentChange(); // recalcula stats e libera talentos que pedem nível do dragão
      if (this.dragon.alive) {
        this.dragon.setHp(this.dragon.maxHp); // subiu de nível: vida 100%
        this.time.delayedCall(350, () => this.floatText(DRAGON_X, this.dragon.centerY - 50, 'Vida cheia!', '#4ade80', 14));
      }
    }
  }

  private applyAwakening(announce: boolean) {
    const aw = awakeningFor(this.level);
    const form = aw ? AWAKENINGS.indexOf(aw) + 1 : 0;
    this.form = form;
    this.dragon.setSkin(this.skinFor(form));
    if (this.skillBar) this.updateSkillIcons();
    if (this.aura) {
      this.aura.destroy();
      this.aura = null;
    }
    if (aw?.aura && !this.aura && this.character !== 'shade' && !this.starter) {
      const h = this.dragon.visualHeight;
      this.aura = this.add.circle(0, -h / 2, h * 0.75, 0xff7a1a, 0.3);
      this.dragon.sprite.addAt(this.aura, 0);
      this.tweens.add({ targets: this.aura, scale: 1.18, alpha: 0.15, duration: 500, yoyo: true, repeat: -1 });
    }
    if (!aw?.aura && this.aura) {
      this.aura.destroy();
      this.aura = null;
    }
    if (announce && aw) this.banner(aw.label, '#fb923c');
  }

  private debugLevels(n: number) {
    let total = 0;
    for (let i = 0; i < n; i++) total += xpToNext(this.level + i);
    this.gainXp(total - this.xp);
    this.applyAwakening(false);
    this.refreshHud();
  }

  private updateModeButton() {
    if (!this.modeButton) return;
    this.modeButton.setText(this.autoAdvance ? 'Ao vencer: avançar →' : 'Ao vencer: repetir ⟳').setBackgroundColor(this.autoAdvance ? '#1d4ed8' : '#374151');
  }

  private toggleAutoAdvance() {
    this.autoAdvance = !this.autoAdvance;
    sfx('click');
    this.updateModeButton();
    this.mapScreen?.refresh();
    writeSave(this.snapshot());
  }

  /** Copia nível, XP e runas do personagem em campo pro elenco. */
  private stashCharState() {
    this.roster[this.character] = { level: this.level, xp: this.xp, equipped: this.equipped };
  }

  private loadCharState(id: CharacterId) {
    const st = this.roster[id];
    this.level = st.level;
    this.xp = st.xp;
    this.equipped = st.equipped;
  }

  /** Troca o personagem ativo (só um luta por vez). Cada um tem o próprio nível, XP e runas. */
  private selectCharacter(id: CharacterId) {
    if (id === this.character) return;
    if (this.state === 'dead') {
      this.banner('Espere o personagem renascer', '#fca5a5');
      return;
    }
    this.stashCharState();
    this.character = id;
    this.loadCharState(id);
    this.dragon.setName(this.displayName());
    this.applyAwakening(false);
    this.applyDragonStats(true);
    this.dragon.resetPose();
    this.banner(`${characterById(id).name} entrou!`, '#fde68a');
    this.refreshHud();
    this.characterScreen?.refresh();
    writeSave(this.snapshot());
  }

  private debugUnlock() {
    unlockAll(this.progress);
    this.mapScreen.refresh();
    this.banner('Mapa liberado', '#a5f3fc');
    writeSave(this.snapshot());
  }

  /** Pula direto pro chefe do estágio (teste). */
  private debugBoss() {
    if (this.state === 'dead') return;
    this.phaseKills = PHASE.monstersPerPhase - 1;
    this.clearCombat();
    this.monster?.destroy();
    this.monster = null;
    this.spawnMonster();
  }

  // ------------------------------------------------------------------
  //  Estágios
  // ------------------------------------------------------------------
  private get power() {
    return monsterPower(this.choice.index, this.choice.difficulty);
  }

  /** Começa (ou recomeça) um estágio na dificuldade escolhida. */
  private selectStage(index: number, difficulty: Difficulty) {
    if (!isUnlocked(this.progress, index, difficulty)) return;
    const changedBiome = stageAt(index).biome !== this.biome;
    this.choice = { index, difficulty };
    this.phaseKills = 0;
    this.clearCombat();
    this.monster?.destroy();
    this.monster = null;
    if (this.state === 'dead') {
      this.deathPanel.setVisible(false);
      this.dragon.alive = true;
      this.dragon.standUp();
      this.aura?.setVisible(true);
    }
    this.dragon.setHp(this.dragon.maxHp);
    if (changedBiome) {
      this.biome = stageAt(index).biome as Biome;
      this.scenery.build(this.biome);
    }
    this.banner(stageLabel(index, difficulty), '#ffffff');
    this.spawnMonster();
    this.refreshHud();
    this.mapScreen?.refresh();
    writeSave(this.snapshot());
  }

  // ------------------------------------------------------------------
  //  Monstros
  // ------------------------------------------------------------------
  private spawnMonster() {
    const kinds = Object.keys(MONSTERS) as MonsterKind[];
    const def = MONSTERS[kinds[Math.floor(Math.random() * kinds.length)]];
    const boss = this.phaseKills === PHASE.monstersPerPhase - 1;
    const golden = Math.random() < (boss ? GOLDEN_BOSS.chance : GOLDEN.chance);
    const st = monsterStats(def, this.power);
    const size = boss ? Math.round(48 * BOSS.sizeMul) : 48;
    const name = boss ? `Chefe ${def.name}${golden ? ' Dourado' : ''}` : golden ? `${def.name} Dourado` : def.name;
    const skin = monsterSkin(def.kind, golden);
    const m = new Fighter(this, SPAWN_X, GROUND_Y, size, golden ? GOLDEN.color : def.color, -1, name, skin);
    if (boss) m.addCrown();
    if (golden) m.addGoldenAura(false);
    const gb = boss && golden ? GOLDEN_BOSS.statMul : 1;
    m.maxHp = Math.round((boss ? st.maxHp * BOSS.hpMul : st.maxHp) * gb);
    m.setHp(m.maxHp);
    m.attack = Math.round((boss ? st.attack * BOSS.damageMul : st.attack) * gb);
    m.skillDamage = Math.round((boss ? st.skillDamage * BOSS.damageMul : st.skillDamage) * gb);
    m.attackInterval = def.attackInterval;
    m.skillCooldown = def.skillCooldown;
    m.skillTimer = def.skillCooldown * 0.5;
    this.monster = m;
    this.monsterDef = def;
    this.monsterBoss = boss;
    this.monsterGolden = golden;
    this.burn = null;
    this.bossFightTime = 0;
    this.bossSpecialCd = 0;
    this.monsterGap = 0;
    this.state = 'walking';
    if (boss) {
      this.banner(`CHEFE: ${def.name}!`, '#fca5a5');
      sfx('boss');
    }
    if (golden) this.floatText(W - 160, 330, 'Monstro dourado!', '#ffd23f', 18);
    this.refreshHud();
  }

  private killMonster() {
    const m = this.monster!;
    m.alive = false;
    this.state = 'monsterDying';
    this.clearCombat();
    this.totalKills++;
    this.phaseKills++;
    const mult =
      (this.monsterBoss ? BOSS.rewardMul * (this.monsterGolden ? GOLDEN_BOSS.rewardMul : 1) : this.monsterGolden ? GOLDEN.rewardMul : 1) *
      stageRewardMul(this.choice.index, this.choice.difficulty);
    const xp = this.stats.xpPerKill * mult;
    const gold = this.stats.goldPerKill * mult;
    this.gold += gold;
    if (this.monsterDef) {
      const e = this.bestiary[this.monsterDef.kind];
      e.kills++;
      if (this.monsterGolden) e.golden++;
      if (this.monsterBoss) e.boss++;
      this.bestiaryScreen.refresh();
    }
    this.rewardText(xp, gold, mult > 1);
    sfx('coin');
    const heal = Math.round(this.dragon.maxHp * this.stats.killHealPct);
    if (heal > 0 && this.dragon.hp < this.dragon.maxHp) {
      this.dragon.setHp(this.dragon.hp + heal);
      this.floatText(DRAGON_X, this.dragon.centerY - 50, `+${heal}`, '#4ade80', 14);
    }
    this.gainXp(xp);
    if (this.monsterDef) this.dropLoot(this.monsterDef.kind, m.x, m.centerY);

    const onDeathDone = () => {
        m.destroy();
        if (this.monster === m) this.monster = null;
        if (this.phaseKills >= PHASE.monstersPerPhase) this.stageCleared();
        this.time.delayedCall(250, () => {
          if (this.state === 'monsterDying') this.spawnMonster();
        });
    };
    const kind = this.monsterDef?.kind;
    if (kind === 'slime' && m.image) this.slimeDeath(m, this.monsterGolden, onDeathDone);
    else if (kind === 'skeleton' && m.image) this.skeletonDeath(m, this.monsterGolden, onDeathDone);
    else if (kind === 'imp' && m.image) this.impDeath(m, onDeathDone);
    else this.tweens.add({ targets: m.root, alpha: 0, scaleX: 0.4, scaleY: 0.4, duration: 260, onComplete: onDeathDone });
    this.refreshHud();
  }

  // ------------------------------------------------------------------
  //  Especiais dos chefes
  // ------------------------------------------------------------------
  private bossSpecial(m: Fighter, kind: MonsterKind) {
    m.angry(1200);
    if (kind === 'slime') this.slimeExplosion(m);
    else if (kind === 'imp') this.pinkFirePillar(m);
    else this.boneRain(m);
  }

  /** Chefe slime explode em geleca (sem morrer): dano + lentidão, e perde 5% da vida máx. */
  private slimeExplosion(m: Fighter) {
    this.banner('Explosão de geleca!', '#bef264');
    sfx('slimeDeath');
    const img = m.image;
    if (img) this.tweens.add({ targets: img, scaleX: img.scaleX * 1.5, scaleY: img.scaleY * 0.6, yoyo: true, duration: 160 });
    this.spawnGoo(m.x, m.centerY, this.monsterGolden, 18);
    const cost = Math.max(1, Math.round(m.maxHp * BOSS_SPECIAL.slime.selfCostPct));
    m.setHp(Math.max(1, m.hp - cost));
    this.floatText(m.x, m.headY - 20, `-${cost}`, '#c084fc', 16);
    this.time.delayedCall(200, () => {
      if (!this.dragon.alive || !m.alive) return;
      this.hit(this.dragon, Math.round(m.skillDamage * BOSS_SPECIAL.slime.damageMul), 'skill');
      if (this.dragon.alive) this.applySlow();
    });
  }

  /** Chefe diabinho: pilar de fogo rosa embaixo do dragão, queima por 3 s. */
  private pinkFirePillar(m: Fighter) {
    this.banner('Pilar de fogo rosa!', '#f9a8d4');
    sfx('trident');
    const x = DRAGON_X;
    const flames: Phaser.GameObjects.Image[] = [];
    for (let i = 0; i < 7; i++) {
      const f = this.add.image(x + Phaser.Math.Between(-22, 22), GROUND_Y, 'pink-flame').setOrigin(0.5, 1).setScale(2, 0).setDepth(34);
      flames.push(f);
      this.tweens.add({ targets: f, scaleY: Phaser.Math.FloatBetween(3, 6), duration: 160, delay: i * 25 });
      this.tweens.add({ targets: f, scaleX: 2.6, yoyo: true, repeat: 8, duration: 140, delay: 200 });
    }
    this.tweens.add({ targets: flames, alpha: 0, scaleY: 0, delay: 2800, duration: 300, onComplete: () => flames.forEach((f) => f.destroy()) });
    this.time.delayedCall(120, () => {
      if (!this.dragon.alive || !m.alive) return;
      this.hit(this.dragon, Math.round(m.skillDamage * BOSS_SPECIAL.imp.damageMul), 'skill');
      if (this.dragon.alive) {
        this.dragonBurn = { ticks: BOSS_SPECIAL.imp.ticks, timer: 1, dmg: Math.max(1, Math.round(this.dragon.maxHp * BOSS_SPECIAL.imp.burnPct)) };
      }
    });
  }

  /** Chefe esqueleto: chuva de ossos caindo do céu em cima do dragão. */
  private boneRain(m: Fighter) {
    this.banner('Chuva de ossos!', '#e5e7eb');
    for (let i = 0; i < BOSS_SPECIAL.skeleton.bones; i++) {
      this.time.delayedCall(i * 150, () => {
        if (!m.alive || !this.dragon.alive) return;
        sfx('bone', 0);
        const b = this.add.image(DRAGON_X + Phaser.Math.Between(-24, 24), -20, 'bone-proj').setScale(2).setDepth(34);
        if (this.monsterGolden) b.setTint(0xffe27a);
        this.tweens.add({
          targets: b, y: this.dragon.centerY, angle: 540, duration: 420, ease: 'Quad.easeIn',
          onComplete: () => {
            b.destroy();
            if (m.alive && this.dragon.alive) this.hit(this.dragon, Math.max(1, Math.round(m.skillDamage * BOSS_SPECIAL.skeleton.damageMul)), 'skill');
          },
        });
      });
    }
  }

  /** Gotas de geleca voando (morte e explosão do slime). */
  private spawnGoo(x0: number, y0: number, golden: boolean, n: number) {
    for (let i = 0; i < n; i++) {
      const d = this.add.image(x0, y0, golden ? 'goo-drop-gold' : 'goo-drop').setScale(Phaser.Math.Between(2, 3)).setDepth(31);
      const vx = Phaser.Math.Between(-160, 120);
      const up = Phaser.Math.Between(60, 140);
      const landY = GROUND_Y - Phaser.Math.Between(0, 6);
      this.tweens.addCounter({
        from: 0, to: 1, duration: 560,
        onUpdate: (tw) => {
          const t = tw.getValue() ?? 0;
          d.x = x0 + vx * t;
          d.y = y0 + (landY - y0) * t - up * Math.sin(Math.PI * t);
        },
        onComplete: () => this.tweens.add({ targets: d, alpha: 0, scaleY: 0.5, delay: 400, duration: 400, onComplete: () => d.destroy() }),
      });
    }
  }

  /** "+N EXP" azul e "+N" com moeda em cima da cabeça do dragão. */
  private rewardText(xp: number, gold: number, big: boolean) {
    const x = DRAGON_X;
    const y = this.dragon.headY - 28;
    this.floatText(x - 26, y, `+${xp} EXP`, '#60a5fa', big ? 18 : 15);
    const t = this.add
      .text(x + 40, y - 12, `+${gold}`, { fontFamily: 'monospace', fontSize: big ? '18px' : '15px', color: '#facc15', fontStyle: 'bold' })
      .setOrigin(0, 0.5)
      .setStroke('#000000', 4)
      .setDepth(60);
    const coin = this.add.image(x + 30, y - 12, 'coin').setScale(2).setDepth(60);
    this.tweens.add({ targets: [t, coin], y: y - 52, alpha: 0, duration: 900, ease: 'Quad.easeOut', onComplete: () => { t.destroy(); coin.destroy(); } });
  }

  /** Esqueleto se desmonta: caveira, costelas, shorts e ossos caem e quicam no chão. */
  private skeletonDeath(m: Fighter, golden: boolean, done: () => void) {
    sfx('skeletonDeath');
    m.hideBars();
    m.image!.setVisible(false);
    const k = 2;
    const pieces: [string, number, number][] = [
      ['skel-skull', 0, m.headY + 14], ['skel-ribs', 0, m.centerY + 4], ['skel-shorts', 2, m.centerY + 16],
      ['skel-bone', -10, m.centerY + 22], ['skel-bone', 10, m.centerY + 22], ['bone-proj', -16, m.centerY],
    ];
    pieces.forEach(([key, dx, y0], i) => {
      const img = this.add.image(m.x + dx, y0, key).setScale(k).setDepth(31);
      if (golden) img.setTint(0xffe27a);
      const vx = Phaser.Math.Between(-70, 70);
      const landY = GROUND_Y - (img.height * k) / 2 + 2;
      this.tweens.addCounter({
        from: 0, to: 1, duration: 520 + i * 40,
        onUpdate: (tw) => {
          const t = tw.getValue() ?? 0;
          img.x = m.x + dx + vx * t;
          img.y = y0 + (landY - y0) * t * t - 50 * Math.sin(Math.PI * t) * (1 - t);
          img.angle = vx * t * 2;
        },
        onComplete: () => this.tweens.add({ targets: img, y: landY - 6, yoyo: true, duration: 90, onComplete: () =>
          this.tweens.add({ targets: img, alpha: 0, delay: 700, duration: 400, onComplete: () => img.destroy() }) }),
      });
    });
    this.time.delayedCall(650, done);
  }

  /** Diabinho cai no chão e chora. */
  private impDeath(m: Fighter, done: () => void) {
    sfx('impCry');
    m.hideBars();
    m.pose('dead', 99999);
    this.tweens.add({ targets: m.sprite, y: 0, angle: -12, duration: 320, ease: 'Bounce.easeOut' });
    const tears = this.time.addEvent({
      delay: 90, repeat: 9, callback: () => {
        if (m.destroyed) return;
        for (const side of [-1, 1]) {
          const tr = this.add.image(m.x + side * 8, m.root.y - m.visualHeight * 0.55, 'tear').setScale(2).setDepth(32);
          this.tweens.add({ targets: tr, x: tr.x + side * Phaser.Math.Between(10, 24), y: GROUND_Y - 2, alpha: 0, duration: 450, onComplete: () => tr.destroy() });
        }
      },
    });
    this.tweens.add({ targets: m.sprite, x: 2, yoyo: true, repeat: 6, duration: 60, delay: 320 });
    this.tweens.add({ targets: m.root, alpha: 0, delay: 1000, duration: 300, onComplete: () => { tears.remove(); done(); } });
  }

  /** Slime explode em geleca, derrete e deixa o dragão lento se estiver perto. */
  private slimeDeath(m: Fighter, golden: boolean, done: () => void) {
    sfx('slimeDeath');
    m.hideBars();
    const img = m.image!;
    const x0 = m.x;
    const y0 = m.centerY;
    for (let i = 0; i < 12; i++) {
      const d = this.add.image(x0, y0, golden ? 'goo-drop-gold' : 'goo-drop').setScale(Phaser.Math.Between(2, 3)).setDepth(31);
      const vx = Phaser.Math.Between(-120, 120);
      const up = Phaser.Math.Between(60, 130);
      const landY = GROUND_Y - Phaser.Math.Between(0, 6);
      this.tweens.addCounter({
        from: 0,
        to: 1,
        duration: 560,
        onUpdate: (tw) => {
          const t = tw.getValue() ?? 0;
          d.x = x0 + vx * t;
          d.y = y0 + (landY - y0) * t - up * Math.sin(Math.PI * t);
        },
        onComplete: () => this.tweens.add({ targets: d, alpha: 0, scaleY: 0.5, delay: 400, duration: 400, onComplete: () => d.destroy() }),
      });
    }
    // poça onde ele morreu
    const puddle = this.add.image(x0, GROUND_Y + 3, 'goo-puddle').setScale(3, 2).setAlpha(0).setDepth(4);
    if (golden) puddle.setTint(0xffd23f);
    this.tweens.add({ targets: puddle, alpha: 0.9, duration: 200 });
    this.tweens.add({ targets: puddle, alpha: 0, delay: 1400, duration: 500, onComplete: () => puddle.destroy() });
    // derrete
    this.tweens.add({ targets: img, scaleX: img.scaleX * 1.7, scaleY: img.scaleY * 0.12, alpha: 0, duration: 520, ease: 'Quad.easeIn', onComplete: done });
    // geleca espirra no dragão
    const gap = (m.x - DRAGON_X - this.dragon.halfWidth - m.halfWidth) / UNIT_PX;
    if (gap <= 20 && this.dragon.alive) {
      this.applySlow();
      this.floatText(DRAGON_X, this.dragon.centerY - 60, 'Geleca!', '#bef264', 14);
    }
  }

  /** O chefe caiu: marca o estágio como vencido, libera o que for e repete ou avança, conforme a opção. */
  private stageCleared() {
    const { index, difficulty } = this.choice;
    const first = !this.progress.cleared[stageAt(index).id]?.[difficulty - 1];
    const unlocked = markCleared(this.progress, index, difficulty);
    this.phaseKills = 0;
    const heal = Math.round(this.dragon.maxHp * PHASE.healOnNewPhase);
    if (heal > 0) {
      this.dragon.setHp(this.dragon.hp + heal);
      this.floatText(DRAGON_X, this.dragon.centerY - 50, `+${heal} vida`, '#4ade80', 16);
    }
    this.banner(`${stageLabel(index, difficulty)} completo!`, '#fde68a');
    let delay = 900;
    if (unlocked.stage !== null) {
      const u = unlocked.stage;
      this.time.delayedCall(delay, () => this.banner(`Estágio liberado: ${STAGES[u].id} ${STAGES[u].name}`, '#a5f3fc'));
      delay += 900;
    }
    if (unlocked.difficulty !== null) {
      const d = unlocked.difficulty;
      this.time.delayedCall(delay, () => this.banner(`Dificuldade liberada: ${DIFFICULTIES[d - 1].name}!`, '#fcd34d'));
    } else if (first && unlocked.stage === null) {
      this.time.delayedCall(delay, () => this.banner('Primeira vitória nessa dificuldade!', '#a5f3fc'));
    }
    this.refreshHud();
    this.mapScreen?.refresh();
    writeSave(this.snapshot());
    // modo "avançar": segue pro próximo estágio (no último, continua repetindo)
    if (this.autoAdvance && index + 1 < STAGES.length && isUnlocked(this.progress, index + 1, difficulty)) {
      this.time.delayedCall(1200, () => {
        if (this.state !== 'dead' && this.choice.index === index && this.choice.difficulty === difficulty) this.selectStage(index + 1, difficulty);
      });
    }
  }

  // ------------------------------------------------------------------
  //  Combate
  // ------------------------------------------------------------------
  private get slowFactor() {
    return this.slowRemaining > 0 ? 1 - SLIME_GOO.slowPercent : 1;
  }

  private clearCombat() {
    // a ultimate que já acertou continua voando até o fim da tela (só visual)
    const keep = this.projectiles.filter((p) => p.kind === 'dragonHead');
    this.projectiles.filter((p) => !keep.includes(p)).forEach((p) => p.obj.destroy());
    this.projectiles = keep;
    this.burn = null;
    this.clearSlow();
    if (!this.dragon.alive) this.dragonBurn = null;
  }

  private startFight() {
    this.state = 'fighting';
    this.dragon.resetPose();
    this.dragon.attackTimer = 0.25;
    this.monster!.attackTimer = 0.6;
  }

  private dragonBasic(second = false) {
    const m = this.monster!;
    this.dragon.lunge(1);
    this.dragon.pose('attack', 220);
    sfx('claw');
    this.time.delayedCall(80, () => {
      if (!m.alive || this.state !== 'fighting') return;
      this.clawSlash(m, 0.75, 200);
      const crit = Math.random() < this.stats.critChance;
      this.hit(m, crit ? this.dragon.attack * SKILLS.critMultiplier : this.dragon.attack, crit ? 'crit' : 'basic');
      if (!second && Math.random() < this.stats.doubleChance) {
        this.time.delayedCall(160, () => {
          if (m.alive && this.state === 'fighting') this.dragonBasic(true);
        });
      }
    });
  }

  private monsterBasic() {
    const m = this.monster!;
    m.lunge(-1);
    m.angry();
    sfx('monsterHit', 80);
    this.time.delayedCall(80, () => {
      if (m.alive && this.state === 'fighting') this.hit(this.dragon, m.attack, 'basic');
    });
  }

  private flameClaw() {
    const m = this.monster!;
    this.dragon.lunge(1);
    this.dragon.pose('attack', 300);
    sfx('flameClaw');
    if (this.charFx()) {
      this.clawSlash(m, 1.2, 380); // Dragão Sombrio: garrada desenhada pra cada estágio
    } else {
      // o golpe vem da esquerda pra direita: espelha o desenho das garras
      const g = this.add.graphics({ x: m.x, y: m.centerY }).setDepth(35);
      drawIcon(g, 'flameClaw', 70);
      g.setScale(-0.6, 0.6).setAngle(-10);
      this.tweens.add({ targets: g, scaleX: -1.2, scaleY: 1.2, x: m.x + 14, alpha: 0, duration: 380, onComplete: () => g.destroy() });
    }
    this.time.delayedCall(80, () => {
      if (m.alive && this.state === 'fighting') this.hit(m, this.stats.flameClawDamage, 'skill');
    });
  }

  private launch(kind: ProjectileKind, fromDragon: boolean, damage: number) {
    const from = fromDragon ? this.dragon : this.monster!;
    const to = fromDragon ? this.monster! : this.dragon;
    const sx = fromDragon ? from.mouthX : from.x - from.halfWidth;
    const sy = fromDragon ? from.mouthY : from.centerY;

    let obj: Movable;
    let speed = 520;
    const sound: Record<ProjectileKind, SfxName> = { fireball: 'fireball', dragonHead: 'ultimate', bone: 'bone', trident: 'trident', goo: 'goo' };
    sfx(sound[kind]);
    if (fromDragon) this.dragon.pose(kind === 'dragonHead' ? 'ult' : 'cast', kind === 'dragonHead' ? 600 : 300);
    const own = fromDragon ? this.charFx() : null; // arte própria do personagem
    let ownFx: DkFx | undefined;
    let ownBase = 0;
    switch (kind) {
      case 'fireball':
        if (own) {
          ownFx = own.fire;
          ownBase = this.dragon.pixelSize * this.stats.fireballScale;
          obj = this.add.image(sx, sy, ownFx.key).setOrigin(ownFx.ox, ownFx.oy).setScale(ownBase);
          break;
        }
        // cometa de pixel art: cabeça redonda na frente e cauda de chamas atrás
        obj = this.add.image(sx, sy, 'fireball-a').setOrigin(0.75, 0.5).setScale(2.4 * this.stats.fireballScale);
        break;
      case 'dragonHead': {
        if (own) {
          ownFx = own.head;
          ownBase = this.dragon.pixelSize;
          obj = this.add.image(sx, sy, ownFx.key).setOrigin(ownFx.ox, ownFx.oy).setScale(ownBase);
          speed = 480;
          break;
        }
        // cabeça de dragão de fogo com a juba de chamas atrás
        obj = this.add.image(sx, sy, 'ult-a').setOrigin(0.7, 0.5).setScale(3);
        speed = 480;
        break;
      }
      case 'bone':
        obj = this.add.image(sx, sy, 'bone-proj').setScale(2);
        break;
      case 'trident':
        obj = this.add.image(sx, sy, this.monsterGolden ? 'imp-gold-trident' : 'imp-trident').setScale(2);
        break;
      case 'goo':
        obj = this.add.image(sx, sy - 10, 'goo-blob').setScale(2);
        speed = 300;
        break;
    }
    (obj as unknown as Phaser.GameObjects.Components.Depth).setDepth(30);
    const endX = kind === 'dragonHead' ? W + 200 : undefined;
    const dist = Math.abs((endX ?? to.x) - sx);
    this.projectiles.push({ obj, kind, fromDragon, damage, target: to, sx, sy, t: 0, duration: Math.max(0.15, dist / speed), trailTimer: 0, endX, hitTargets: new Set(), fx: ownFx, base: ownBase });
  }

  private updateProjectiles(dt: number) {
    // percorre uma cópia: um acerto pode matar alguém e limpar a lista no meio do caminho
    for (const p of [...this.projectiles]) {
      if (!this.projectiles.includes(p)) continue;
      p.t += dt / p.duration;
      const t = Math.min(1, p.t);

      if (p.kind === 'dragonHead') {
        // ultimate: linha reta até o fim da tela, acertando o monstro no caminho
        p.obj.x = p.sx + (p.endX! - p.sx) * t;
        p.obj.y = p.sy + Math.sin(t * 12) * 4;
        if (p.fx) {
          // arte própria: uma imagem só, que pulsa e balança
          const pulse = 1 + Math.sin(this.time.now / 45) * 0.05;
          (p.obj as Phaser.GameObjects.Image).setScale(p.base! * pulse, p.base! * (2 - pulse));
        } else (p.obj as Phaser.GameObjects.Image).setTexture(Math.floor(this.time.now / 90) % 2 ? 'ult-b' : 'ult-a');
        this.ultimateTrail(p, dt);
        const m = this.monster;
        // acerta todo monstro que ela atravessar (inclusive o próximo que surgir)
        const onScreen = !!m && m.x - m.halfWidth < W - 12;
        if (m?.alive && onScreen && !p.hitTargets!.has(m) && p.obj.x >= m.x - m.halfWidth && (this.state === 'fighting' || this.state === 'walking')) {
          p.hitTargets!.add(m);
          this.hit(m, p.damage, 'ultimate');
        }
        if (t >= 1) this.removeProjectile(p);
        continue;
      }

      const tx = p.target.x;
      const ty = p.kind === 'goo' ? GROUND_Y - 4 : p.target.centerY;
      p.obj.x = p.sx + (tx - p.sx) * t;
      p.obj.y = p.sy + (ty - p.sy) * t - (p.kind === 'goo' ? Math.sin(Math.PI * t) * 160 : 0);
      if (p.kind === 'goo') p.obj.rotation -= dt * 6;
      if (p.kind === 'bone') p.obj.rotation -= dt * 18;

      if (p.kind === 'fireball') {
        if (p.fx) {
          const pulse = 1 + Math.sin(this.time.now / 40) * 0.06;
          (p.obj as Phaser.GameObjects.Image).setScale(p.base! * pulse, p.base! * (2 - pulse));
        } else (p.obj as Phaser.GameObjects.Image).setTexture(Math.floor(this.time.now / 70) % 2 ? 'fireball-b' : 'fireball-a');
        p.trailTimer -= dt;
        if (p.trailTimer <= 0) {
          p.trailTimer = 0.035;
          // faíscas que ficam pra trás subindo e apagando
          const colors = [0xff4d1a, 0xff7a1a, 0xffb347, 0xffd166];
          const k = this.stats.fireballScale;
          const ember = this.add
            .rectangle(p.obj.x - 30 * k, p.obj.y + Phaser.Math.Between(-10, 10) * k, Phaser.Math.Between(4, 8) * k, Phaser.Math.Between(4, 8) * k, colors[Phaser.Math.Between(0, 3)], 0.9)
            .setDepth(29);
          this.tweens.add({ targets: ember, alpha: 0, scale: 0.2, x: ember.x - Phaser.Math.Between(20, 50), y: ember.y - Phaser.Math.Between(4, 18), duration: 320, onComplete: () => ember.destroy() });
        }
      }

      if (t < 1) continue;
      this.removeProjectile(p);
      if (this.state !== 'fighting' && this.state !== 'walking') continue;
      if (p.fromDragon) {
        const target = this.monster;
        if (!target?.alive || target !== p.target) continue;
        this.hit(target, p.damage, 'skill');
        if (p.kind === 'fireball' && this.stats.burnPct > 0 && target.alive) {
          this.burn = { ticks: SKILLS.burn.ticks, timer: SKILLS.burn.tickInterval, dmg: Math.max(1, Math.round(target.maxHp * this.stats.burnPct)) };
        }
      } else if (this.dragon.alive) {
        this.hit(this.dragon, p.damage, 'skill');
        if (p.kind === 'goo') this.applySlow();
      }
    }
  }

  private removeProjectile(p: Projectile) {
    p.obj.destroy();
    this.projectiles = this.projectiles.filter((q) => q !== p);
  }

  /** Cauda de fogo longa da ultimate. */
  private ultimateTrail(p: Projectile, dt: number) {
    p.trailTimer -= dt;
    if (p.trailTimer > 0) return;
    p.trailTimer = p.fx ? 0.03 : 0.012;
    const colors = [0xff3d0f, 0xff6a1a, 0xff9a2e, 0xffc24d, 0xffe08a];
    for (let k = 0; k < (p.fx ? 1 : 2); k++) {
      const size = p.fx ? Phaser.Math.Between(5, 10) : Phaser.Math.Between(10, 22);
      const f = this.add
        .rectangle(p.obj.x - 30, p.obj.y + Phaser.Math.Between(-22, 22), size, size, colors[Phaser.Math.Between(0, 4)], 0.9)
        .setDepth(29)
        .setAngle(Phaser.Math.Between(0, 90));
      this.tweens.add({
        targets: f,
        x: f.x - Phaser.Math.Between(80, 160),
        y: f.y + Phaser.Math.Between(-18, 18),
        alpha: 0,
        scale: 0.15,
        angle: f.angle + 180,
        duration: 700,
        onComplete: () => f.destroy(),
      });
    }
  }

  private applySlow() {
    this.slowRemaining = SLIME_GOO.duration;
    if (!this.puddle) this.puddle = this.add.image(DRAGON_X, GROUND_Y + 3, 'goo-puddle').setScale(3, 2).setAlpha(0.85).setDepth(5);
    this.slowText.setVisible(true);
  }

  private clearSlow() {
    this.slowRemaining = 0;
    this.puddle?.destroy();
    this.puddle = null;
    this.slowText?.setVisible(false);
  }

  private hit(target: Fighter, rawDamage: number, kind: HitKind) {
    if (!target.alive || target.destroyed) return;
    if (target !== this.dragon && target !== this.monster) return; // monstro "fantasma" já removido
    const isDragon = target === this.dragon;
    const damage = isDragon ? applyDefense(rawDamage, this.stats.defense) : rawDamage;
    target.setHp(target.hp - damage);
    if (kind !== 'burn') target.flash();
    if (isDragon && kind !== 'burn' && target.hp > 0) target.pose('hurt', 170);
    const style: Record<HitKind, [string, number, string]> = {
      basic: ['#ffffff', 16, ''],
      crit: ['#fde047', 24, '!'],
      skill: ['#fb923c', 22, ''],
      burn: ['#f97316', 13, ''],
      ultimate: ['#ff5a1f', 32, ''],
    };
    const [color, size, suffix] = style[kind];
    this.floatText(target.x + Phaser.Math.Between(-12, 12), target.centerY - 30, `${damage}${suffix}`, isDragon ? '#f87171' : color, size);
    if (kind === 'skill') this.cameras.main.shake(90, 0.004);
    if (!isDragon) sfx(kind === 'crit' ? 'crit' : kind === 'skill' || kind === 'ultimate' ? 'boom' : 'hit', kind === 'burn' ? 200 : 45);
    else if (kind === 'skill') sfx('splat');
    if (kind === 'ultimate') this.cameras.main.shake(260, 0.012);

    if (target.hp <= 0) {
      if (isDragon) this.dragonDied();
      else this.killMonster();
    }
  }

  // ------------------------------------------------------------------
  //  Morte e renascer
  // ------------------------------------------------------------------
  private buildDeathPanel() {
    const c = this.add.container(W / 2, 230).setDepth(150).setVisible(false);
    c.add(this.add.rectangle(0, 0, 440, 190, 0x0b0f17, 0.95).setStrokeStyle(3, 0xef4444));
    c.add(this.add.text(0, -66, 'O dragão caiu!', { fontFamily: 'monospace', fontSize: '24px', color: '#f87171', fontStyle: 'bold' }).setOrigin(0.5));
    this.reviveButton = this.add
      .text(-200, -40, '', { fontFamily: 'monospace', fontSize: '14px', color: '#ffffff', backgroundColor: '#b45309', padding: { x: 10, y: 8 } })
      .setInteractive({ useHandCursor: true });
    this.reviveButton.on('pointerdown', () => this.reviveHere());
    const back = this.add
      .text(-200, 10, 'Tentar de novo agora (grátis)', { fontFamily: 'monospace', fontSize: '14px', color: '#ffffff', backgroundColor: '#374151', padding: { x: 10, y: 8 } })
      .setInteractive({ useHandCursor: true });
    back.on('pointerdown', () => this.returnToPhaseStart());
    this.deathCountdown = this.add.text(0, 72, '', { fontFamily: 'monospace', fontSize: '12px', color: '#9ca3af' }).setOrigin(0.5);
    c.add([this.reviveButton, back, this.deathCountdown]);
    this.deathPanel = c;
  }

  private get reviveCost() {
    return Math.ceil(REVIVE.costPerPhase * this.power);
  }

  private dragonDied() {
    this.state = 'dead';
    this.deaths++;
    this.dragon.alive = false;
    this.clearCombat();
    this.dragon.lieDown(1);
    this.aura?.setVisible(false);
    sfx('dragonDeath');
    this.deathTimer = REVIVE.autoReturnSeconds;
    const cost = this.reviveCost;
    const can = this.gold >= cost;
    this.reviveButton
      .setText(`Renascer aqui: ${cost} ouro${can ? '' : ' (falta ouro)'}`)
      .setBackgroundColor(can ? '#b45309' : '#4b5563');
    this.deathPanel.setVisible(true);
  }

  private reviveHere() {
    const cost = this.reviveCost;
    if (this.state !== 'dead' || this.gold < cost) return;
    this.gold -= cost;
    this.deathPanel.setVisible(false);
    this.dragon.alive = true;
    this.dragon.standUp();
    this.aura?.setVisible(true);
    this.dragon.setHp(this.dragon.maxHp);
    this.banner('Renasceu!', '#fb923c');
    if (this.monster?.alive) {
      const gap = this.monster.x - DRAGON_X - this.dragon.halfWidth - this.monster.halfWidth;
      if (gap <= MELEE_RANGE * UNIT_PX + 1) this.startFight();
      else this.state = 'walking';
    } else this.spawnMonster();
    this.refreshHud();
  }

  private returnToPhaseStart() {
    if (this.state !== 'dead') return;
    this.deathPanel.setVisible(false);
    this.monster?.destroy();
    this.monster = null;
    this.phaseKills = 0;
    this.dragon.alive = true;
    this.dragon.standUp();
    this.aura?.setVisible(true);
    this.dragon.setHp(this.dragon.maxHp);
    this.spawnMonster();
  }

  // ------------------------------------------------------------------
  //  Efeitos de texto
  // ------------------------------------------------------------------
  private floatText(x: number, y: number, text: string, color: string, size: number) {
    const t = this.add
      .text(x, y, text, { fontFamily: 'monospace', fontSize: `${size}px`, color, fontStyle: 'bold' })
      .setOrigin(0.5)
      .setStroke('#000000', 4)
      .setDepth(60);
    this.tweens.add({ targets: t, y: y - 40, alpha: 0, duration: 850, ease: 'Quad.easeOut', onComplete: () => t.destroy() });
  }

  private banner(text: string, color: string) {
    const t = this.add
      .text(W / 2, 200, text, { fontFamily: 'monospace', fontSize: '34px', color, fontStyle: 'bold' })
      .setOrigin(0.5)
      .setStroke('#000000', 6)
      .setDepth(70)
      .setScale(0.6)
      .setAlpha(0);
    this.tweens.add({ targets: t, scale: 1, alpha: 1, duration: 200, ease: 'Back.easeOut' });
    this.tweens.add({ targets: t, alpha: 0, delay: 1300, duration: 400, onComplete: () => t.destroy() });
  }

  // ------------------------------------------------------------------
  //  Itens: drops, atalhos, poções, runas, loja
  // ------------------------------------------------------------------
  private buildItemSystem() {
    const save = () => writeSave(this.snapshot());
    this.inventoryScreen = new InventoryScreen(this, {
      inv: () => this.inv,
      quick: () => this.quick,
      setQuickItem: (i, id) => {
        this.quick[i].id = id;
        this.refreshQuick();
        save();
      },
      toggleQuickAuto: (i) => this.toggleQuickAuto(i),
      sell: (picks) => {
        const gold = sellSlots(this.inv, picks);
        this.gold += gold;
        this.refreshItemUi();
        writeSave(this.snapshot());
        return gold;
      },
      changed: () => {
        this.refreshItemUi();
        save();
      },
    });
    this.characterScreen = new CharacterScreen(this, {
      inv: () => this.inv,
      equipped: () => this.equipped,
      bonus: () => this.bonus,
      equip: (key) => {
        if (equipRune(this.inv, this.equipped, key)) this.afterGearChange();
      },
      unequip: (type) => {
        if (unequipRune(this.inv, this.equipped, type)) this.afterGearChange();
        else this.banner('Inventário cheio', '#fca5a5');
      },
      previewTexture: () => this.skinFor(this.form).frames[0],
      characters: () => CHARACTERS,
      current: () => this.character,
      levelOf: (id) => (id === this.character ? this.level : this.roster[id].level),
      select: (id) => this.selectCharacter(id),
      stats: () => {
        const st = this.stats;
        const aw = awakeningFor(this.level);
        return [
          `${this.displayName()}  Nv ${this.level}${aw ? ` — ${aw.label}` : ''}`,
          `Vida        ${st.maxHp}`,
          `Ataque      ${st.attack}`,
          `Defesa      ${st.defense}`,
          `Crítico     ${(st.critChance * 100).toFixed(0)}%`,
          `Movimento   ${st.walkSpeed.toFixed(2)}`,

        ].join('\n');
      },
    });
    this.shopScreen = new ShopScreen(this, {
      inv: () => this.inv,
      gold: () => this.gold,
      buy: (id) => {
        const r = buyItem(this.inv, this.gold, id);
        if (r === null) return this.gold < SHOP.buy[id] ? 'Ouro insuficiente.' : 'Inventário cheio.';
        this.gold = r;
        this.refreshItemUi();
        writeSave(this.snapshot());
        return null;
      },
      sell: (key, n) => {
        this.gold += sellItem(this.inv, key, n);
        this.refreshItemUi();
        writeSave(this.snapshot());
      },
    });
    this.input.keyboard?.on('keydown-I', () => this.openOnly(this.inventoryScreen));
    this.input.keyboard?.on('keydown-C', () => this.openOnly(this.characterScreen));
    this.input.keyboard?.on('keydown-L', () => this.openOnly(this.shopScreen));
    this.input.keyboard?.on('keydown-ONE', () => this.useQuick(0, true));
    this.input.keyboard?.on('keydown-TWO', () => this.useQuick(1, true));
    this.input.keyboard?.on('keydown-THREE', () => this.useQuick(2, true));
    this.refreshQuick();
  }

  /** Abre uma das telas de itens (fecha as outras); se já estava aberta, fecha. */
  private openOnly(screen: InventoryScreen | CharacterScreen | ShopScreen | MapScreen) {
    const was = screen.isOpen;
    [this.inventoryScreen, this.characterScreen, this.shopScreen, this.mapScreen].forEach((x) => x.close());
    if (!was) screen.open();
  }

  private refreshQuick() {
    this.quickBar?.update(this.inv, this.quick, this.buffs);
  }

  /** Atualiza tudo que mostra itens/ouro depois de uma mudança. */
  private refreshItemUi() {
    this.refreshQuick();
    this.inventoryScreen.refresh();
    this.characterScreen.refresh();
    this.shopScreen.refresh();
    this.refreshHud();
  }

  private afterGearChange() {
    this.applyDragonStats(false);
    sfx('rune');
    this.refreshItemUi();
    writeSave(this.snapshot());
  }

  private toggleQuickAuto(i: number) {
    this.quick[i].auto = !this.quick[i].auto;
    sfx('click');
    this.refreshQuick();
    this.inventoryScreen.refresh();
    writeSave(this.snapshot());
  }

  /** Sorteia e guarda os drops. Se não couber, o item se perde (avisa). */
  private dropLoot(kind: MonsterKind, x: number, y: number) {
    const drops = rollDrops(kind, this.monsterBoss, Math.random, { runeType: stageRuneType(this.choice.index), difficulty: this.choice.difficulty });
    if (!drops.length) return;
    let lost = false;
    drops.forEach((st, i) => {
      const left = addItem(this.inv, st);
      const name = itemName({ ...st, count: 1 });
      const color = st.id === 'rune' ? '#e5e7eb' : '#fde68a';
      this.time.delayedCall(i * 350, () => this.floatText(Math.min(x, W - 120), y - 70, `${st.count > 1 ? st.count + 'x ' : ''}${name}`, color, st.id === 'rune' ? 15 : 13));
      if (left > 0) lost = true;
    });
    sfx(drops.some((d) => d.id === 'rune') ? 'rune' : 'pickup');
    if (lost) this.time.delayedCall(300, () => this.floatText(Math.min(x, W - 120), y - 40, 'Inventário cheio!', '#f87171', 14));
    this.refreshItemUi();
  }

  /** Usa o item de um atalho. Devolve true se usou. */
  private useQuick(i: number, manual: boolean): boolean {
    const id = this.quick[i]?.id;
    if (!id || !this.dragon.alive || this.state === 'dead') return false;
    if (countOf(this.inv, id) <= 0) {
      if (manual) this.floatText(DRAGON_X, this.dragon.centerY - 60, `Sem ${ITEMS[id].name}`, '#f87171', 13);
      return false;
    }
    const used = this.consume(id, manual);
    if (used) this.refreshItemUi();
    return used;
  }

  private consume(id: ItemId, manual: boolean): boolean {
    const warn = (t: string) => manual && this.floatText(DRAGON_X, this.dragon.centerY - 60, t, '#fca5a5', 13);
    if (id === 'slimeGoo' || id === 'potionRed') {
      if (this.dragon.hp >= this.dragon.maxHp) return warn('Vida cheia') as false;
      const pct = id === 'slimeGoo' ? CONSUMABLES.slimeGoo.healPct : CONSUMABLES.potionRed.healPct;
      const heal = Math.round(this.dragon.maxHp * pct);
      takeItem(this.inv, id);
      this.dragon.setHp(Math.min(this.dragon.maxHp, this.dragon.hp + heal));
      this.floatText(DRAGON_X, this.dragon.centerY - 60, `+${heal}`, '#4ade80', 16);
      sfx('potion');
      return true;
    }
    if (id === 'potionFury' || id === 'potionSpeed') {
      const key = id === 'potionFury' ? 'fury' : 'speed';
      if (this.buffs[key] > 0) return warn('Já está ativa') as false;
      takeItem(this.inv, id);
      this.buffs[key] = id === 'potionFury' ? CONSUMABLES.potionFury.duration : CONSUMABLES.potionSpeed.duration;
      this.applyDragonStats(false);
      this.floatText(DRAGON_X, this.dragon.centerY - 60, id === 'potionFury' ? 'Fúria! +10% dano' : 'Velocidade! +10%', '#fbbf24', 15);
      sfx('potion');
      return true;
    }
    return false; // osso, crânio etc. ainda não têm uso
  }

  /** Tempo das poções + uso automático dos atalhos. */
  private tickItems(dt: number) {
    let changed = false;
    for (const k of ['fury', 'speed'] as const) {
      if (this.buffs[k] > 0) {
        this.buffs[k] = Math.max(0, this.buffs[k] - dt);
        if (this.buffs[k] === 0) {
          changed = true;
          this.applyDragonStats(false);
          this.floatText(DRAGON_X, this.dragon.centerY - 60, k === 'fury' ? 'A fúria acabou' : 'A velocidade acabou', '#d4d4d8', 12);
        }
      }
    }
    this.autoClock -= dt;
    if (this.autoClock <= 0) {
      this.autoClock = AUTO_USE.checkEvery;
      if (this.dragon.alive && this.state !== 'dead') {
        const ctx = { hpRatio: this.dragon.hp / this.dragon.maxHp, fighting: this.state === 'fighting', buffs: this.buffs, healBelow: AUTO_USE.healBelowPct };
        for (let i = 0; i < this.quick.length; i++) {
          const q = this.quick[i];
          if (q.auto && q.id && countOf(this.inv, q.id) > 0 && shouldAutoUse(q.id, ctx)) {
            if (this.useQuick(i, false)) break;
          }
        }
      }
      changed = true;
    }
    if (changed) this.refreshQuick();
  }

  // ------------------------------------------------------------------
  //  Save
  // ------------------------------------------------------------------
  private snapshot(): SaveData {
    this.stashCharState();
    const chars: NonNullable<SaveData['chars']> = {};
    for (const c of CHARACTERS) chars[c.id] = this.roster[c.id];
    return {
      chars,
      level: this.level,
      xp: this.xp,
      gold: this.gold,
      totalKills: this.totalKills,
      deaths: this.deaths,
      talents: { ...this.talents },
      bestiary: JSON.parse(JSON.stringify(this.bestiary)),
      character: this.character,
      autoAdvance: this.autoAdvance,
      stage: { index: this.choice.index, difficulty: this.choice.difficulty },
      progress: { cleared: this.progress.cleared },
      inv: { bag: this.inv.bag, storage: this.inv.storage, equipped: this.equipped, quick: this.quick },
    };
  }

  // ------------------------------------------------------------------
  //  Loop principal
  // ------------------------------------------------------------------
  update(time: number, deltaMs: number) {
    if (this.recovering) return;
    try {
      this.tick(time, deltaMs);
    } catch (err) {
      this.recover(err);
    }
  }

  private tick(_time: number, deltaMs: number) {
    const realDt = Math.min(deltaMs, 100) / 1000;
    const dt = realDt * this.speed;
    const st = this.stats;

    this.scenery.update(dt);
    this.tickItems(dt);

    if (this.dragon.alive) {
      this.cdFireball -= dt;
      this.cdFlameClaw -= dt;
      this.cdUltimate -= dt;
      this.dragonGap -= dt;
    }

    if (this.slowRemaining > 0) {
      this.slowRemaining -= dt;
      if (this.slowRemaining <= 0) this.clearSlow();
    }

    if (this.aura) {
      this.auraTimer -= dt;
      if (this.auraTimer <= 0) {
        this.auraTimer = 0.08;
        const r = this.dragon.halfWidth;
        const e = this.add
          .rectangle(DRAGON_X + Phaser.Math.Between(-r, r), GROUND_Y - Phaser.Math.Between(0, r), 5, 5, 0xffa53a)
          .setDepth(25);
        this.tweens.add({ targets: e, y: e.y - 50, alpha: 0, duration: 600, onComplete: () => e.destroy() });
      }
    }

    const m = this.monster;
    const active = this.state === 'walking' || this.state === 'fighting';
    if (active && m && m.alive) {
      const gapPx = () => m.x - DRAGON_X - this.dragon.halfWidth - m.halfWidth;
      const meleePx = MELEE_RANGE * UNIT_PX;

      if (this.state === 'walking') {
        this.walkClock += dt;
        const dragonStep = st.walkSpeed * UNIT_PX * this.slowFactor * dt;
        const monsterStep = MONSTER_WALK_SPEED * UNIT_PX * dt;
        const step = Math.min(dragonStep + monsterStep, Math.max(0, gapPx() - meleePx));
        this.scenery.scrollBy(step * (dragonStep / (dragonStep + monsterStep)));
        m.x -= step;
        this.dragon.bob(this.walkClock);
        m.bob(this.walkClock * 0.8);
        if (gapPx() <= meleePx + 0.5) {
          m.resetPose();
          this.startFight();
        }
      }

      const gapUnits = gapPx() / UNIT_PX;

      // habilidades do dragão: uma de cada vez, com 0,5 s entre elas
      if (this.dragonGap <= 0) {
        if (st.hasUltimate && this.cdUltimate <= 0 && gapUnits <= st.ultimateRange) {
          this.cdUltimate = st.ultimateCooldown;
          this.dragonGap = SKILL_GAP;
          this.launch('dragonHead', true, st.ultimateDamage);
        } else if (this.cdFireball <= 0 && gapUnits <= st.fireballRange) {
          this.cdFireball = st.fireballCooldown;
          this.dragonGap = SKILL_GAP;
          this.launch('fireball', true, st.fireballDamage);
        } else if (st.hasFlameClaw && this.state === 'fighting' && this.cdFlameClaw <= 0) {
          this.cdFlameClaw = st.flameClawCooldown;
          this.dragonGap = SKILL_GAP;
          this.flameClaw();
        }
      }

      // habilidades do monstro (também com 0,5 s entre elas)
      m.skillTimer -= dt;
      this.monsterGap -= dt;
      this.bossSpecialCd -= dt;
      if (this.monsterBoss && this.state === 'fighting') this.bossFightTime += dt;
      if (this.monsterGap <= 0 && this.monsterDef) {
        if (this.monsterBoss && this.bossFightTime >= BOSS_SPECIAL.startAfter && this.bossSpecialCd <= 0) {
          this.bossSpecialCd = BOSS_SPECIAL.cooldown;
          this.monsterGap = SKILL_GAP;
          this.bossSpecial(m, this.monsterDef.kind);
        } else if (m.skillTimer <= 0 && gapUnits <= this.monsterDef.skillRange) {
          m.skillTimer = m.skillCooldown;
          this.monsterGap = SKILL_GAP;
          const kind: ProjectileKind =
            this.monsterDef.kind === 'slime' ? 'goo' : this.monsterDef.kind === 'skeleton' ? 'bone' : 'trident';
          this.launch(kind, false, m.skillDamage);
          m.angry(800);
        }
      }

      // brilho do dourado
      if (this.monsterGolden) {
        this.sparkleTimer -= dt;
        if (this.sparkleTimer <= 0) {
          this.sparkleTimer = 0.18;
          const r = m.halfWidth * 1.6;
          const sp = this.add
            .star(m.x + Phaser.Math.Between(-r, r), m.centerY + Phaser.Math.Between(-r, r), 4, 1, 4, 0xffffff)
            .setDepth(33);
          this.tweens.add({ targets: sp, scale: 0, angle: 90, duration: 500, onComplete: () => sp.destroy() });
        }
      }

      // ataques básicos: só encostados
      if (this.state === 'fighting') {
        this.fightClock += dt;
        m.idle(this.fightClock);
        this.dragon.idle(this.fightClock);
        this.dragon.attackTimer -= dt * this.slowFactor;
        if (this.dragon.attackTimer <= 0) {
          this.dragon.attackTimer = this.dragon.attackInterval;
          this.dragonBasic();
        }
        m.attackTimer -= dt;
        if (m.attackTimer <= 0) {
          m.attackTimer = m.attackInterval;
          this.monsterBasic();
        }
      }

      // queimadura
      if (this.burn && m.alive) {
        this.burn.timer -= dt;
        if (this.burn.timer <= 0) {
          this.burn.timer += SKILLS.burn.tickInterval;
          this.burn.ticks--;
          const dmg = this.burn.dmg;
          if (this.burn.ticks <= 0) this.burn = null;
          this.hit(m, dmg, 'burn');
        }
      }
    }

    // fogo rosa queimando o dragão (especial do chefe diabinho)
    if (this.dragonBurn && this.dragon.alive) {
      this.dragonBurn.timer -= dt;
      if (this.dragonBurn.timer <= 0) {
        this.dragonBurn.timer += 1;
        this.dragonBurn.ticks--;
        const dmg = this.dragonBurn.dmg;
        if (this.dragonBurn.ticks <= 0) this.dragonBurn = null;
        this.hit(this.dragon, dmg, 'burn');
      }
    }

    this.updateProjectiles(dt);

    // barra de habilidades
    this.skillBar.setCooldown(1, this.cdFireball, st.fireballCooldown);
    this.skillBar.setCooldown(2, st.hasFlameClaw ? this.cdFlameClaw : 0, st.flameClawCooldown);
    this.skillBar.setCooldown(3, st.hasUltimate ? this.cdUltimate : 0, st.ultimateCooldown);

    // morte: contagem pra voltar sozinho
    if (this.state === 'dead' && this.deathPanel.visible) {
      this.deathTimer -= realDt;
      this.deathCountdown.setText(`Tentando o estágio de novo em ${Math.max(0, Math.ceil(this.deathTimer))}s`);
      if (this.deathTimer <= 0) this.returnToPhaseStart();
    }

    this.saveClock += realDt;
    if (this.saveClock > 1) {
      this.saveClock = 0;
      this.refreshHud();
      writeSave(this.snapshot());
    }
  }
}

// ---------------------------------------------------------------------
//  Skins (arte de cada personagem)
// ---------------------------------------------------------------------
/** Monstro colecionável: uma ilustração só, que balança ao andar e tomba ao morrer. */
const STARTER_HEIGHT = 88; // altura na tela, em pixels

function starterSkin(scene: Phaser.Scene, sp: Species): Skin {
  const key = fullKey(sp.id);
  const h = scene.textures.exists(key) ? scene.textures.get(key).getSourceImage().height : STARTER_HEIGHT;
  return { frames: [key], dead: key, fall: true, walk: 'step', sway: 5, pixelScale: 1, scale: STARTER_HEIGHT / h, flipX: !!sp.facesLeft };
}

function dragonSkin(character: CharacterId, form: number): Skin {
  if (character === 'shade') {
    const d = DK_FORMS[Math.min(2, form)];
    return {
      frames: d.walk,
      idle: d.idle,
      attack: d.attack,
      cast: d.cast,
      ult: d.ult,
      hurt: d.hurt,
      ko: d.ko,
      dead: d.dead,
      dead2: d.dead2,
      fall: d.fall,
      sway: d.sway || undefined,
      walk: 'step',
      pixelScale: 2 * (48 / DRAGON.size),
      mouth: d.mouth,
    };
  }
  if (form >= 2) {
    // forma final: dragão em pé (66×72), boca em ~ (58, 25)
    return {
      frames: ['finalD-walk1', 'finalD-walk2'],
      attack: 'finalD-attack',
      cast: 'finalD-cast',
      dead: 'finalD-dead',
      walk: 'step',
      pixelScale: 2 * (48 / DRAGON.size),
      mouth: { x: 58, y: 25 },
    };
  }
  const k = `dragon${form}`;
  return {
    frames: [`${k}-walk1`, `${k}-walk2`],
    attack: `${k}-attack`,
    cast: `${k}-cast`,
    dead: `${k}-dead`,
    walk: 'step',
    pixelScale: 2 * (48 / DRAGON.size),
  };
}

function monsterSkin(kind: MonsterKind, golden: boolean): Skin {
  if (kind === 'slime') {
    const k = golden ? 'slime-gold' : 'slime';
    return { frames: [`${k}-normal`], angry: `${k}-angry`, walk: 'hop', pixelScale: 2 };
  }
  if (kind === 'skeleton') {
    const k = golden ? 'skel-gold' : 'skel';
    return { frames: [`${k}-walk1`, `${k}-walk2`], angry: `${k}-angry`, walk: 'step', pixelScale: 2 };
  }
  const k = golden ? 'imp-gold' : 'imp';
  return { frames: [`${k}-fly1`, `${k}-fly2`], angry: `${k}-angry`, dead: `${k}-cry`, walk: 'fly', pixelScale: 2 };
}
