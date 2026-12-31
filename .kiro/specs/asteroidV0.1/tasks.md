# Plano de Implementação: asteroidV0.1

## Visão geral

Implementação em JavaScript puro com Vite, começando pelo núcleo puro (testável com fast-check) e ligando os adaptadores no fim. Cada tarefa cita os requisitos e as propriedades do `design.md`. Estrutura de pastas em `.kiro/steering/structure.md`.

A partida é uma corrida por um mapa de nós (combate, evento, loja, mini chefe e chefe). A build vem de recompensas de combate, eventos e da loja do mapa. A loja permanente libera melhorias e modelos de nave.

## Tarefas

## Ordem de trabalho (definida pelo autor)

Fazer nesta ordem e só passar à próxima quando a anterior estiver fechada. Depois das três, rodar <registro>.

1. **Mecânicas de jogo (fundação):** slots de modificação no spec (requisitos e design), drones com recarga (proteção gira e dá dano, tiro atira e entra em recarga), opções do escudo (dano, refletor, dimensão), Impulso (dano, desaparece), bug da rebatida (aguarda relato do autor), tarefa 9 (mapa, corrida, recompensas, eventos, loja da partida), tarefa 12.1 (Simulation.step).
2. **Sistemas:** tarefas 10 (pontuação, moeda, loja permanente), 11 (salvamento), 12.2 (laço e máquina de telas), 14.8 (fluxo de telas), 14.5 (configuração).
3. **Design (visual e som):** aparência própria dos tiros por modificação, renderer, HUD, partículas, áudio, telas desenhadas (14.1 a 14.4, 14.6).
- [x] 1. Preparar o projeto
  - Instalar Node.js (LTS), rodar `npm install` e confirmar que `npm test` e `npm run dev` iniciam.
  - Criar `core/vec2.js`, `core/rng.js` (gerador com semente, ex.: mulberry32) e `core/config.js` com `GameConfig`.
  - Criar `tests/helpers/` com o `StorageAdapter` em memória e o esqueleto dos arbitraries.
  - _Requisitos: 16.3_

- [x] 2. Física e controle da nave
  - [x] 2.1 Implementar `wrap` e `stepShip` (rotação, propulsão, atrito, limite de velocidade)
    - _Requisitos: 1.1, 1.2, 1.3, 1.4, 1.5_
  - [x] 2.2 Testes de propriedade: Properties 1, 2, 3 e 4
    - _Requisitos: 1.1 a 1.5, 2.5, 3.5_
  - [x] 2.3 Acrescentar o Impulso ao `stepShip` (`dash` na entrada, `dashTimer`, `dashCooldown`, `dashDir`; campos ausentes valem zero) e os valores em `GameConfig`
    - _Requisitos: 17.1, 17.2, 17.3, 17.4_
  - [x] 2.4 Testes de propriedade: Property 33
    - _Requisitos: 17.1, 17.2, 17.3_

- [x] 3. Disparo e projéteis
  - [x] 3.1 Implementar disparo com recarga e remoção por alcance
    - _Requisitos: 2.1, 2.2, 2.4_
  - [x] 3.2 Testes de propriedade: Properties 5 e 7
    - _Requisitos: 2.1, 2.2, 2.4_

- [x] 4. Asteroides, colisões e dano
  - [x] 4.1 Implementar `splitAsteroid`
    - _Requisitos: 3.1, 3.2, 3.3_
  - [x] 4.2 Implementar `detectCollisions` e `resolveCollisions` (círculos, com wrap), dano, invulnerabilidade de 1,5 s e fim de partida. Incluir rebatida de projétil (`bouncesLeft`) quando o valor for maior que zero
    - _Requisitos: 2.3, 3.4, 4.1, 4.2, 4.3, 4.4, 6.15_
  - [x] 4.3 Testes de propriedade: Properties 6, 8, 9, 11 e 12
    - _Requisitos: 2.3, 3.2, 3.3, 3.4, 4.2 a 4.4_
  - [x] 4.4 Divisão do asteroide: médio vira 3 pequenos e os fragmentos recebem impulso (`splitCount` e `splitImpulse` em `GameConfig`); atualizar a Property 8
    - _Requisitos: 3.2, 3.6_

- [x] 5. Checkpoint: rodar `npm test` e confirmar que tudo passa. Dúvidas, perguntar ao autor.

- [x] 6. Ondas, inimigos e chefe
  - [x] 6.1 Implementar `WaveGenerator` (`generate` e `difficultySpec` com três níveis, de uma a cinco ondas por nó) e distância mínima de spawn
    - _Requisitos: 5.1 a 5.5, 7.4, 19.1, 19.2_
  - [x] 6.2 Implementar `stepEnemy` (caçador e atirador) e `stepBoss` (leque e anel, perfis `miniBoss` e `boss`)
    - _Requisitos: 7.1, 7.2, 7.3, 8.1, 8.2_
  - [x] 6.3 Testes de propriedade: Properties 13, 14, 19 e 20
    - _Requisitos: 5.4, 5.5, 7.2, 7.4, 8.1, 19.2_

- [x] 7. Modelos de nave e build
  - [x] 7.1 Implementar `ShipModels` (três modelos, limites por atributo) e a criação da nave a partir do modelo
    - _Requisitos: 4.1, 24.1, 24.2, 24.3, 24.5_
  - [x] 7.2 Implementar `computeStats`, `isComplete`, `addOrEvolve`, `removeUpgrade` e o catálogo inicial (pelo menos oito itens, um por categoria, adjetivo de rebatida e subcategorias de Ajuda)
    - _Requisitos: 6.3, 6.4, 6.5, 6.8 a 6.15, 22.1 a 22.4_
  - [x] 7.3 Implementar drones (seguem a nave e atiram em alvos no alcance)
    - _Requisitos: 22.2, 22.5_
  - [x] 7.4 Implementar o escudo de impacto (recarga, adjetivos refletor e de dano) na resolução de colisões
    - _Requisitos: 22.6 a 22.10_
  - [x] 7.5 Testes de propriedade: Properties 10, 16, 17, 39, 40 e 41
    - _Requisitos: 4.1, 6.4, 6.6, 6.11, 6.12, 22.5 a 22.10, 24.1 a 24.5_
  - [x] 7.6 Superaquecimento da arma, cinco raridades e modos de tiro (múltiplo comum e épico, metralhadora, esfera), com testes unitários
    - _Requisitos: 2.6 a 2.9, 6.9, 22.3, 22.13_
  - [x] 7.7 Testes de propriedade: Property 42 (superaquecimento) e Property 43 (explosão da esfera)
    - _Requisitos: 2.6, 2.7, 22.3_

- [x] 8. Power-ups temporários: removida a pedido do autor (Requisito 9 removido)

- [x] 9. Mapa, corrida, recompensas, eventos e loja da partida
  - [x] 9.1 Implementar `generateMap` e `nextNodes` (camadas em losango, camadas fixas de loja e mini chefe)
    - _Requisitos: 18.1 a 18.6_
  - [x] 9.2 Implementar `RunFlow`: `startRun`, `enterNode`, `completeNode`
    - _Requisitos: 5.2, 5.3, 8.4, 18.2_
  - [x] 9.3 Implementar `rollCombatReward`
    - _Requisitos: 23.1 a 23.6_
  - [x] 9.4 Implementar `rollStock`, `buyFromStock`, `rerollCost` e `reroll`
    - _Requisitos: 21.1 a 21.6_
  - [x] 9.5 Implementar `rollEvent` e `applyEventOption`, com catálogo de eventos em configuração (vazio é válido)
    - _Requisitos: 20.1 a 20.5_
  - [x] 9.6 Testes de propriedade: Properties 15, 34, 35, 36, 37 e 38
    - _Requisitos: 6.5, 18.1 a 18.5, 20.1 a 20.5, 21.1 a 21.6, 23.1 a 23.6_

- [x] 10. Pontuação, moeda e loja permanente
  - [x] 10.1 Implementar `pointsFor`, `nodeCoins`, `maybeCoinDrop`, `finishRun` e `purchase` (melhorias e modelos)
    - _Requisitos: 10.1 a 10.5, 11.1 a 11.8_
  - [x] 10.2 Testes de propriedade: Properties 24, 25, 26 e 27
    - _Requisitos: 10.1, 10.2, 10.3, 10.5, 11.2, 11.3, 11.4, 19.3_

- [x] 11. Salvamento
  - [x] 11.1 Implementar `printProgress`, `parseProgress` (versão 2, erro com `field`), `SaveSystem` e o adaptador de `localStorage`
    - _Requisitos: 12.1 a 12.8_
  - [x] 11.2 Testes de propriedade: Properties 28, 29 e 30
    - _Requisitos: 12.3, 12.4 a 12.8_

- [x] 12. Simulação e laço de jogo
  - [x] 12.1 Implementar `Simulation.step` na ordem definida no design, com impulso, drones e fim de nó, e emitir `GameEvent`
    - Feito: step em core/simulation.js (combate, fim de onda com waves.clearDelay, fim de nó, eventos shot e dash). Drop de moeda (maybeCoinDrop) feito na 10.1.
    - _Requisitos: 2.1 a 4.4, 5.2, 5.3, 8.4, 17.1_
  - [x] 12.2 Implementar `GameLoop` com passo fixo de 1/120 s, acumulador limitado e máquina de telas conforme o esquema docs/referencias/telas.png (ver 14.8), além de escolha de modelo, recompensa, evento, loja da partida, pausa, resumo e loja permanente
    - _Requisitos: 5.2, 5.3, 14.1 a 14.5, 16.2, 16.3, 18.2_
  - [x] 12.3 Testes de propriedade: Properties 31 e 32. Testes unitários das transições de tela e do chefe (8.4)
    - _Requisitos: 14.3, 16.3_

- [x] 13. Checkpoint: rodar `npm test` e confirmar que tudo passa.

- [x] 14. Adaptadores e interface
  - [x] 14.1 Entrada de teclado (inclui tecla de impulso), `Renderer` Canvas 2D, efeitos de partículas e piscar na invulnerabilidade
    - _Requisitos: 4.5, 15.2, 15.3, 17.1_
  - [x] 14.2 `buildHud`, `formatUpgradeOption`, `formatShopEntry` e `formatSummary`; telas de mapa, escolha de modelo, recompensa, evento, loja da partida, loja permanente e resumo
    - _Requisitos: 5.6, 6.7, 8.3, 10.4, 11.1, 13.1 a 13.3, 18.6_
  - [ ] 14.3 Testes de propriedade: Property 18. Testes unitários do HUD
    - _Requisitos: 6.7, 10.4, 11.1, 13.1_
  - [x] 14.4 `AudioPlayer` com Web Audio, controle de volume no menu e música em repetição
    - _Requisitos: 15.1, 15.4, 15.5_
  - [x] 14.5 Configuração de jogo: `settings.json` em `src/assets/conf/`, `app/settings.js` (`detectInput`, `fitScale`, `parseSettings`), gravação em `asteroid.settings`
    - Feito só a parte lógica. A gravação em localStorage (steroid.settings) e a leitura de controle/toque ficam para depois (14.6 e 14.4).
    - _Requisitos: 25.1, 25.5, 26.1 a 26.4_
  - [x] 14.6 `InputAdapter` com controle (Gamepad API) e toque, controles na tela em modo toque, escala do canvas ao redimensionar
    - _Requisitos: 25.2, 25.3, 25.4, 26.2_
  - [x] 14.7 Testes unitários de `detectInput`, `fitScale` e `parseSettings`
    - _Requisitos: 25.1, 25.5, 26.1, 26.3_

  - [x] 14.8 Telas e fluxo do esquema do autor (docs/referencias/telas.png), nesta ordem: Menu → Jogo → cutscene → Arena (combate) → Mapa. Do Mapa: Info da nave, Config, nó de Boss e volta para a Arena do próximo nó. O Boss é uma Arena de combate com a mecânica do chefe, não uma tela própria. Game over volta ao Menu. O tutorial da arena foi riscado pelo autor: não fazer. Cutscene, Info da nave e Config entram como telas simples (a cutscene pode ser um quadro estático até haver arte)
    - A Build tem interações próprias: nesta tarefa só deixar o sistema pronto (pp/screens.js com as transições testadas), sem tela de edição da build
    - Testes unitários de cada transição, inclusive game over → menu e volta do Info/Config ao Mapa
    - _Requisitos: 14.1 a 14.5, 18.2_
- [ ] 15. Verificação final
  - Teste de carga com 100 entidades (16.1) e teste de latência de entrada (16.2).
  - Teste manual no navegador: invulnerabilidade, barra do chefe, impulso, mapa, loja do mapa, volume, persistência após recarregar a página.
  - Rodar `npm test` e `npm run build`.
  - _Requisitos: 4.5, 8.3, 15.4, 15.5, 16.1, 16.2, 17.1_

## Notas

- Os testes de propriedade usam fast-check com no mínimo 100 execuções e o comentário `Feature: asteroidV0.1, Property N: ...`.
- Valores numéricos de balanceamento são iniciais e ajustáveis em `GameConfig`.
- Escudo é subcategoria de Ajuda (22.6). O catálogo de eventos fica vazio até o autor definir.
- Ideias anotadas, sem implementar agora (autor ainda vai definir):
  - Chefes e mini chefes (feito no núcleo, decisão do autor): três chefes, Scouter Master (`scouterMaster`, `chefe 1.png`), Attacker (`attacker`, `chefe 2.png`) e Nave Mãe (`motherShip`, `chefe 3.png`), com três etapas por faixa de vida (100-66%, 66-33%, 33-0%); mini chefes sempre variações dos inimigos comuns, Batedor Elite (`eliteHunter`) e Atirador Elite (`eliteShooter`) (`mini boss.png`). Perfis em `GameConfig.bosses`; o mapa sorteia o perfil em `MapNode.profile`; testes em `tests/core/bosses.test.js`. Falta arte e desenho no renderer (barra de vida, nomes, chefe escondido, bomba e tiro teleguiado) e o ajuste de `session.js` para contar `bosses`/`miniBosses` por `ev.tier`.
  - Chefes: o que importa é o comportamento (padrões de ataque, estilo bullet hell); novos perfis entram em `GameConfig.bosses` e em `stepBoss`.
  - História: invasão; o personagem do jogador é o herói.
  - Inimigos do esboço `docs/referencias/inimigos.png`:
    - Satélite: explode ao contato e o dano em área atinge tudo no raio (nave, asteroides e inimigos).
    - Ímã: não atira. As coisas próximas (asteroides, projéteis e a nave) passam a girar em volta dele, o que atrapalha o jogador.
    - Asteroide: grande vira 2 médios e médio vira 3 pequenos; a quebra impulsiona as partes. Já no spec (3.2, 3.6) e na tarefa 4.4.
  - Progressão: atirador, batedor e ímã aparecem pouco nas fases iniciais e cada vez mais com o avanço da corrida (camada do mapa), além da dificuldade do nó.
  - Modificações (`docs/referencias/modificaçoes.png`, não definitivo):
    - Tiro: múltiplo, metralhadora e esfera já estão no spec (2.6 a 2.9, 22.3, 22.13) e na tarefa 7.6.
    - Impulso: dano (causa dano) e desaparece (invulnerável).
    - Drone: proteção (gira ao redor dando dano, com recarga) e tiro (atira sozinho, intervalo longo).
    - Escudo: dano (ao ser atingido), refletor e dimensão (pisca ao ser atingido e não leva dano, recarga longa).
  - Mini chefes (`mini boss.png`, feitos no núcleo): batedor elite (usa impulso para avançar, cria onda, tem atração) e atirador elite (tiro meio teleguiado e normais, desvia, tiros não somem).
  - Chefes (`chefe 1.png` a `chefe 3.png`, feitos no núcleo, podem mudar), três etapas cada:
    - Chefe 1 (hexágono): aparece e some atirando em padrão giratório; leques dos quatro cantos em sequência; parado no meio atira girando nos dois sentidos (o tiro atravessa a borda).
    - Chefe 2: a ordem das etapas troca a 1 com a 3: primeiro atira parado pelas quinas; depois solta bombas que explodem em destroços; por último atira girando e quicando pela tela.
    - Chefe 3 (ocupa um lado da tela): solta leques; continua os leques e chama batedores; some e aparece nos lados.
- Novos arquivos do núcleo: `core/models.js`, `core/build.js`, `core/map.js`, `core/run.js`, `core/events.js`. `core/upgrades.js` e `core/shop.js` do `structure.md` passam a ser `core/build.js` e `core/shop.js` (loja permanente).
- Dois tipos de arena (decisão do autor): onda (como hoje, com aviso entre ondas) e sobrevivência (inimigos e asteroides nascem em fluxo contínuo e a fase conta por tempo). Núcleo feito (requisitos 5.7 a 5.9, GameConfig.survival, MapNode.arena, survivalTimeLeft). Falta HUD com o tempo restante, mapa mostrando o tipo e testes de propriedade.
- Eventos (decisão do autor): nunca "nada acontece" e nunca ligam a outro evento. Catálogo atual: conserto (cura por preço), troca de modificação (por preço) e tesouro (3 melhorias, leva 1). A recompensa vem depois de vencer o nó (última onda ou sobrevivência), em tela com as moedas ganhas e a melhoria; a recompensa pode ser só moedas, que somam ao total do nó.
- Calor (decisão do autor): acumulativo. Só esfria com o gatilho solto; segurar o tiro acumula até superaquecer.
- Loja permanente: lista com rolagem; liberar itens por conquistas, como em Vampire Survivors. Feito: 10 conquistas iniciais, itens à venda e comprados em listas separadas e tela de Conquistas (a lista pode crescer em GameConfig.achievements).
