# Registro de estado do projeto

Leia este arquivo no início de uma sessão nova. Atualize com o comando `<registro>` (regra em `.kiro/steering/registro.md`). Leia também `.kiro/steering/licoes.md` (erros a não repetir).

Última atualização: 2026-12-31 (fim das etapas 1 e 2)

## Onde estamos
- Ordem do autor (`tasks.md`, "Ordem de trabalho"): 1) mecânicas, 2) sistemas, 3) design, depois `<registro>`. Etapas 1 e 2 fechadas; **próxima: etapa 3 (design)**.
- Concluídas: tarefas 1 a 7, 9, 10, 11, 12.1, 12.3, 14.5 (lógica) e 14.7. A 8 foi removida (Req. 9).
- Abertas: 12.2 (loop e máquina de telas existem; falta ligar no `game.js`), 13, 14.1 a 14.4, 14.6, 14.8 (máquina pronta, faltam as telas desenhadas), 15.
- `npm test`: 365 testes passando em 49 arquivos. `npm run build` passa (rodados agora).
- Git na `main`, último commit `2d73ab2` (sistemas). Árvore limpa no momento do registro.

## O que existe
- `core/`: vec2, rng, config, physics, asteroids, collision (inclui acerto do drone de proteção), scoring (pontos, moeda, drop, `finishRun`), waves, enemies, models, build (24+ itens, slots, recompensa, loja da partida), drones (tiro e proteção), map, run (RunFlow), events (catálogo vazio), shop (loja permanente), progress (JSON versão 2), simulation (`stepCombat` e `step` com fim de onda e de nó).
- `app/`: loop (passo fixo), screens (máquina de telas), session (liga telas ao núcleo e ao salvamento), save, settings (`detectInput`, `fitScale`, `parseSettings`), preview (TEMPORÁRIO: é o que o `game.js` roda hoje).
- `adapters/`: input (teclado), renderer (formas básicas, HUD), storage (localStorage). `assets/conf/settings.json`; `img` e `aud` vazios.
- Testes: unitários e propriedades 1 a 20, 24 a 43 (sem 18), mais slots e bounce. Referências do autor em `docs/referencias/` (incluindo `Base nave.png`, `modificaçoes.png`, `telas.png`).
- Backup do spec antigo em `.kiro/specs/asteroidV0.1.bak` (apagar quando o autor aprovar).

## Decisões tomadas
- Pilha: JS com JSDoc, Vite (`root: 'src'`), Canvas 2D, Web Audio, Vitest, fast-check, `localStorage`.
- Build com slots: Tiro 1, Ajuda 1, Impulso 1, Aceleração 2 (limite de 2 não aplicado: só há 1 item, autor aceitou). Modificações do mesmo slot são excludentes (`exclusive` `shot` e `help`); só evento de troca muda. Atributos acumulam.
- Alcance do tiro é atributo (`shotRange`): base 650, metralhadora 260, renova a cada rebatida.
- Drones: de tiro (intervalo 1,6 s) e de proteção (gira 1,5 s dando dano por contato, recarga 4 s). Ocupam o slot de Ajuda com escudo e sustentação.
- Preço na loja permanente vem da raridade (autor confirmou).
- Telas (`telas.png`): menu, modelo, cutscene, arena, mapa (info, config, loja, evento). Boss é arena. Game over vai ao resumo e ao menu. Sem tutorial.
- Propriedades com `asteroid-tester`; `asteroid-dev` escreve unitários; `game.js`, `app/` e `adapters/` ficam comigo.

## Ambiente (esta máquina)
- Node e Git fora do PATH; PowerShell bloqueia `npm.ps1`. Use `.\tools\run.cmd npm test`, `.\tools\run.cmd git status`.
- Node v26.15.1, npm 11.21.3, Git 2.56.1. Sem remoto.
- Gravar arquivos só com `[IO.File]::WriteAllText` e `UTF8Encoding($false)`; caminhos absolutos em chamadas .NET.

## Pendências e riscos
- Bug do tiro que "sumia": não reproduzido; o alcance renovado na rebatida pode ter resolvido. Autor confirma jogando.
- Escudo (dano, refletor, dimensão) e Impulso (dano, desaparece) ficaram só com a base; esboços marcados "não definitivo".
- Etapa 3 (design): tiros com aparência própria por modificação, telas desenhadas (menu, mapa, recompensa, loja, evento, resumo, info, config, cutscene), HUD, áudio, controle e toque, gravação da configuração, trocar a prévia pela `session` no `game.js`.
- Valores de balanceamento são palpites em `GameConfig` (mapa, recompensas, preços, drops, volume, escala). Catálogo de eventos vazio.
- `RunState` não guarda estoque da loja nem evento sorteado (a sessão guarda).
- Anotado sem implementar (Notas do `tasks.md`): chefes em três etapas, mini chefes elite, satélite, ímã, progressão por camada, história.
- `npm audit`: 3 vulnerabilidades no Vitest 3 (só desenvolvimento). `checkJs` só roda no editor.