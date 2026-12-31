# Registro de estado do projeto

Leia este arquivo no início de uma sessão nova. Atualize com o comando `<registro>` (regra em `.kiro/steering/registro.md`).

Última atualização: 2026-12-31 (sessão dos slots e telas)

## Onde estamos
- Concluídas: tarefas 1 a 7 (8 removida com o Requisito 9). Próxima: fechar as **mecânicas de fundação** (ver pendências) e depois a tarefa **9** (mapa, corrida, recompensa de combate, loja da partida, eventos; propriedades 15, 34 a 38).
- Ordem do autor (`tasks.md`, seção Ordem de trabalho): 1) mecânicas, 2) sistemas, 3) design, depois `<registro>`.
- `npm test`: 214 testes passando em 28 arquivos (rodado agora).
- Git na `main`, último commit `1e9c040`. Sem commit: `config.js` (slots), `build.test.js`, `tasks.md`, `steering/licoes.md`, `tests/core/bounce.sim.test.js`, imagens `Base nave.png` e `telas.png`.

## O que existe
- `core/`: vec2 (wrap, wrapDelta), rng, config, physics (stepShip com Impulso, fireShip com calor e esfera, stepProjectile), asteroids (grande→2 médios, médio→3 pequenos, impulso na quebra), collision (atravessar, rebater, escudo de impacto, explosão da esfera), scoring, waves (difficultySpec, generate por nó), enemies (caçador, atirador, chefe e mini chefe com leque e anel), models (3 modelos, createShip), build (23 itens, computeStats, addOrEvolve, removeUpgrade, activeCategories, isExclusiveBlocked), drones, simulation (stepCombat).
- `app/loop.js` (passo fixo), `app/preview.js` (TEMPORÁRIO: nós fixos combate 1→3, mini chefe, chefe; painel de teste Q/E/F e modelos 1/2/3), `adapters/input.js` (teclado), `adapters/renderer.js` (formas básicas, HUD, barras do chefe e do calor). `game.js` só liga as partes.
- Testes: unitários e propriedades 1 a 20 (sem 15 e 18), 33 e 39 a 43.
- `docs/referencias/`: esboços do autor (movimento, sistema, tipos, inimigos, modificações, base da nave com slots, telas, mini chefe, chefes 1 a 3). `src/assets/img`, `aud` e `conf` vazios.
- `.kiro/steering/licoes.md`: erros a não repetir (ler esboços, reproduzir bug antes de mudar, nomes de entrada).
- Backup do spec antigo em `.kiro/specs/asteroidV0.1.bak` (apagar quando o autor aprovar).

## Decisões tomadas
- Pilha: JS com JSDoc, Vite (`root: 'src'`), Canvas 2D, Web Audio, Vitest, fast-check. JSON no `localStorage`.
- Partida: mapa de nós (combate 1 a 3 com 1 a 5 ondas, evento, loja, mini chefe, chefe). Moeda única; a sobra vira Saldo. A loja permanente libera melhorias e modelos.
- Build com slots (`Base nave.png`): Tiro 1, Ajuda 1, Impulso 1, Aceleração 2. Cada slot guarda uma modificação; as do mesmo slot são excludentes (`exclusive`: `shot` para múltiplo, múltiplo épico, perfurante, rebatedor, metralhadora e esfera; `help` para drone, escudo e sustentação). Só evento remove ou troca. Atributos acumulam até o teto do modelo. Cinco raridades. Aceleração segue com 1 item por ora.
- Tiro: superaquecimento em toda arma. Metralhadora (rara, trava 1,5 s) e esfera (rara, explosão em área, trava 2 s). Múltiplo (2) e múltiplo épico (5) agora são modificações.
- Power-ups temporários removidos (Requisito 9 e Properties 21 a 23 marcados como removidos).
- Telas (`telas.png`): Menu, Jogo, cutscene, Arena, Mapa (Info da nave, Config, Boss). Boss é uma Arena com mecânica de chefe. Game over volta ao Menu. Tutorial riscado. Tarefa 14.8.
- Entrada por teclado, controle e toque; tela com escala mínima e máxima (Req. 25 e 26, tarefa 14).
- Exemplos do autor ("tipo") servem para entender: perguntar se viram elemento.
- Propriedades com o `asteroid-tester`; `asteroid-dev` escreve só unitários; `game.js`, `app/` e `adapters/` ficam comigo.
- Durante `npm run dev`, cada arquivo salvo recarrega a página (Vite). Para jogar enquanto agentes editam: `npm run build` e `npm run preview`.

## Ambiente (esta máquina)
- Node e Git fora do PATH; PowerShell bloqueia `npm.ps1`. Use `.\tools\run.cmd npm test`, `.\tools\run.cmd git status`.
- Node v26.15.1, npm 11.21.3, Git 2.56.1. Sem remoto.
- PowerShell 5.1: `Set-Content -Encoding UTF8` grava BOM. Gravar com `[IO.File]::WriteAllText` e UTF8 sem BOM.

## Pendências e riscos
- Rebatida: a simulação completa rebate (teste `bounce.sim.test.js`), mas o autor viu o tiro não quicar. Aguardar o relato antes de mudar a regra (a Property 6 fixa o comportamento atual).
- Falta implementar: drones com recarga (proteção gira e dá dano, tiro atira e entra em recarga), escudo com dano, refletor e dimensão (excludentes), Impulso com dano ou desaparece, tiros com aparência própria por modificação. Requisitos e design ainda descrevem a regra antiga de slots.
- A confirmar com o autor: escudo também dá invulnerabilidade ao absorver; esfera ignora melhorias de dano do tiro; adjetivo de Impulso (6.13) e movimentação nova de Aceleração (22.4) ainda sem item.
- Anotado sem implementar (Notas do `tasks.md`): chefes com três etapas, mini chefes elite, satélite, ímã, progressão de inimigos pela camada do mapa, história de invasão.
- Catálogo de eventos vazio até o autor definir.
- `npm audit`: 3 vulnerabilidades no Vitest 3 (só desenvolvimento). Atualizar só com aviso ao autor.
- O `design.md` cresceu e pesa no contexto dos agentes. `checkJs` só roda no editor.