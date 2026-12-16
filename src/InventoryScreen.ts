import Phaser from 'phaser';
import { CONSUMABLE_IDS, Inventory, ItemId, ITEMS, QuickSlot, SlotPick, Where, countOf, itemDesc, itemName, moveStack, sellQuote } from './items';
import { AUTO_USE, INVENTORY } from './config';
import { sfx } from './audio';
import { FONT, H, ItemCell, W, makeButton, makeGrid, shiftHeld, title } from './ui';

export interface InventoryHost {
  inv: () => Inventory;
  quick: () => QuickSlot[];
  setQuickItem: (i: number, id: ItemId | null) => void;
  toggleQuickAuto: (i: number) => void;
  changed: () => void; // depois de mover algo: salva e atualiza o resto
  sell: (picks: SlotPick[]) => number; // vende em lote; devolve o ouro ganho
}

/** Baú: "Armazém" e "Dropados" lado a lado (clique move a pilha) + os 3 atalhos de consumíveis. */
export class InventoryScreen {
  private root: Phaser.GameObjects.Container;
  private grids: Record<Where, ItemCell[]> = { bag: [], storage: [] };
  private caps: Record<Where, Phaser.GameObjects.Text>;
  private info: Phaser.GameObjects.Text;
  private cards: { cell: ItemCell; name: Phaser.GameObjects.Text; rule: Phaser.GameObjects.Text; auto: Phaser.GameObjects.Text }[] = [];
  private picker: Phaser.GameObjects.Container;
  private pickerCells: ItemCell[] = [];
  private pickerFor = -1;
  private sellMode = false;
  private picks = new Set<string>(); // "bag:3"
  private sellBtn!: Phaser.GameObjects.Text;
  private sellBar!: Phaser.GameObjects.Container;
  private sellInfo!: Phaser.GameObjects.Text;
  private doSellBtn!: Phaser.GameObjects.Text;
  private armed = false;

  constructor(private scene: Phaser.Scene, private host: InventoryHost) {
    const s = scene;
    this.root = s.add.container(0, 0).setDepth(210).setVisible(false);
    this.root.add(s.add.rectangle(W / 2, H / 2, W, H, 0x05070d, 0.96).setInteractive());
    title(s, this.root, 'icon-chest', 'Inventário', 'Clique num item pra mandar pro outro lado · Shift + clique manda só 1 · Iguais ficam juntos');
    this.root.add(makeButton(s, W - 130, 14, 'Fechar (I)', '#7f1d1d', () => this.close()));
    this.sellBtn = makeButton(s, W - 300, 14, 'Vender', '#b45309', () => this.setSellMode(!this.sellMode));
    this.root.add(this.sellBtn);

    const panel = (where: Where, x: number, label: string, hint: string) => {
      this.root.add(s.add.rectangle(x, 74, 380, 330, 0x111827).setOrigin(0).setStrokeStyle(2, 0x374151));
      this.root.add(s.add.text(x + 14, 82, label, { fontFamily: FONT, fontSize: '18px', color: '#ffffff', fontStyle: 'bold' }));
      this.root.add(s.add.text(x + 14, 104, hint, { fontFamily: FONT, fontSize: '10px', color: '#9ca3af' }));
      const cap = s.add.text(x + 366, 84, '', { fontFamily: FONT, fontSize: '13px', color: '#facc15' }).setOrigin(1, 0);
      this.root.add(cap);
      const cells = makeGrid(s, this.root, x + 19, 124, 6, 5, 52, 6);
      cells.forEach((c, i) =>
        c.on(
          (p) => (this.sellMode ? this.togglePick(where, i) : this.transfer(where, i, shiftHeld(p) ? 1 : undefined)),
          () => this.showInfo(c),
          () => this.info.setText(''),
        ),
      );
      this.grids[where] = cells;
      return cap;
    };
    const capStorage = panel('storage', 40, 'Armazém', 'Seus itens guardados.');
    const capBag = panel('bag', 540, 'Dropados', 'O que cai dos monstros chega aqui.');
    this.caps = { storage: capStorage, bag: capBag };

    this.root.add(s.add.text(480, 226, '◄ ►', { fontFamily: FONT, fontSize: '28px', color: '#6b7280' }).setOrigin(0.5));
    this.root.add(s.add.text(480, 256, 'clique\npra mover', { fontFamily: FONT, fontSize: '11px', color: '#6b7280', align: 'center' }).setOrigin(0.5, 0));

    this.info = s.add.text(40, 412, '', { fontFamily: FONT, fontSize: '13px', color: '#e5e7eb', wordWrap: { width: 880 } });
    this.root.add(this.info);

    // barra de venda (aparece no modo Vender)
    this.sellBar = s.add.container(0, 0).setVisible(false);
    this.root.add(this.sellBar);
    this.sellBar.add(s.add.rectangle(40, 408, 880, 28, 0x3a2410).setOrigin(0).setStrokeStyle(2, 0xb45309));
    this.sellInfo = s.add.text(50, 414, '', { fontFamily: FONT, fontSize: '13px', color: '#fde68a' });
    this.sellBar.add(this.sellInfo);
    this.sellBar.add(makeButton(s, 520, 409, 'Marcar Dropados', '#374151', () => this.markAll('bag'), 11));
    this.sellBar.add(makeButton(s, 645, 409, 'Marcar Armazém', '#374151', () => this.markAll('storage'), 11));
    this.sellBar.add(makeButton(s, 771, 409, 'Limpar', '#374151', () => { this.picks.clear(); this.armed = false; this.refresh(); }, 11));
    this.doSellBtn = makeButton(s, 839, 409, 'VENDER', '#15803d', () => this.confirmSell(), 11);
    this.sellBar.add(this.doSellBtn);

    this.root.add(s.add.text(40, 440, 'Atalhos de uso (teclas 1, 2 e 3) — clique no quadrado pra escolher o item', { fontFamily: FONT, fontSize: '12px', color: '#9ca3af' }));
    for (let i = 0; i < INVENTORY.quickSlots; i++) {
      const x = 40 + i * 300;
      const y = 460;
      this.root.add(s.add.rectangle(x, y, 280, 66, 0x111827).setOrigin(0).setStrokeStyle(2, 0x374151));
      const cell = new ItemCell(s, this.root, x + 8, y + 7, 52);
      cell.on(() => this.openPicker(i, x, y));
      const name = s.add.text(x + 70, y + 7, '', { fontFamily: FONT, fontSize: '13px', color: '#ffffff', fontStyle: 'bold' });
      const rule = s.add.text(x + 70, y + 25, '', { fontFamily: FONT, fontSize: '10px', color: '#9ca3af', wordWrap: { width: 200 } });
      const auto = makeButton(s, x + 70, y + 38, '', '#374151', () => {
        host.toggleQuickAuto(i);
        this.refresh();
      }, 11);
      auto.setPadding(6, 3);
      this.root.add([name, rule, auto]);
      this.cards.push({ cell, name, rule, auto });
    }

    // seletor de item do atalho (abre em cima do cartão)
    this.picker = s.add.container(0, 0).setVisible(false);
    this.root.add(this.picker);
    this.picker.add(s.add.rectangle(0, 0, 316, 70, 0x0b1220).setOrigin(0).setStrokeStyle(2, 0xfacc15));
    const opts: (ItemId | null)[] = [...CONSUMABLE_IDS, null];
    opts.forEach((id, k) => {
      const c = new ItemCell(s, this.picker, 8 + k * 60, 9, 52);
      c.on(
        () => {
          this.host.setQuickItem(this.pickerFor, id);
          this.closePicker();
          this.refresh();
        },
        () => this.info.setText(id ? `${ITEMS[id].name}: ${ITEMS[id].desc}` : 'Deixar o atalho vazio'),
        () => this.info.setText(''),
      );
      (c as ItemCell & { opt?: ItemId | null }).opt = id;
      this.pickerCells.push(c);
    });
  }

  get isOpen() {
    return this.root.visible;
  }
  open() {
    this.root.setVisible(true);
    this.closePicker();
    this.refresh();
  }
  close() {
    this.root.setVisible(false);
    this.closePicker();
  }
  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  private setSellMode(on: boolean) {
    this.sellMode = on;
    this.picks.clear();
    this.armed = false;
    this.closePicker();
    this.refresh();
  }

  private togglePick(where: Where, i: number) {
    if (!this.host.inv()[where][i]) return;
    const k = `${where}:${i}`;
    if (this.picks.has(k)) this.picks.delete(k);
    else this.picks.add(k);
    this.armed = false;
    sfx('click');
    this.refresh();
  }

  private markAll(where: Where) {
    const slots = this.host.inv()[where];
    slots.forEach((st, i) => st && this.picks.add(`${where}:${i}`));
    this.armed = false;
    this.refresh();
  }

  private pickList(): SlotPick[] {
    return [...this.picks].map((k) => {
      const [w, i] = k.split(':');
      return { where: w as Where, index: Number(i) };
    });
  }

  private confirmSell() {
    const list = this.pickList();
    const q = sellQuote(this.host.inv(), list);
    if (!q.items) return;
    if (q.rare && !this.armed) {
      this.armed = true; // runa verde/azul no meio: pede um segundo clique
      this.refresh();
      this.scene.time.delayedCall(3000, () => {
        this.armed = false;
        this.refresh();
      });
      return;
    }
    const gold = this.host.sell(list);
    sfx('coin');
    this.picks.clear();
    this.armed = false;
    this.info.setText(`Vendido por ${gold} ouro!`);
    this.refresh();
  }

  private showInfo(c: ItemCell) {
    if (c.stack) this.info.setText(`${itemName(c.stack)} — ${itemDesc(c.stack)}`);
    else this.info.setText('');
  }

  private transfer(from: Where, index: number, count?: number) {
    const moved = moveStack(this.host.inv(), from, index, count);
    if (moved > 0) {
      sfx('click');
      this.host.changed();
    } else if (this.host.inv()[from][index]) {
      this.info.setText(`${from === 'bag' ? 'Armazém' : 'Dropados'} está cheio!`);
    }
  }

  private openPicker(i: number, x: number, y: number) {
    if (this.pickerFor === i && this.picker.visible) {
      this.closePicker();
      return;
    }
    this.pickerFor = i;
    this.picker.setPosition(Math.min(x, W - 336), y - 76).setVisible(true);
    this.refresh();
  }
  private closePicker() {
    this.picker.setVisible(false);
    this.pickerFor = -1;
  }

  refresh() {
    if (!this.isOpen) return;
    const inv = this.host.inv();
    (['storage', 'bag'] as Where[]).forEach((w) => {
      this.grids[w].forEach((c, i) => c.set(inv[w][i]));
      const used = inv[w].filter(Boolean).length;
      this.caps[w].setText(`${used}/${inv[w].length}`);
      this.caps[w].setColor(used >= inv[w].length ? '#f87171' : '#facc15');
    });
    // modo vender: marca as células escolhidas e mostra o total
    for (const k of [...this.picks]) {
      const [w, i] = k.split(':');
      if (!inv[w as Where][Number(i)]) this.picks.delete(k);
    }
    (['storage', 'bag'] as Where[]).forEach((w) => this.grids[w].forEach((c, i) => c.setSelected(this.sellMode && this.picks.has(`${w}:${i}`))));
    this.sellBtn.setText(this.sellMode ? 'Sair do vender' : 'Vender').setBackgroundColor(this.sellMode ? '#7c2d12' : '#b45309');
    this.sellBar.setVisible(this.sellMode);
    if (this.sellMode) {
      const q = sellQuote(inv, this.pickList());
      this.sellInfo.setText(q.items ? `${this.picks.size} espaço(s) · ${q.items} item(ns) = ${q.gold} ouro${q.rare ? '  (tem runa rara!)' : ''}` : 'Clique nos itens pra marcar e depois em VENDER');
      this.doSellBtn.setText(this.armed ? 'CERTEZA?' : 'VENDER').setBackgroundColor(q.items ? (this.armed ? '#b91c1c' : '#15803d') : '#4b5563');
    }
    const quick = this.host.quick();
    this.cards.forEach((card, i) => {
      const q = quick[i];
      const id = q.id;
      card.cell.set(id ? { id, count: 1 } : null);
      if (id) card.cell.setCount(countOf(inv, id));
      card.name.setText(id ? ITEMS[id].name : 'Vazio');
      let rule = 'Sem item.';
      if (id === 'slimeGoo' || id === 'potionRed') rule = `Auto: vida abaixo de ${Math.round(AUTO_USE.healBelowPct * 100)}%`;
      else if (id) rule = 'Auto: em luta, sem efeito ativo';
      card.rule.setText(rule);
      card.auto.setText(q.auto ? 'Auto: LIGADO' : 'Auto: desligado').setBackgroundColor(q.auto ? '#15803d' : '#374151');
    });
    if (this.picker.visible) {
      this.pickerCells.forEach((c) => {
        const id = (c as ItemCell & { opt?: ItemId | null }).opt ?? null;
        c.set(id ? { id, count: 1 } : null);
        if (id) c.setCount(countOf(inv, id));
        c.setSelected(quick[this.pickerFor]?.id === id);
      });
    }
  }
}
