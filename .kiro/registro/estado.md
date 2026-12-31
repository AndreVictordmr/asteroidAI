# Registro de estado do projeto

Leia este arquivo no início de uma sessão nova. Atualize com o comando `<registro>` (regra em `.kiro/steering/registro.md`). Leia também `.kiro/steering/licoes.md` (erros a não repetir).

Última atualização: 2026-12-31 (mecânicas fechadas, HUD, áudio, controle e toque)

## Onde estamos
- Ordem do autor (`tasks.md`): 1) mecânicas, 2) sistemas, 3) design. As três estão feitas em versão simples e jogável. Falta a tarefa 15 (teste manual no navegador pelo autor) e o 14.3 (Property 18 do formato de textos).
- `npm test`: 445 testes passando em 63 arquivos. `npm run build` passa (rodados agora).
- Git na `main`, último commit `37f05d9`; 29 arquivos com alteração sem commit (autor faz o commit).
## O que existe
- `core/`: núcleo completo (física, colisão, drones de tiro e de proteção, build com slots, mapa, corrida, eventos, loja da partida, loja permanente, conquistas, progresso JSON versão 2, `step` com ondas).
- `app/`: loop, screens, session (telas, núcleo, salvamento, fila de eventos de som, volume), menus (modelo de cada tela em texto, config com volume), hud (`buildHud`), save, settings, settingsStore (configuração gravada em `asteroid.settings`).
- `adapters/`: input (teclado), gamepad (controle), touch (botões na tela em aparelho com toque), audio (Web Audio sintetizado: efeitos e música em repetição), renderer (HUD com barras, partículas de explosão, drones de tiro e de proteção, nave translúcida no Impulso fantasma, tiros por modificação), storage. `game.js` roda a sessão e escala o canvas à janela (`fitScale`). A prévia foi removida.
- Testes: unitários e propriedades 1 a 20, 24 a 43, mais slots, bounce, eventos, menus e sessão.
- `docs/referencias/`: esboços do autor. `src/assets/img` e `aud` vazios.

## Decisões tomadas
- Pilha: JS com JSDoc, Vite (`root: 'src'`), Canvas 2D, Web Audio, Vitest, fast-check, `localStorage`.
- Build com slots: Tiro 1, Ajuda 1, Impulso 1, Aceleração 2 (limite de 2 não aplicado). Modificações do mesmo slot são excludentes. Alcance do tiro é atributo; renova a cada rebatida.
- Calor acumulativo: só esfria com o gatilho solto.
- Eventos: nunca vazios nem ligados a outro evento. Conserto (cura por preço), troca de modificação (por preço) e tesouro (3 melhorias, leva 1).
- Recompensa vem depois de vencer o nó, com tela de moedas e melhoria. Pausa de 3 s com contagem entre ondas.
- Loja permanente só vende o que as 10 conquistas liberam; comprados vão para "Já comprados". Preço pela raridade.
- Interface: combate comum é "Fase N"; chefe e mini chefe têm nome próprio. Introdução "ALERTA DE INVASÃO" (caça Aegis-09).
- Dois tipos de arena para depois: onda (atual) e sobrevivência (fluxo contínuo, fase contada por tempo).
- Propriedades com `asteroid-tester`; `asteroid-dev` escreve unitários e núcleo; `game.js`, `app/` e `adapters/` ficam comigo.

## Ambiente (esta máquina)
- Node e Git fora do PATH; PowerShell bloqueia `npm.ps1`. Use `.\tools\run.cmd npm test`, `.\tools\run.cmd git status`.
- Gravar arquivos só com `[IO.File]::WriteAllText` e `UTF8Encoding($false)`; sem crase em string de aspas duplas ao gerar JS; conferir com `npm run build`.

## Pendências e riscos
- Escudo (dano, refletor, dimensão, excludentes) e Impulso (dano, fantasma) implementados no núcleo; esboços "não definitivo", valores a balancear. Efeito visual do escudo de dimensão é só o piscar da invulnerabilidade.
- Modo sobrevivência (anotado em `tasks.md`). Aceleração com 1 item.
- Design pendente: arte de verdade (sprites, chefes, cutscene com imagem), música além do pad sintetizado, volume e tela na configuração (hoje só volume), toque e controle ainda sem teste em aparelho real, menus por toque só pelos botões.
- Bug do tiro rebatedor "sumindo" não reproduzido; o alcance renovado pode ter resolvido. Autor confirma jogando.
- Balanceamento é palpite em `GameConfig` (mapa, recompensas, preços, drops, conquistas, calor, eventos).
- Chefe e mini chefe contam como derrotados nas conquistas só ao fim da corrida.
- Corrigido: `applyEventOption` cobrava preço de cura com vida cheia (agora devolve o mesmo estado).
- `npm audit`: 3 vulnerabilidades no Vitest 3 (só desenvolvimento). `checkJs` só roda no editor.
- Testes de propriedade novos: 44 a 55 (escudo, Impulso, conquistas, eventos com preço, mapa, calor). O design.md ainda não lista as Properties 44 a 55.
