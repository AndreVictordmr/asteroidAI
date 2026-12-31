# Plano de Implementação: asteroidV0.1

## Visão geral

Implementação em JavaScript puro com Vite, começando pelo núcleo puro (testável com fast-check) e ligando os adaptadores no fim. Cada tarefa cita os requisitos e as propriedades do `design.md`. Estrutura de pastas em `.kiro/steering/structure.md`.

## Tarefas

- [x] 1. Preparar o projeto
  - Instalar Node.js (LTS), rodar `npm install` e confirmar que `npm test` e `npm run dev` iniciam.
  - Criar `core/vec2.js`, `core/rng.js` (gerador com semente, ex.: mulberry32) e `core/config.js` com `GameConfig`.
  - Criar `tests/helpers/` com o `StorageAdapter` em memória e o esqueleto dos arbitraries.
  - _Requisitos: 16.3_

- [ ] 2. Física e controle da nave
  - [x] 2.1 Implementar `wrap` e `stepShip` (rotação, propulsão, atrito, limite de velocidade)
    - _Requisitos: 1.1, 1.2, 1.3, 1.4, 1.5_
  - [x] 2.2 Testes de propriedade: Properties 1, 2, 3 e 4
    - _Requisitos: 1.1 a 1.5, 2.5, 3.5_

- [ ] 3. Disparo e projéteis
  - [ ] 3.1 Implementar disparo com recarga e remoção por alcance
    - _Requisitos: 2.1, 2.2, 2.4_
  - [ ] 3.2 Testes de propriedade: Properties 5 e 7
    - _Requisitos: 2.1, 2.2, 2.4_

- [ ] 4. Asteroides, colisões e dano
  - [ ] 4.1 Implementar `splitAsteroid`
    - _Requisitos: 3.1, 3.2, 3.3_
  - [ ] 4.2 Implementar `detectCollisions` e `resolveCollisions` (círculos, com wrap), dano, invulnerabilidade de 1,5 s e fim de partida
    - _Requisitos: 2.3, 3.4, 4.1, 4.2, 4.3, 4.4_
  - [ ] 4.3 Testes de propriedade: Properties 6, 8, 9, 10, 11 e 12
    - _Requisitos: 2.3, 3.2, 3.3, 3.4, 4.1 a 4.4_

- [ ] 5. Checkpoint: rodar `npm test` e confirmar que tudo passa. Dúvidas, perguntar ao autor.

- [ ] 6. Ondas, inimigos e chefe
  - [ ] 6.1 Implementar `WaveGenerator` (`generate` e `difficulty`), distância mínima de spawn, `minWave` por inimigo e chefe a cada cinco ondas
    - _Requisitos: 5.1, 5.4, 5.5, 7.4, 8.1_
  - [ ] 6.2 Implementar `stepEnemy` (caçador e atirador) e `stepBoss` (leque e anel)
    - _Requisitos: 7.1, 7.2, 7.3, 8.2_
  - [ ] 6.3 Testes de propriedade: Properties 13, 14, 19 e 20
    - _Requisitos: 5.4, 5.5, 7.2, 7.4, 8.1_

- [ ] 7. Melhorias de partida e power-ups
  - [ ] 7.1 Implementar catálogo de oito melhorias, `rollOptions` e `applyUpgrade`
    - _Requisitos: 6.1 a 6.6_
  - [ ] 7.2 Implementar `maybeDrop`, `applyPowerUp` (escudo, disparo rápido, cura) e `tickPowerUps`
    - _Requisitos: 9.1 a 9.6_
  - [ ] 7.3 Testes de propriedade: Properties 15, 16, 17, 21, 22 e 23
    - _Requisitos: 6.1, 6.2, 6.4, 6.5, 6.6, 9.1, 9.2, 9.4, 9.5_

- [ ] 8. Pontuação, moeda e loja
  - [ ] 8.1 Implementar `pointsFor`, `runCurrency`, `finishRun`, `purchase` e `cost`, com quatro melhorias permanentes
    - _Requisitos: 10.1, 10.2, 10.4, 11.1 a 11.6_
  - [ ] 8.2 Testes de propriedade: Properties 24, 25, 26 e 27
    - _Requisitos: 10.1, 10.2, 10.4, 11.2, 11.3, 11.4_

- [ ] 9. Salvamento
  - [ ] 9.1 Implementar `printProgress`, `parseProgress` (erro com `field`), `SaveSystem` e o adaptador de `localStorage`
    - _Requisitos: 12.1 a 12.8_
  - [ ] 9.2 Testes de propriedade: Properties 28, 29 e 30
    - _Requisitos: 12.3, 12.4 a 12.8_

- [ ] 10. Simulação e laço de jogo
  - [ ] 10.1 Implementar `Simulation.step` na ordem definida no design e emitir `GameEvent`
    - _Requisitos: 2.1 a 4.4, 5.2, 8.4_
  - [ ] 10.2 Implementar `GameLoop` com passo fixo de 1/120 s, acumulador limitado e máquina de telas (menu, partida, pausa, seletor, resumo, loja)
    - _Requisitos: 5.2, 5.3, 14.1 a 14.5, 16.2, 16.3_
  - [ ] 10.3 Testes de propriedade: Properties 31 e 32. Testes unitários das transições de tela e do chefe (8.4)
    - _Requisitos: 14.3, 16.3_

- [ ] 11. Checkpoint: rodar `npm test` e confirmar que tudo passa.

- [ ] 12. Adaptadores e interface
  - [ ] 12.1 Entrada de teclado, `Renderer` Canvas 2D, efeitos de partículas e piscar na invulnerabilidade
    - _Requisitos: 4.5, 15.2, 15.3_
  - [ ] 12.2 `buildHud`, `formatUpgradeOption`, `formatShopEntry` e `formatSummary`; telas de seletor, loja e resumo
    - _Requisitos: 5.6, 6.7, 8.3, 9.3, 10.3, 11.1, 13.1 a 13.3_
  - [ ] 12.3 Testes de propriedade: Property 18. Testes unitários do HUD
    - _Requisitos: 6.7, 10.3, 11.1, 13.1_
  - [ ] 12.4 `AudioPlayer` com Web Audio, controle de volume no menu e música em repetição
    - _Requisitos: 15.1, 15.4, 15.5_

- [ ] 13. Verificação final
  - Teste de carga com 100 entidades (16.1) e teste de latência de entrada (16.2).
  - Teste manual no navegador: invulnerabilidade, barra do chefe, tempo dos power-ups, volume, persistência após recarregar a página.
  - Rodar `npm test` e `npm run build`.
  - _Requisitos: 4.5, 8.3, 9.3, 15.4, 15.5, 16.1, 16.2_

## Notas

- Os testes de propriedade usam fast-check com no mínimo 100 execuções e o comentário `Feature: asteroidV0.1, Property N: ...`.
- Valores numéricos de balanceamento são iniciais e ajustáveis em `GameConfig`.
