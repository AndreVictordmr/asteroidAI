# Registro de estado do projeto

Leia este arquivo no início de uma sessão nova. Atualize com o comando `<registro>` (regra em `.kiro/steering/registro.md`). Leia também `.kiro/steering/licoes.md` (erros a não repetir).

Última atualização: 2026-12-31 (chefes e mini chefes distintos, arte opcional, propriedades 44 a 73 no design)

## Onde estamos
- Ordem do autor (`tasks.md`): 1) mecânicas, 2) sistemas, 3) design. As três estão feitas em versão simples e jogável. Falta a tarefa 15 (teste manual no navegador pelo autor) e a 14.3 (Property 18, formato dos textos).
- `npm test`: 510 testes passando em 70 arquivos. `npm run build` passa (rodados agora).
- Git na `main`, último commit `e6402dc` (arena sobrevivência); 34 arquivos com alteração sem commit (autor faz o commit).

## O que existe
- `core/`: física, colisão, drones de tiro e de proteção, build com slots (escudo e Impulso com opções excludentes), mapa com arenas de ondas e de sobrevivência, corrida, eventos, loja da partida, loja permanente, conquistas, progresso JSON versão 2, `step`.
- Chefes (`GameConfig.bosses`, um perfil por id, `tier` 'boss' ou 'miniBoss'): Scouter Master, Attacker e Nave Mãe (três etapas pela vida) e, como mini chefes, Batedor Elite e Atirador Elite (variações dos inimigos comuns). O mapa sorteia o perfil (`MapNode.profile`). Evento `bossDefeated` traz `profile` e `tier`.
- `app/`: loop, screens, session, menus (cartões de melhoria), hud, save, settings, settingsStore.
- `adapters/`: input, gamepad, touch, audio (sintetizado, com arquivos opcionais em `src/assets/aud/`), assets (sprites, ícones `icon_<id>`, folhas de animação), renderer (HUD, cartões, partículas, formas de vetor por perfil de chefe, chefe escondido translúcido, tiros por modificação), storage. `game.js` liga tudo.
- Arte: `src/assets/conf/assets.json` e `LEIA-ME.md` em `src/assets/img/` e `src/assets/aud/` (nomes e tamanhos). Sem arquivos, desenha vetor. Tiros ficam sempre em vetor: esfera círculo roxo, metralhadora pontos amarelos, comum e múltiplo traço amarelo, perfurante verde, rebatedor vermelho.
- Testes: unitários e propriedades 1 a 20 e 24 a 73 (descritas no fim do `design.md`). `docs/referencias/`: esboços do autor.

## Decisões tomadas
- Pilha: JS com JSDoc, Vite (`root: 'src'`), Canvas 2D, Web Audio, Vitest, fast-check, `localStorage`.
- Build com slots: Tiro 1, Ajuda 1, Impulso 1, Aceleração 2 (limite de 2 não aplicado). Alcance do tiro é atributo e renova na rebatida. Calor acumulativo.
- Dois tipos de arena: ondas (aviso de 3 s) e sobrevivência (45/60/75 s, teto de 22 entidades, 40% dos combates da 3ª camada em diante).
- Eventos nunca vazios nem ligados a outro evento: conserto, troca de modificação (por preço), tesouro (3 melhorias). Recompensa depois de vencer a fase.
- Loja permanente só vende o que as 10 conquistas liberam (preço pela raridade). Interface: "Fase N"; introdução "ALERTA DE INVASÃO".
- Propriedades com `asteroid-tester`; `asteroid-dev` escreve núcleo e unitários; `game.js`, `app/` e `adapters/` ficam comigo.

## Ambiente (esta máquina)
- Node e Git fora do PATH; PowerShell bloqueia `npm.ps1`. Use `.\tools\run.cmd npm test`, `.\tools\run.cmd git status`.
- Gravar arquivos só com `[IO.File]::WriteAllText` e `UTF8Encoding($false)` ou a ferramenta de arquivos; editar código com a ferramenta de substituição de texto; conferir com `npm run build`.

## Pendências e riscos
- Autor ainda não jogou: cartões, sobrevivência, chefes novos, som, controle e toque (sem aparelho real testado).
- Bug do tiro rebatedor "sumindo" não reproduzido; o alcance renovado pode ter resolvido.
- Balanceamento é palpite em `GameConfig` (mapa, sobrevivência, chefes, recompensas, preços, drops, conquistas, calor, escudo, Impulso).
- Nave Mãe usa um círculo grande de colisão (raio 110); vários círculos exigiriam mudar a colisão.
- Arte real pendente (sprites, imagens do menu e da cutscene, ícones, folhas de animação, áudio em arquivo). Configuração só tem volume.
- Sobrevivência: o primeiro nascimento acontece no primeiro passo. Aceleração tem 1 item. Property 18 e tarefa 15 em aberto.
- `npm audit`: 3 vulnerabilidades no Vitest 3 (só desenvolvimento). `checkJs` só roda no editor.
