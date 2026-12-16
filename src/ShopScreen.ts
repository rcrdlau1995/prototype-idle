import Phaser from 'phaser';
import { Inventory, ITEMS, ItemId, Owned, SHOP_BUY_IDS, buyPrice, itemDesc, itemName, listOwned, sellPrice } from './items';
import { sfx } from './audio';
import { FONT, H, ItemCell, W, makeButton, title } from './ui';

export interface ShopHost {
  inv: () => Inventory;
  gold: () => number;
  buy: (id: (typeof SHOP_BUY_IDS)[number]) => string | null; // devolve mensagem de erro, ou null se deu certo
  sell: (key: string, n: number) => void;
}

const ROWS = 7;

/** Loja com duas abas: Comprar (consumíveis) e Vender (qualquer item do inventário). */
export class ShopScreen {
  private root: Phaser.GameObjects.Container;
  private tab: 'buy' | 'sell' = 'buy';
  private tabBtns: Phaser.GameObjects.Text[] = [];
  private body: Phaser.GameObjects.Container;
  private goldText: Phaser.GameObjects.Text;
  private msg: Phaser.GameObjects.Text;
  private page = 0;

  constructor(private scene: Phaser.Scene, private host: ShopHost) {
    const s = scene;
    this.root = s.add.container(0, 0).setDepth(210).setVisible(false);
    this.root.add(s.add.rectangle(W / 2, H / 2, W, H, 0x05070d, 0.96).setInteractive());
    title(s, this.root, 'icon-shop', 'Loja', 'Compre consumíveis ou venda o que você dropou');
    this.root.add(makeButton(s, W - 130, 14, 'Fechar (L)', '#7f1d1d', () => this.close()));
    this.goldText = s.add.text(W - 150, 50, '', { fontFamily: FONT, fontSize: '16px', color: '#facc15', fontStyle: 'bold' }).setOrigin(1, 0);
    this.root.add(this.goldText);

    this.tabBtns = [
      makeButton(s, 40, 76, 'Comprar', '#1d4ed8', () => this.setTab('buy'), 15),
      makeButton(s, 140, 76, 'Vender', '#1d4ed8', () => this.setTab('sell'), 15),
    ];
    this.root.add(this.tabBtns);
    this.msg = s.add.text(260, 82, '', { fontFamily: FONT, fontSize: '12px', color: '#fca5a5' });
    this.root.add(this.msg);

    this.root.add(s.add.rectangle(40, 116, 880, 400, 0x111827).setOrigin(0).setStrokeStyle(2, 0x374151));
    this.body = s.add.container(0, 0);
    this.root.add(this.body);
  }

  get isOpen() {
    return this.root.visible;
  }
  open() {
    this.root.setVisible(true);
    this.msg.setText('');
    this.refresh();
  }
  close() {
    this.root.setVisible(false);
  }
  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }
  private setTab(t: 'buy' | 'sell') {
    this.tab = t;
    this.page = 0;
    this.msg.setText('');
    this.refresh();
  }
  private say(t: string) {
    this.msg.setText(t);
  }

  refresh() {
    if (!this.isOpen) return;
    this.goldText.setText(`Ouro: ${this.host.gold()}`);
    this.tabBtns.forEach((b, i) => b.setBackgroundColor((i === 0) === (this.tab === 'buy') ? '#1d4ed8' : '#374151'));
    this.body.removeAll(true);
    if (this.tab === 'buy') this.drawBuy();
    else this.drawSell();
  }

  private drawBuy() {
    const s = this.scene;
    const inv = this.host.inv();
    const gold = this.host.gold();
    SHOP_BUY_IDS.forEach((id, i) => {
      const y = 130 + i * 76;
      this.body.add(s.add.rectangle(54, y, 852, 66, 0x1b2434).setOrigin(0).setStrokeStyle(1, 0x374151));
      const cell = new ItemCell(s, this.body, 62, y + 7, 52);
      cell.set({ id, count: 1 });
      this.body.add(s.add.text(130, y + 10, ITEMS[id].name, { fontFamily: FONT, fontSize: '16px', color: '#ffffff', fontStyle: 'bold' }));
      this.body.add(s.add.text(130, y + 34, ITEMS[id].desc, { fontFamily: FONT, fontSize: '12px', color: '#9ca3af' }));
      const have = listOwned(inv, (x) => x.id === id).reduce((n, o) => n + o.stack.count, 0);
      this.body.add(s.add.text(660, y + 12, `Você tem: ${have}`, { fontFamily: FONT, fontSize: '12px', color: '#9ca3af' }));
      const price = buyPrice(id);
      const can = gold >= price;
      const btn = makeButton(s, 770, y + 16, `Comprar  ${price}`, can ? '#15803d' : '#4b5563', () => {
        const err = this.host.buy(id);
        if (err) this.say(err);
        else {
          this.say('');
          sfx('coin');
        }
        this.refresh();
      }, 13);
      this.body.add(btn);
    });
    this.body.add(s.add.text(62, 130 + 3 * 76 + 6, 'Mais abas de itens chegam depois (equipamentos, materiais…).', { fontFamily: FONT, fontSize: '11px', color: '#6b7280' }));
  }

  private drawSell() {
    const s = this.scene;
    const owned: Owned[] = listOwned(this.host.inv());
    const pages = Math.max(1, Math.ceil(owned.length / ROWS));
    this.page = Math.max(0, Math.min(pages - 1, this.page));
    if (!owned.length) {
      this.body.add(s.add.text(480, 300, 'Você não tem nada pra vender.', { fontFamily: FONT, fontSize: '16px', color: '#9ca3af' }).setOrigin(0.5));
      return;
    }
    owned.slice(this.page * ROWS, this.page * ROWS + ROWS).forEach((o, i) => {
      const y = 126 + i * 50;
      const st = o.stack;
      this.body.add(s.add.rectangle(54, y, 852, 46, 0x1b2434).setOrigin(0).setStrokeStyle(1, 0x374151));
      const cell = new ItemCell(s, this.body, 58, y + 3, 40, 2);
      cell.set(st);
      this.body.add(s.add.text(110, y + 5, itemName(st), { fontFamily: FONT, fontSize: '13px', color: '#ffffff', fontStyle: 'bold' }));
      this.body.add(s.add.text(110, y + 25, itemDesc(st), { fontFamily: FONT, fontSize: '10px', color: '#9ca3af' }));
      const price = sellPrice(st);
      this.body.add(s.add.text(600, y + 14, `${price} cada`, { fontFamily: FONT, fontSize: '12px', color: '#facc15' }));
      this.body.add(
        makeButton(s, 690, y + 8, 'Vender 1', '#b45309', () => {
          this.host.sell(o.key, 1);
          sfx('coin');
          this.refresh();
        }, 11),
      );
      if (st.count > 1)
        this.body.add(
          makeButton(s, 780, y + 8, `Tudo (${st.count}) = ${price * st.count}`, '#b45309', () => {
            this.host.sell(o.key, st.count);
            sfx('coin');
            this.refresh();
          }, 11),
        );
    });
    if (pages > 1) {
      this.body.add(s.add.text(480, 484, `página ${this.page + 1}/${pages}`, { fontFamily: FONT, fontSize: '12px', color: '#9ca3af' }).setOrigin(0.5, 0));
      this.body.add(makeButton(s, 400, 480, '◄', '#374151', () => { this.page--; this.refresh(); }, 12));
      this.body.add(makeButton(s, 540, 480, '►', '#374151', () => { this.page++; this.refresh(); }, 12));
    }
  }
}
export type { ItemId };
