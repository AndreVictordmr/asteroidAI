# Registro de estado do projeto

Leia este arquivo no início de uma sessão nova. Atualize com o comando `<registro>` (regra em `.kiro/steering/registro.md`).

Última atualização: 2026-12-30

## Onde estamos
- Concluídas: 1, 2.1, 2.2, 3.1, 3.2. Próxima: **2.3** (Impulso no `stepShip`) e **2.4** (Property 33). Depois, tarefa 4.
- Spec reescrito nesta sessão: corrida por mapa de nós, build por categorias, loja permanente que libera itens e modelos de nave. 24 requisitos, 41 propriedades.
- `npm test`: 42 testes passando em 8 arquivos (15 rodadas seguidas sem falha após a correção do `wrap`).
- Git na `main`, último commit `9d0f399` (teste tiro). Sem commit: `src/script/core/vec2.js` (correção do `wrap`).

## O que existe
- `core/vec2.js`: `vec2`, `add`, `sub`, `scale`, `length`, `wrap`.
- `core/physics.js`: `stepShip`, `fireShip` (recarga, leque com `multiShotSpread`), `stepProjectile` (remove ao atingir o alcance).
- `core/rng.js` (`createRng`, mulberry32) e `core/config.js` (`GameConfig` congelado).
- `tests/core/`: unitários de vec2, rng, config, physics e projéteis; propriedades 1 a 4 (`physics.properties`) e 5 e 7 (`projectiles.properties`).
- `tests/helpers/`: `createMemoryStorage` e arbitraries (nave, arena, dt, disparo, projétil).
- `src/asteroid.html` com canvas; `game.js` vazio. `src/assets/img/` só para imagens do jogo (vazia, com `.gitkeep`).
- `docs/referencias/`: esboços do autor (`modelo_move`, `modelo_sis`, `tipos`).
- Backup do spec antigo em `.kiro/specs/asteroidV0.1.bak` (apagar quando o autor aprovar).

## Decisões tomadas
- Pilha: JS com JSDoc, Vite, Canvas 2D, Web Audio, Vitest, fast-check. Progresso em JSON no `localStorage`.
- Vite com `root: 'src'`; build em `dist/`. Caminhos relativos a `src/` (ex.: `./assets/img/x.png`).
- Comandos da nave: girar, propulsão, atirar e Impulso (surto curto para a frente; base só movimento).
- Partida: mapa em camadas (losango) com nós de combate (dificuldade 1 a 3, de 1 a 5 ondas), evento, loja, mini chefe e chefe. Camadas fixas de loja e de mini chefe.
- Moeda única: vem sobretudo dos nós, drop secundário. Sobra vira Saldo. Loja do mapa: até 6 itens, renovação paga.
- Build: categorias Tiro, Aceleração, Impulso e Ajuda (só subcategorias: drones, sustentação, escudo). Dois grupos: Modificações (adjetivos e Ajuda; fixas, só evento remove ou troca) e Melhorias_de_Atributo (valores e recargas, acumulam até o teto; `requires` para valores de uma modificação).
- Recompensa de combate: sorteia grupo (peso maior para atributo) e categoria ativa; evolui, concede ou dá moeda.
- Escudo da build: ativado no impacto, com recarga; adjetivos refletor e de dano. Separado do power-up temporário.
- Loja permanente libera melhorias e três modelos de nave (padrão neutro grátis; dois com benefício e problema). `ProgressData` versão 2.
- Exemplos do autor ("tipo", "por exemplo") servem para entender a ideia: perguntar se viram elemento ou desconsiderar.
- `wrapAxis` só soma `size` quando o resto é negativo, o que garante a idempotência exata.
- Velocidade do projétil não soma a da nave. `multiShotSpread` = 0,3 rad (valor inicial).
- Propriedades ficam com o `asteroid-tester`; o `asteroid-dev` escreve só unitários.

## Ambiente (esta máquina)
- Node e Git fora do PATH; PowerShell bloqueia `npm.ps1`. Use `.\tools\run.cmd npm test`, `.\tools\run.cmd git status`.
- Node v26.15.1, npm 11.21.3, Git 2.56.1. Sem remoto.

## Pendências e riscos
- Catálogo de eventos vazio até o autor definir. Conteúdo concreto das modificações (ex.: impulso com dano) ainda não decidido.
- `npm run dev` conferido só por HTTP (página, script e imagem respondem 200); a página ainda está vazia.
- `npm audit`: 3 vulnerabilidades no Vitest 3 (só desenvolvimento). Atualizar só com aviso ao autor.
- Os agentes carregam o `design.md` inteiro (agora maior), o que pesa no contexto.
- `checkJs` só roda no editor.
