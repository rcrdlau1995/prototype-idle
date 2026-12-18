import Phaser from 'phaser';
import { FONT, H, W } from './ui';
import { sfx, setSfxEnabled } from './audio';
import { Settings, loadSettings, saveSettings } from './settings';
import { clearSave } from './save';
import { resetProfile } from './profile';

// =====================================================================
//  CAMADA FIXA DE INTERFACE — fica por cima de todas as telas.
//  Engrenagem fixa no canto: abre as Configurações, com as abas
//  "Geral" (som) e "Dev" (ferramentas de teste, ex.: resetar o jogo).
// =====================================================================

export const GEAR_X = W - 26;
export const GEAR_Y = 26;

type Tab = 'geral' | 'dev';

export class UIScene extends Phaser.Scene {
  private settings!: Settings;
  private panel!: Phaser.GameObjects.Container;
  private pages!: Record<Tab, Phaser.GameObjects.Container>;
  private tabButtons!: Record<Tab, Phaser.GameObjects.Text>;
  private sfxBtn!: Phaser.GameObjects.Text;
  private musicBtn!: Phaser.GameObjects.Text;
  private resetBtn!: Phaser.GameObjects.Text;
  private resetArmed = false;

  constructor() {
    super('ui');
  }

  create() {
    this.settings = loadSettings();
    setSfxEnabled(this.settings.sfx);
    this.buildGear();
    this.buildPanel();
    this.input.keyboard?.on('keydown-ESC', () => this.panel.visible && this.close());
  }

  // ------------------------------------------------------------------
  private buildGear() {
    const bg = this.add.rectangle(GEAR_X, GEAR_Y, 40, 40, 0x111827, 0.92).setStrokeStyle(2, 0x4b5563).setInteractive({ useHandCursor: true });
    const icon = this.add.image(GEAR_X, GEAR_Y, 'icon-gear').setScale(2.2);
    bg.on('pointerdown', () => {
      sfx('click');
      this.toggle();
    });
    bg.on('pointerover', () => {
      bg.setFillStyle(0x1f2937);
      this.tweens.add({ targets: icon, angle: icon.angle + 45, duration: 200 });
    });
    bg.on('pointerout', () => bg.setFillStyle(0x111827, 0.92));
  }

  private buildPanel() {
    const pw = 420;
    const ph = 290;
    const px = W / 2 - pw / 2;
    const py = H / 2 - ph / 2;
    const c = this.add.container(0, 0).setVisible(false);
    c.add(this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.6).setInteractive().on('pointerdown', () => this.close()));
    c.add(this.add.rectangle(W / 2, H / 2, pw, ph, 0x111827).setStrokeStyle(2, 0x4b5563).setInteractive());
    c.add(this.add.image(px + 26, py + 26, 'icon-gear').setScale(2));
    c.add(this.add.text(px + 48, py + 14, 'Configurações', { fontFamily: FONT, fontSize: '20px', color: '#ffffff', fontStyle: 'bold' }));
    c.add(this.button(px + pw - 82, py + 12, 'Fechar', '#7f1d1d', () => this.close()));

    // abas
    const tab = (x: number, label: string, t: Tab) =>
      this.add
        .text(x, py + 52, label, { fontFamily: FONT, fontSize: '13px', color: '#ffffff', backgroundColor: '#374151', padding: { x: 14, y: 6 } })
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => {
          sfx('click');
          this.showTab(t);
        });
    this.tabButtons = { geral: tab(px + 16, 'Geral', 'geral'), dev: tab(px + 96, 'Dev', 'dev') };
    c.add([this.tabButtons.geral, this.tabButtons.dev]);
    c.add(this.add.rectangle(px + 16, py + 84, pw - 32, 2, 0x374151).setOrigin(0));

    // aba Geral
    const geral = this.add.container(0, 0);
    const label = (y: number, t: string) => geral.add(this.add.text(px + 24, y, t, { fontFamily: FONT, fontSize: '16px', color: '#e5e7eb' }));
    label(py + 110, 'Som');
    label(py + 158, 'Música');
    geral.add(this.add.text(px + 24, py + 180, '(ainda não tem música no jogo)', { fontFamily: FONT, fontSize: '10px', color: '#6b7280' }));
    this.sfxBtn = this.button(px + pw - 140, py + 104, '', '#065f46', () => this.toggleSetting('sfx'));
    this.musicBtn = this.button(px + pw - 140, py + 152, '', '#065f46', () => this.toggleSetting('music'));
    geral.add([this.sfxBtn, this.musicBtn]);

    // aba Dev (ferramentas de teste)
    const dev = this.add.container(0, 0);
    dev.add(this.add.text(px + 24, py + 102, 'Ferramentas de teste', { fontFamily: FONT, fontSize: '14px', color: '#fca5a5', fontStyle: 'bold' }));
    dev.add(
      this.add.text(px + 24, py + 126, 'Apaga o perfil, os monstros e a jornada\ne volta pro começo (fala com o Doutor de novo).', {
        fontFamily: FONT, fontSize: '11px', color: '#9ca3af', lineSpacing: 3,
      }),
    );
    this.resetBtn = this.button(px + 24, py + 172, 'Resetar jogo', '#991b1b', () => this.reset());
    dev.add(this.resetBtn);
    dev.add(
      this.button(px + 24, py + 214, 'Abrir jornada antiga (dragão)', '#374151', () => {
        this.close();
        this.goTo('game');
      }),
    );

    c.add([geral, dev]);
    this.pages = { geral, dev };
    this.panel = c;
    this.renderSettings();
    this.showTab('geral');
  }

  private button(x: number, y: number, label: string, bg: string, onClick: () => void) {
    const b = this.add
      .text(x, y, label, { fontFamily: FONT, fontSize: '14px', color: '#ffffff', backgroundColor: bg, padding: { x: 10, y: 6 } })
      .setInteractive({ useHandCursor: true });
    b.on('pointerdown', () => {
      sfx('click');
      onClick();
    });
    b.on('pointerover', () => b.setAlpha(0.8));
    b.on('pointerout', () => b.setAlpha(1));
    return b;
  }

  private showTab(t: Tab) {
    for (const k of Object.keys(this.pages) as Tab[]) {
      this.pages[k].setVisible(k === t);
      this.tabButtons[k].setBackgroundColor(k === t ? '#c2410c' : '#374151');
    }
    this.disarmReset();
  }

  private toggleSetting(k: keyof Settings) {
    this.settings[k] = !this.settings[k];
    saveSettings(this.settings);
    setSfxEnabled(this.settings.sfx);
    this.renderSettings();
  }

  private renderSettings() {
    const set = (b: Phaser.GameObjects.Text, on: boolean) => b.setText(on ? 'Ligado' : 'Desligado').setBackgroundColor(on ? '#065f46' : '#4b5563');
    set(this.sfxBtn, this.settings.sfx);
    set(this.musicBtn, this.settings.music);
  }

  // ------------------------------------------------------------------
  //  Reset (pede confirmação: o primeiro clique arma, o segundo apaga)
  // ------------------------------------------------------------------
  private reset() {
    if (!this.resetArmed) {
      this.resetArmed = true;
      this.resetBtn.setText('Certeza? Clique de novo');
      this.time.delayedCall(3000, () => this.disarmReset());
      return;
    }
    this.disarmReset();
    clearSave();
    resetProfile();
    this.close();
    // fecha o que estiver aberto e volta pro laboratório (o Doutor começa do zero)
    this.goTo('lab');
  }

  /** Fecha a tela atual (laboratório, farm ou jornada antiga) e abre outra. */
  private goTo(key: 'lab' | 'farm' | 'game') {
    for (const k of ['game', 'farm', 'hunts', 'lab']) if (this.scene.isActive(k) || this.scene.isPaused(k)) this.scene.stop(k);
    this.scene.launch(key);
    this.scene.bringToTop();
  }

  private disarmReset() {
    this.resetArmed = false;
    this.resetBtn?.setText('Resetar jogo');
  }

  // ------------------------------------------------------------------
  open() {
    this.panel.setVisible(true);
    this.scene.bringToTop();
  }
  close() {
    this.panel.setVisible(false);
    this.disarmReset();
  }
  toggle() {
    if (this.panel.visible) this.close();
    else this.open();
  }
}
