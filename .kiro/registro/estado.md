# Registro de estado do projeto

Leia este arquivo no início de uma sessão nova. Atualize com o comando `<registro>` (regra em `.kiro/steering/registro.md`). Leia também `.kiro/steering/licoes.md` (erros a não repetir).

Última atualização: 2026-12-31 (etapa 3, design simples, jogável)

## Onde estamos
- Ordem do autor (`tasks.md`): 1) mecânicas, 2) sistemas, 3) design, depois `<registro>`. Etapas 1 e 2 fechadas; etapa 3 em versão simples (telas em texto) e jogável. O autor jogou e ajustou: tela, ondas, eventos, calor, conquistas.
- Concluídas: tarefas 1 a 7, 9 a 13, 14.5 (lógica) e 14.7. Abertas: 14.1 a 14.4 (arte, HUD, áudio), 14.6 (controle e toque), 14.8 (telas desenhadas; máquina e menus em texto prontos), 15.
- `npm test`: 391 testes passando em 52 arquivos. `npm run build` passa (rodados agora).
- Git na `main`, último commit `42e8e99`. Sem commit: conquistas, eventos novos, menus, calor acumulativo, ajustes de tela e textos (25 arquivos alterados, 3 novos: `core/achievements.js`, `tests/core/achievements.test.js`, `tests/core/events.catalog.test.js`).

## O que existe
- `core/`: núcleo completo (física, colisão, drones de tiro e de proteção, build com slots, mapa, corrida, eventos, loja da partida, loja permanente, conquistas, progresso JSON versão 2, `step` com ondas).
- `app/`: loop, screens (máquina de telas, inclui Conquistas), session (liga telas, núcleo, salvamento e contagem de destruições), menus (modelo de cada tela em texto), save, settings (lógica).
- `adapters/`: input (teclado, bloqueia setas e Enter da página), renderer (formas, tiros com aparência por modificação, aviso entre ondas, menus com rolagem), storage. `game.js` roda a sessão e escala o canvas à janela (`fitScale`). A prévia foi removida.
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
- Escudo (dano, refletor, dimensão) e Impulso (dano, desaparece) só com a base; esboços "não definitivo".
- Modo sobrevivência (anotado em `tasks.md`). Aceleração com 1 item.
- Design pendente: HUD melhor, arte dos drones e chefes, áudio, partículas, cutscene com imagem, configuração real (volume, tela), controle e toque, gravação da configuração.
- Bug do tiro rebatedor "sumindo" não reproduzido; o alcance renovado pode ter resolvido. Autor confirma jogando.
- Balanceamento é palpite em `GameConfig` (mapa, recompensas, preços, drops, conquistas, calor, eventos).
- Chefe e mini chefe contam como derrotados nas conquistas só ao fim da corrida.
- `npm audit`: 3 vulnerabilidades no Vitest 3 (só desenvolvimento). `checkJs` só roda no editor.