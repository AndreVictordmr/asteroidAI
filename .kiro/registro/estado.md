# Registro de estado do projeto

Leia este arquivo no início de uma sessão nova. Atualize com o comando `<registro>` (regra em `.kiro/steering/registro.md`).

Última atualização: 2026-12-30

## Onde estamos
- Tarefas 1 e 2 do `tasks.md` concluídas (2.1 com `asteroid-dev`, 2.2 com `asteroid-tester`). Próxima: **3.1** (disparo com recarga e remoção por alcance), depois **3.2** (Properties 5 e 7).
- `npm test`: 29 testes passando em 6 arquivos.
- Git na `main`. Último commit: `0325d2b` (teste registro). Há mudanças sem commit (abaixo): o autor faz o commit.

## O que existe
- `src/script/core/vec2.js`: `vec2`, `add`, `sub`, `scale`, `length` e `wrap(p, arena)`.
- `src/script/core/physics.js`: `stepShip(ship, input, cfg, dt)` (rotação, propulsão, atrito, limite de velocidade, wrap). Devolve nave nova e preserva campos extras.
- `src/script/core/rng.js`: `createRng(seed)` com `next()` em [0, 1) (mulberry32).
- `src/script/core/config.js`: `GameConfig` congelado.
- `tests/core/`: unitários de `vec2`, `rng`, `config`, `physics`; propriedades 1 a 4 em `physics.properties.test.js`.
- `tests/helpers/`: `createMemoryStorage`, `seedArb`, `vec2Arb`, `arenaArb`, `shipStatsArb`, `shipArb(arena)`, `dtArb`.
- `src/asteroid.html` com canvas. `src/script/game.js` está vazio.
- Agentes em `.kiro/agents/`: `asteroid-dev` e `asteroid-tester`. Steering em `.kiro/steering/`.
- `tools/run.cmd`: coloca Node e Git no PATH e executa o comando recebido.
- Sem commit ainda: `design.md`, `tasks.md`, `vec2.js`, `arbitraries.js`, `physics.js` e os dois testes de physics.

## Decisões tomadas
- Pilha: JavaScript com JSDoc, Vite, Canvas 2D, Web Audio, Vitest e fast-check. Sem Electron. Progresso em JSON no `localStorage`.
- `Rng` é um objeto com `next()`. Atributos da nave em `GameConfig` são valores iniciais inventados, ajustáveis.
- `ShipConfig = { arena }` (anotado no `design.md`): as estatísticas vêm de `ship.stats`, então dá para passar o `GameConfig` inteiro como `cfg`.
- Testes de propriedade ficam com o `asteroid-tester`. O `asteroid-dev` escreve só unitários.
- Idempotência de `wrap` testada com tolerância de 1e-9 (arredondamento de ponto flutuante).
- Tecnologia fora da pilha exige avisar o autor antes (regra em `tech.md`).
- Pipeline de testes (GitHub Actions) fica para depois: precisa de repositório publicado e concordância do autor.

## Ambiente (esta máquina)
- Node e Git fora do PATH e o PowerShell bloqueia o `npm.ps1`. Use sempre `.\tools\run.cmd npm test`, `.\tools\run.cmd git status`.
- Node v26.15.1, npm 11.21.3, Git 2.56.1. Sem remoto no git.

## Pendências e riscos
- `npm run dev` ainda não foi conferido (a página está vazia).
- Não se sabe se o Kiro aceita as regras de `permissions` dos agentes. O `asteroid-tester` teve um comando recusado (reescrever `tasks.md` junto com `git status`).
- `npm audit`: 3 vulnerabilidades no Vitest 3 (só desenvolvimento). Atualizar para o Vitest 5 só depois de haver mais testes, com aviso ao autor.
- Os agentes carregam o `design.md` inteiro a cada turno, o que pesa no contexto.
- `jsconfig.json` ativa `checkJs` só no editor. Nenhuma ferramenta daqui roda essa checagem.
