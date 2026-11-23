# Dragon Idle: protótipo v0.1

Jogo idle em **Phaser 4 + TypeScript + Vite**. Um bebê dragão (quadrado) farma monstros sozinho, fase após fase.

## Rodar no seu PC

Precisa do Node 18 ou mais novo.

```bash
npm install
npm run dev      # abre em http://localhost:5173 com hot reload
```

Outros comandos:

```bash
npm run build    # gera dist/index.html (um arquivo só, com tudo embutido)
npm run sim      # simula horas de jogo e mostra fase/nível alcançados
npm run sim -- 0.10 0.06   # testa outro crescimento de vida/dano por fase
npm test         # testes unitários (Vitest) das regras: XP, stats, talentos, biomas
```

Teste de estresse (opcional, precisa de Python + Playwright): `python tools/stress-test.py 90` roda o jogo em 10x clicando em tudo e acusa erros ou travamentos.

## Anti-travamento

- Se acontecer um erro durante o jogo, ele salva e recarrega a cena sozinho, na mesma fase (aparece "Recuperado de um erro").
- Um vigia confere a cada segundo se o jogo está andando. Se parar por 2 segundos, ele destrava o loop e recarrega do save.
- No console do navegador, `window.__game` dá acesso ao jogo pra depurar.

Pra jogar no celular: rode `npx vite --host` e abra o endereço "Network" que aparece, com o celular no mesmo Wi-Fi.

## Onde mexer

| Arquivo | O que tem |
|---|---|
| `src/config.ts` | **Todos os números**: vida, dano, recargas, XP, fases, despertares |
| `src/balance.ts` | Fórmulas (XP por nível, stats por nível e por fase) |
| `src/GameScene.ts` | O jogo: cenário, combate, projéteis, HUD, fases |
| `src/Fighter.ts` | Um lutador (quadrado + olho + barra de vida, coroa, brilho dourado) |
| `src/talents.ts` | **Árvore de talentos**: efeitos, requisitos, custos |
| `src/TalentScreen.ts` | Tela da árvore de talentos |
| `src/SkillBar.ts` / `src/icons.ts` | Barra das 4 habilidades e ícones |
| `src/Scenery.ts` | Os 4 biomas |
| `src/save.ts` | Save automático no navegador |
| `sim/simulate.ts` | Simulador de balanceamento |

## Regras atuais

- Dragão: 100 de vida, 3 de ataque, bola de fogo de 10 de dano com 5 s de recarga. Por nível ganha +1 de ataque e +3 de vida.
- Monstros (slime, esqueleto, diabinho): 10 de vida, 1 de dano, 3 na habilidade. Por fase ganham +12% de vida e +8% de dano.
- Gosma do slime: deixa o dragão 25% mais lento (andar e atacar) por 3 s.
- Cada monstro dá 1 XP e 1 de ouro. Cada fase tem 10 monstros, um de cada vez.
- XP por nível: 30 nos níveis 1–10, 50 nos níveis 11–20, 70 nos 21–30, e assim por diante.
- Despertares: no nível 20 o dragão fica 25% maior; no nível 45 fica 55% maior e ganha aura de fogo.
- Se o dragão morrer, volta pro começo da fase sem perder nada. Ao mudar de fase ele recupera 15% da vida máxima.
- Distâncias em unidades (1 unidade = 6 px; a tela tem 160). Ataque básico: 8. Bola de fogo: 50. Osso e tridente: 40. Gosma: 60.
- Dragão e monstro andam um na direção do outro; habilidades disparam assim que o alvo entra no alcance.

Regras completas: documento "Dragon Idle: Regras do Jogo".
