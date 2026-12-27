# Registro de estado do projeto

Leia este arquivo no início de uma sessão nova. Atualize com o comando `<registro>` (regra em `.kiro/steering/registro.md`).

Última atualização: 2026-12-26

## Onde estamos
- Tarefa 1 do `tasks.md` concluída. Próxima: **2.1** (`wrap` e `stepShip`), depois **2.2** (testes de propriedade 1 a 4, com o `asteroid-tester`).
- `npm test`: 14 testes passando em 4 arquivos. `npm run build` passa (conferido na tarefa 1).
- Git na `main`, árvore limpa. Commits: `666d953` (inicial), `2e281c5` (Node e Git pelo `tools/run.cmd`), `6df64d3` (registro e tarefa 1).

## O que existe
- `src/script/core/vec2.js`: `vec2`, `add`, `sub`, `scale`, `length`. Sem `wrap` ainda.
- `src/script/core/rng.js`: `createRng(seed)` com `next()` em [0, 1) (mulberry32).
- `src/script/core/config.js`: `GameConfig` congelado (passo fixo 1/120 s, arena 960×720, atributos iniciais da nave, invulnerabilidade 1,5 s, power-up 10 s, chefe a cada 5 ondas, 3 opções de melhoria).
- `tests/helpers/`: `createMemoryStorage` e arbitraries `seedArb` e `vec2Arb`.
- `tests/core/`: testes unitários de `vec2`, `rng` e `config`.
- `src/asteroid.html` com canvas. `src/script/game.js` está vazio.
- Agentes em `.kiro/agents/`: `asteroid-dev` e `asteroid-tester`. Steering em `.kiro/steering/` (`tech.md`, `structure.md`, `registro.md`).
- `tools/run.cmd`: coloca Node e Git no PATH e executa o comando recebido.

## Decisões tomadas
- Pilha: JavaScript com JSDoc, Vite, Canvas 2D, Web Audio, Vitest e fast-check. Sem Electron. Progresso em JSON no `localStorage`. O spec foi ajustado para isso.
- `Rng` é um objeto com `next()`. Os atributos da nave em `GameConfig` são valores iniciais inventados, ajustáveis.
- Testes de propriedade ficam com o `asteroid-tester`. O `asteroid-dev` escreve só testes unitários.
- Tecnologia fora da pilha exige avisar o autor e discutir antes (regra em `tech.md`).
- Pipeline de testes (GitHub Actions) fica para depois: precisa de repositório publicado e de concordância do autor.

## Ambiente (esta máquina)
- Node e Git estão fora do PATH e o PowerShell bloqueia o `npm.ps1`. Use sempre `.\tools\run.cmd npm test`, `.\tools\run.cmd git status`. Nunca `npm` ou `git` direto.
- Node v26.15.1, npm 11.21.3, Git 2.56.1. Sem remoto no git.

## Pendências e riscos
- `npm run dev` ainda não foi conferido (abre o navegador). A página está vazia.
- Não se sabe se o Kiro aceita as regras de `permissions` dos agentes (sintaxe `*run.cmd ...`). Verificar ao usar `/agent swap`.
- `npm audit`: 3 vulnerabilidades no Vitest 3 (só desenvolvimento). Atualizar para o Vitest 5 só depois de haver testes, e com aviso ao autor.
- Os agentes carregam o `design.md` inteiro a cada turno, o que pesa no contexto.
- `jsconfig.json` ativa `checkJs` só no editor. Nenhuma ferramenta daqui roda essa checagem.
