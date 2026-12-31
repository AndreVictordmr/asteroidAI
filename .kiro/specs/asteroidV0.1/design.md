# Documento de Design

## Overview

Este documento descreve o design técnico da versão 0.1 do jogo estilo Asteroids com elementos de roguelite. O jogo roda no navegador, 2D, para um jogador, com teclado, controle (Gamepad API) ou toque como entrada.

### Decisões principais

| Decisão | Escolha | Justificativa |
|---|---|---|
| Linguagem | JavaScript (ES modules) com tipos em JSDoc | O autor domina JS. JSDoc dá verificação no editor sem compilador, e a migração para TypeScript pode ser feita arquivo por arquivo. Há boa biblioteca de testes baseados em propriedades (fast-check). |
| Renderização | HTML5 Canvas 2D | Suficiente para gráficos vetoriais simples e 100 entidades a 60 FPS. |
| Empacotamento | Nenhum (roda no navegador) | Dispensa Electron. Pode ser adicionado depois sem alterar a lógica de jogo. |
| Build | Vite | Servidor de desenvolvimento e build rápidos, sem framework. |
| Testes | Vitest + fast-check | Testes unitários e de propriedades no mesmo executor. |
| Áudio | Web Audio API | Disponível sem dependências extras. |
| Formato de salvamento | JSON em `localStorage` | JSON é exigido pelo requisito 12. `localStorage` dispensa acesso a arquivos. |

A pilha não estava definida nos requisitos. A escolha acima é uma premissa do design e pode ser trocada sem alterar a lógica de jogo, porque a lógica fica isolada de renderização, áudio e armazenamento.

### Pesquisa e princípios aplicados

- **Passo fixo de simulação.** O requisito 16.3 exige que a simulação dependa do tempo real decorrido, e não da taxa de quadros. O design usa um laço com passo fixo e acumulador de tempo, técnica descrita em [Fix Your Timestep (Gaffer On Games)](https://gafferongames.com/post/fix_your_timestep/). Com isso, a simulação é determinística para uma mesma sequência de entradas e semente, o que facilita os testes.
- **Núcleo puro.** A simulação é uma função `step(estado, entrada, dt) -> estado` sem E/S. Renderização, áudio e disco ficam em adaptadores nas bordas. Isso permite testar a lógica com propriedades.
- **Aleatoriedade injetada.** Todo sorteio (melhorias, drops, spawn, direções de fragmentos) usa um gerador pseudoaleatório com semente, passado como dependência. Os testes controlam o resultado.
- **Parâmetros em configuração.** Valores numéricos (tempos, quantidades, probabilidades) ficam em um objeto `GameConfig`, conforme as premissas dos requisitos.

## Architecture

O jogo tem quatro camadas: plataforma (navegador), adaptadores de E/S, aplicação (máquina de estados e laço) e núcleo de simulação (puro).

```mermaid
graph TD
    subgraph Plataforma
        EL[Navegador: janela, teclado, localStorage]
    end
    subgraph Adaptadores
        IN[InputAdapter: teclado, controle e toque]
        RN[Renderer: Canvas 2D]
        AU[AudioPlayer: Web Audio]
        FS[StorageAdapter: leitura e escrita no localStorage]
    end
    subgraph Aplicacao
        LP[GameLoop: passo fixo e acumulador]
        SM[ScreenStateMachine: menu, modelo, mapa, combate, evento, loja, pausa, resumo, loja permanente]
        SS[SaveSystem]
    end
    subgraph Nucleo
        SIM[Simulation.step: combate]
        RUN[RunFlow: corrida, nos, recompensas]
        MAP[MapGenerator]
        WG[WaveGenerator]
        BLD[Build: catalogo, computeStats, recompensa, loja da partida]
        EVT[Events]
        MOD[ShipModels]
        CO[CollisionSystem]
        PH[Physics: stepShip com impulso]
        SC[Scoring e Currency]
        SH[PermanentShop]
        SER[ProgressSerializer: Impressor e Analisador]
    end
    IN --> LP
    LP --> SM
    SM --> SIM
    SM --> RUN
    RUN --> MAP
    RUN --> BLD
    RUN --> EVT
    RUN --> WG
    BLD --> MOD
    SIM --> PH
    SIM --> CO
    SIM --> SC
    SM --> SH
    SH --> SS
    SS --> SER
    SS --> FS
    SIM -- eventos --> AU
    SM -- ViewModel --> RN
    FS --> EL
```

### Máquina de estados de telas

```mermaid
stateDiagram-v2
    [*] --> MenuPrincipal
    MenuPrincipal --> EscolhaDeModelo: Jogar
    MenuPrincipal --> LojaPermanente: Loja Permanente
    MenuPrincipal --> [*]: Sair
    LojaPermanente --> MenuPrincipal: Voltar
    EscolhaDeModelo --> Mapa: modelo escolhido
    Mapa --> Combate: no de combate, mini chefe ou chefe
    Mapa --> Evento: no de evento
    Mapa --> LojaDaPartida: no de loja
    Combate --> Pausa: tecla de pausa
    Pausa --> Combate: Continuar
    Pausa --> MenuPrincipal: Sair para o menu
    Combate --> Recompensa: no concluido
    Recompensa --> Mapa: recompensa aplicada
    Combate --> Resumo: Pontos_de_Vida = 0 ou chefe final derrotado
    Evento --> Mapa: opcao escolhida
    LojaDaPartida --> Mapa: sair da loja
    Resumo --> MenuPrincipal
```

### Fluxo do laço de jogo

1. A cada quadro de exibição, o `GameLoop` mede o tempo real decorrido e soma ao acumulador (limitado a um máximo para evitar espiral de atraso).
2. Enquanto o acumulador for maior ou igual ao passo fixo `dt` (1/120 s), chama `Simulation.step` e subtrai `dt`.
3. Ao fim, gera um `ViewModel` a partir do estado e chama o `Renderer`. O HUD é calculado do mesmo estado, então pontuação e vida são exibidas no mesmo quadro em que mudam (13.2, 13.3).
4. Eventos emitidos pela simulação (disparo, explosão, dano) são entregues ao `AudioPlayer` e ao sistema de efeitos visuais.

O estado de entrada (teclas) é lido no início de cada quadro e aplicado no primeiro passo, o que mantém a resposta a uma tecla dentro de dois quadros (16.2).

### Decisões de design

- **Wrap da arena em uma única função.** Nave, projéteis, asteroides e fragmentos usam a mesma função `wrap`, que cobre 1.5, 2.5 e 3.5.
- **Pausa como estado de tela.** Em pausa, o laço não chama `Simulation.step`. Assim posições e temporizadores permanecem inalterados (14.3) sem lógica adicional nas entidades.
- **Dados permanentes separados do estado da partida.** `ProgressData` só muda em compras na loja permanente e no fim da partida. O estado da partida (`RunState`) é descartado ao terminar, o que implementa o reset de melhorias (6.6).
- **Estatísticas calculadas, não acumuladas.** computeStats(model, build) recalcula as estatísticas da Nave a partir do modelo e da lista de melhorias. Isso garante que nenhum atributo passe do teto (6.11, 24.5) e simplifica a remoção por evento (20.5).
- **Mapa e corrida no núcleo.** RunFlow, MapGenerator, eventos e loja da partida são funções puras com ng injetado. Só a tela os chama.

## Components and Interfaces

As interfaces abaixo usam sintaxe de tipos TypeScript apenas para descrever contratos. A implementação é JavaScript com os tipos escritos em JSDoc (`@typedef`, `@param`, `@returns`).

### Vec2 e Physics

```ts
interface Vec2 { x: number; y: number }

// Reposiciona p na borda oposta se ultrapassar a arena. Velocidade não é alterada.
function wrap(p: Vec2, arena: { width: number; height: number }): Vec2

// Atualiza a nave por dt. Aplica rotação, propulsão, impulso, atrito e limite de velocidade.
function stepShip(ship: Ship, input: ShipInput, cfg: ShipConfig, dt: number): Ship  // ShipConfig = { arena }; as estatísticas vêm de ship.stats
// ShipInput = { turn: -1|0|1; thrust: boolean; fire: boolean; dash: boolean }

// Disparo (2.1, 2.2): checa fireCooldown do início do passo; devolve a nave com a recarga atualizada e os projéteis criados.
function fireShip(ship: Ship, input: ShipInput, cfg: { ship: { radius; multiShotSpread } }, dt: number): { ship: Ship; projectiles: Projectile[] }
// Move o projétil com wrap; devolve null quando traveled >= range (2.4).
function stepProjectile(p: Projectile, cfg: { arena }, dt: number): Projectile | null
```

Regras de `fireShip` (superaquecimento, 2.6 a 2.9; vale para todo tiro; só existe com `stats.heatCapacity > 0`, senão `heat` e `overheatTimer` não são tocados):
- Com `overheatTimer > 0` no início do passo, o disparo é ignorado, `overheatTimer = max(0, overheatTimer - dt)` e, ao chegar a 0, `heat = 0`.
- Ao disparar: `heat += heatPerShot`. Se `heat >= heatCapacity`, `overheatTimer = overheatTime` (com `overheatTime` 0, `heat` volta a 0 na hora) e a arma trava.
- Passo sem disparo (sem comando ou em recarga): `heat = max(0, heat - heatDecay * dt)`.
- Esfera (`projectileBlastDamage > 0`): o projétil sai com `blastDamage`, `blastRadius`, `piercingLeft = 0` e `bouncesLeft = 0`.
- Valores do tiro base (modelo padrão): `heatPerShot` 1, `heatCapacity` 12, `heatDecay` 6, `overheatTime` 1.
- Colisão da esfera (`resolveCollisions`): ao acertar asteroide, inimigo ou chefe, o projétil é removido e todo asteroide, inimigo e chefe cujo círculo toca o raio `blastRadius` em torno do ponto de impacto, inclusive o alvo atingido, perde `blastDamage` (pontos, explosão e fragmentos como em um tiro). O dano direto `damage` não se aplica e a nave nunca é afetada.

Regras de `stepShip`:
- Rotação: `angle += turn * angularSpeed * dt`, com `turn` em {-1, 0, 1} (1.1).
- Propulsão: `v += (cos(angle), sin(angle)) * accel * dt` quando `thrust` é verdadeiro (1.2).
- Atrito: `v *= max(0, 1 - friction * dt)` quando `thrust` é falso (1.3).
- Limite: se `|v| > maxSpeed`, `v = v / |v| * maxSpeed` (1.4).
- Posição: `p = wrap(p + v * dt)` (1.5).
- Impulso (17): `dash` com `dashTimer <= 0` e `dashCooldown <= 0` inicia o surto: `dashTimer = dashDuration`, `dashCooldown = dashCooldownTime`, `dashDir = (cos(angle), sin(angle))`. Durante o surto, `v = dashDir * (dashDistance / dashDuration)`, sem limite de `maxSpeed` e sem atrito. No fim do surto, `v` é limitada a `maxSpeed`. `dashCooldown` diminui a cada passo, em surto ou não.
- Campos ausentes de impulso (`dashTimer`, `dashCooldown`) valem zero, para manter compatibilidade com os testes das propriedades 1 a 4. `dash` ausente vale falso. Sem `dashDistance` ou `dashDuration` (ou com valor zero), o impulso não ocorre.
- O último passo do surto move a nave só pelo tempo restante (`min(dt, dashTimer)`), para a distância total ser exatamente `dashDistance` mesmo quando `dt` não divide `dashDuration`. O limite a `maxSpeed` vale para a velocidade guardada no fim desse passo.
### Simulation

```ts
interface Simulation {
  step(state: GameState, input: ShipInput, dt: number, rng: Rng): StepResult
}
interface StepResult { state: GameState; events: GameEvent[] }

type GameEvent =
  | { type: 'shot' }
  | { type: 'explosion'; at: Vec2; source: 'asteroid' | 'enemy' | 'boss' }
  | { type: 'shipDamaged' }
  | { type: 'shieldAbsorbed' }
  | { type: 'waveCleared'; wave: number }
  | { type: 'bossDefeated'; profile: string; tier: 'miniBoss' | 'boss' }   // profile = id do perfil (ex. 'scouterMaster'); tier = nível
  | { type: 'dash' }
  | { type: 'survivalEnd' }
  | { type: 'runEnded' }
```

`step` executa, em ordem: física das entidades, disparo da nave, comportamento de inimigos e chefe, colisões, divisão de asteroides, drops de moeda, verificação de fim de onda, de fim do nó (última onda concluída ou chefe derrotado) e de fim de partida. A passagem entre nós, as recompensas e as lojas ficam no `RunFlow`. Implementação (12.1): `step` chama `stepCombat` e, em um `RunState` com `map`, controla a fase: `playing` vazio vira `waveCleared` (espera `waves.clearDelay` e gera a próxima onda com `waveTimer`) ou `nodeCleared` (última onda, mini chefe ou chefe). `nodeCleared` e `ended` congelam o estado. Drop de moeda (10.1): ao fim de stepCombat, cada asteroide (por tamanho) ou inimigo (por tipo) que sumiu no passo sorteia maybeCoinDrop com o ng, depois de todos os outros sorteios do passo; a moeda soma em GameState.coins. Chefe não solta moeda (paga pelo nó). Chances em GameConfig.currency.drops.

### Arena de sobrevivência (5.7 a 5.9)

- `MapNode.arena` (`'wave'` por padrão, ausente vale `'wave'`) e `MapNode.duration` (s, só sobrevivência; `waves` fica 1). `generateMap` sorteia com o `rng`: só nós de combate da camada 2 em diante, com chance `GameConfig.survival.chance`; as camadas 0 e 1 são sempre ondas. A duração vem de `survival.durationByDifficulty` pela dificuldade do nó.
- `enterNode` num nó de sobrevivência põe `wavesTotal: 1`, zera `survivalTime` e `survivalTimer` e gera `survival.initialAsteroids` asteroides grandes na borda, longe da nave (`spawnAsteroid` de `core/waves.js`).
- `step` (`core/simulation.js`): soma `dt` a `survivalTime`. Quando `survivalTimer` esgota (0 ao entrar, então o primeiro nascimento é no primeiro passo), nasce um asteroide (chance `asteroidChance`) ou um inimigo sorteado em `difficultySpec(difficulty).enemyKinds`, na borda e a `minSpawnDistance` ou mais da nave (`spawnAsteroid`/`spawnEnemy` com `edge`), salvo com `maxEntities` asteroides + inimigos vivos. O timer volta a `survivalInterval(time, duration) = max(minInterval, baseInterval / (1 + ramp * time / duration))`.
- Ao chegar a `duration`: fase `nodeCleared` na hora, asteroides, inimigos e projéteis inimigos removidos, evento `survivalEnd`. Não há fim de onda por tela limpa. A morte da nave encerra a corrida como no modo ondas. `completeNode` é o mesmo do combate.
- `survivalTimeLeft(run, cfg?)` (`core/run.js`) devolve os segundos restantes (0 fora da sobrevivência), para o HUD.
### CollisionSystem

```ts
function detectCollisions(state: GameState): Collision[]   // círculo contra círculo, considerando o wrap
function resolveCollisions(state: GameState, hits: Collision[], rng: Rng): { state: GameState; events: GameEvent[] }
```

Resoluções:
- Projétil da nave contra asteroide ou inimigo: aplica dano e remove o projétil (2.3).
- Nave contra asteroide, inimigo ou projétil inimigo: subtrai dano dos Pontos_de_Vida e ativa invulnerabilidade de 1,5 s, exceto se já estiver invulnerável ou com escudo (4.2, 4.3).

Contrato implementado na tarefa 4.2 (`core/collision.js`):
- `detectCollisions(state, cfg = GameConfig)` devolve `Collision[]` com indices: `projectileAsteroid`, `shipAsteroid` e `shipProjectile` (projetil inimigo). Distancia pelo caminho mais curto com wrap. Projetil com `owner` diferente de `enemy` (nave ou drone) acerta asteroides. Inimigos entraram na tarefa 6.
- `resolveCollisions(state, hits, rng, cfg = GameConfig)` devolve `{ state, events }` com `explosion`, `shipDamaged` e `runEnded`. Com `phase === 'ended'` nada muda.
- `GameState` minimo: `{ ship, asteroids, enemies, boss, drones, projectiles, score, phase, nextId }` (`boss` e `Boss | null`; ausente vale null).
- Inimigos e chefe (tarefa 6): `detectCollisions` tambem devolve `projectileEnemy`, `projectileBoss`, `shipEnemy` e `shipBoss`. Projetil da nave contra inimigo ou chefe segue a mesma regra dos asteroides (dano, atravessar, rebater). Ao zerar o hp: soma `pointsFor(kind ou profile)` e emite `explosion` com `source` `enemy` ou `boss`; o chefe emite tambem `bossDefeated`. Contato da nave: `collision.enemyContactDamage` (inimigo) ou `contactDamage` do perfil (chefe), sem destruir o alvo. O dano do projetil inimigo e o `damage` do proprio projetil (inimigo: `enemyProjectileDamage`; chefe: `projectileDamage` do perfil). `nextId` fornece ids aos fragmentos (`splitAsteroid` devolve fragmentos sem `id`).
- Projetil que acerta um asteroide: o alvo perde `damage`. Se `piercingLeft > 0`, atravessa (`piercingLeft - 1`, id do alvo em `hitIds`, para nao acertar o mesmo alvo a cada passo). Senao, se `bouncesLeft > 0`, rebate: a velocidade e espelhada pela normal (centro do alvo para o projetil) so se ele estava entrando, o projetil e posto logo fora do alvo e `bouncesLeft - 1`. Senao, e removido. `traveled` volta a 0 ao rebater (o alcance renova). Alcance: tiro comum 650 px, metralhadora 260 px (`GameConfig`).
- O asteroide nao e destruido pelo contato com a nave. Projetil inimigo que atinge a nave e sempre removido. Invulneravel: sem dano.
- Escudo de impacto (7.4), implementado em `resolveCollisions` (função interna `impact`; `applyShipImpact` só aplica o dano sem escudo): nave invulnerável não gasta o escudo. Com `shieldRechargeTime > 0` e `shieldCooldown` ausente ou 0, o impacto não tira vida, `shieldCooldown = shieldRechargeTime`, `invulnerableFor = invulnerableDuration` (senão o mesmo contato daria dano à Nave no passo seguinte) e emite `shieldAbsorbed`. `shieldReflect > 0`: o projétil inimigo atingido vira projétil `owner: 'ship'` com velocidade invertida e `traveled = 0`. `shieldBlastDamage > 0`: asteroides, inimigos e chefe que tocam o círculo de raio `shieldBlastRadius` ao redor da Nave perdem esse dano (com pontos, explosão e fragmentos como em um tiro). Em recarga, o dano é normal. `stepCombat` reduz `shieldCooldown` com o tempo. `GameState.drones` entra no estado mínimo (ausente vale `[]`).

### AsteroidSystem

```ts
function splitAsteroid(a: Asteroid, rng: Rng): Asteroid[]
// large -> 2 medium; medium -> 3 small; small -> []. Direções distintas (3.2).
// Quantidade por tamanho em cfg.asteroids.<tamanho>.splitCount. Os fragmentos saem em leque em torno do
// rumo do pai, com velocidade do tamanho mais cfg.asteroids.splitImpulse, para longe do ponto da quebra (3.6).
```

### WaveGenerator

```ts
// Implementado como funcoes de `core/waves.js`. waveIndex comeca em 0; firstId (padrao 0) e o primeiro id livre.
function generate(node: MapNode, waveIndex: number, shipPos: Vec2, cfg: GameConfig, rng: Rng, firstId?: number): WaveSpec
function difficultySpec(level: 1 | 2 | 3, cfg: GameConfig): DifficultySpec   // monotônico em level
interface WaveSpec { asteroids: Asteroid[]; enemies: Enemy[]; boss: Boss | null; nextId: number }
interface DifficultySpec { enemyKinds: EnemyKind[]; asteroidCount: number; enemyCount: number; speedFactor: number; minWaves: number; maxWaves: number }
```

- A `DifficultySpec` de cada nível vem de `GameConfig` e cresce com o nível (19.1, 19.2). `maxWaves <= 5` (5.4).
- `generate` usa a `DifficultySpec` do nó. Só gera tipos de Inimigo permitidos pelo nível (19.2).
- Nó de mini chefe e nó de chefe geram o Chefe do perfil guardado em `MapNode.profile` (`GameConfig.bosses.<id>`), com `hp` do perfil (8.1). Sem `profile`, usa o primeiro perfil do nível (`defaultBossProfile`).
- Cada onda de combate soma `asteroidsPerWave` e `enemiesPerWave` por onda à quantidade base. Um tipo de Inimigo só entra a partir de `enemies.<tipo>.minWave` (7.4). Nó de chefe gera só o Chefe.
- Toda entidade é gerada a distância mínima `minSpawnDistance` da nave, medida considerando o wrap (5.5).
### Inimigos e Chefe

```ts
function stepEnemy(e: Enemy, ship: { pos: Vec2 }, cfg: GameConfig, dt: number): { enemy: Enemy; shots: Projectile[] }
function stepBoss(b: Boss, ship: { pos: Vec2 }, cfg: GameConfig, dt: number, ctx?: { rng?: Rng; hunters?: number; projectiles?: Projectile[] }):
  { boss: Boss; shots: Projectile[]; spawns: { kind: 'hunter'; pos: Vec2 }[]; pull: Vec2 | null }
function stepEnemyProjectile(p: Projectile, ship: { pos: Vec2 }, cfg: GameConfig, dt: number): Projectile[]   // tiro teleguiado e bomba
```

Tipos iniciais de Inimigo:
- **Caçador**: persegue a Nave e não atira. Dano por contato.
- **Atirador**: mantém distância e atira na direção da Nave quando ela está dentro do alcance, respeitando a recarga (7.2).

Chefes (8.1 a 8.5). `GameConfig.bosses` tem um perfil por id (`scouterMaster`, `attacker`, `motherShip`, `eliteHunter`, `eliteShooter`) com `tier` (`'boss'` ou `'miniBoss'`), `radius`, `hp`, `contactDamage` e os parâmetros dos padrões, mais `tiers` (ids sorteáveis por nível) e `stageThresholds` (`[2/3, 1/3]`). `generateMap` sorteia com o `rng` o perfil de cada nó de chefe (um dos três) e de mini chefe (um dos dois) em `MapNode.profile`; `makeBoss(id, profile, pos, cfg)` cria o `Boss` desse perfil (aceita também `'boss'`/`'miniBoss'` e usa o primeiro do nível). O estado dos padrões fica no `Boss` (`stage`, `phase`, `timer`, `angle`, `spin`, `side`, `count`, `hidden`). `stepBoss` é puro: recalcula a etapa por `bossStage` (faixa de vida; ao mudar, o estado do padrão reinicia) e devolve `shots` (projéteis `owner: 'enemy'`), `spawns` (inimigos a criar; `simulation.js` dá os ids e respeita o teto de `ctx.hunters`) e `pull` (variação de velocidade a somar na Nave). Tiros atravessam as bordas pelo wrap.
- **Scouter Master** (hexágono): etapa 1 aparece e some (`hidden`: invulnerável e sem colisão; reaparece em outro ponto de `appearPoints`, sorteado com `rng`) atirando em espiral; etapa 2 leques a partir dos quatro cantos (recuados por `corners.inset`, porque com o wrap os cantos da borda são o mesmo ponto), um canto por vez; etapa 3 no meio, atira girando no sentido horário e depois no anti-horário.
- **Attacker**: etapa 1 parado atirando pelas quatro diagonais; etapa 2 bombas (projétil com `fuse` e `debris`) que explodem em destroços; etapa 3 quica nas bordas sem wrap e atira girando.
- **Nave Mãe**: corpo grande (`radius` 110) encostado em um lado, acompanha a altura da Nave; etapa 1 leques; etapa 2 leques e chama `hunter` (teto `summon.maxAlive` de vivos); etapa 3 some e reaparece nos lados esquerdo e direito.
- **Batedor Elite** (mini, variação do caçador): ciclo perseguir, aviso (`telegraphTime`, mira), investida a `chargeSpeed` (Impulso), onda de projéteis lentos ao fim da investida e recuperação; atração: dentro de `pull.radius` puxa a Nave.
- **Atirador Elite** (mini, variação do atirador): mantém distância, desvia dos projéteis da Nave que vêm em sua direção (`dodgeRadius`), atira tiros normais e a cada `guidedEvery` um meio teleguiado (`projectile.turnRate`, rad/s, gira devagar rumo à Nave em `stepEnemyProjectile`); alcance dos tiros `projectileRange` (bem longo).
- O `step` ignora um chefe `hidden` como alvo de drones e a colisão (`detectCollisions` e `damageBoss`) o ignora. Em nó de chefe, o nó termina quando o chefe cai (caçadores chamados não seguram o fim). O evento `bossDefeated` traz `profile` (id) e `tier`; a pontuação usa `score[tier]`. A barra de vida (8.3) e a moeda do nó (`nodeCoins('miniBoss' | 'boss')`) seguem o `tier`.
### Build (melhorias de partida)

```ts
type BuildCategory = 'shot' | 'acceleration' | 'dash' | 'help'
type HelpSub = 'drones' | 'sustain' | 'shield'   // toda Ajuda é subcategoria e modificação (22.2)
type UpgradeType = 'attribute' | 'adjective' | 'cooldown'
type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary'

interface BuildUpgrade {
  id: string; name: string; description: string
  category: BuildCategory; sub?: HelpSub
  type: UpgradeType; rarity: Rarity
  group: 'attribute' | 'modification'   // adjetivos e itens-base de subcategoria de Ajuda (drone, escudo) são 'modification'; atributos e recargas, inclusive os de modificações, são 'attribute' (6.16)
  maxLevel: number
  stat?: keyof ShipStats        // atributo ou recarga afetado
  step?: number                 // variação do stat por nível (negativa para tempos)
  trait?: keyof ShipStats       // modificação: estatística de comportamento que passa de 0 para o valor inicial
  requires?: string             // id da modificação exigida (ex.: 'bounce' para rebatidas, 'shieldBlast' para dano do escudo, 'drones' para número de drones)
  set?: Partial<ShipStats>      // modificação: valores que DEFINEM estatísticas (modo de tiro), aplicados antes dos step
  limitDelta?: Partial<Record<keyof ShipStats, number>>   // soma ao max e ao min do modelo (negativo baixa o teto ou o piso)
  exclusive?: string            // grupo de exclusão (ex.: 'shot' e 'help' são os slots de Tiro e Ajuda): só uma modificação do grupo instalada (22.13)
}
interface BuildEntry { id: string; level: number }

// Categorias ativas: as três base (shot, acceleration, dash) e cada subcategoria de Ajuda cuja modificação está instalada (22.11)
function activeCategories(build: BuildEntry[], catalog: BuildUpgrade[]): (BuildCategory | HelpSub)[]

function computeStats(model: ShipModel, build: BuildEntry[], catalog: BuildUpgrade[]): ShipStats
function isComplete(model: ShipModel, build: BuildEntry[], u: BuildUpgrade, catalog: BuildUpgrade[]): boolean
function addOrEvolve(build: BuildEntry[], id: string, catalog: BuildUpgrade[], model?: ShipModel): BuildEntry[]   // model (opcional) ativa a recusa por Teto_de_Atributo
function removeUpgrade(build: BuildEntry[], id: string): BuildEntry[]
```

- `computeStats` aplica, nesta ordem: base de `model.baseStats` → `set` das Modificações → soma de `level * step` de cada entrada → teto (`max + limitDelta`) → piso (`min + limitDelta`), com `limitDelta` somado entre as Modificações instaladas (6.11, 24.5). Melhorias cuja `requires` não está instalada são ignoradas.
- Slots (22.13): Tiro 1, Ajuda 1, Impulso 1, Aceleração 2 (`Base nave.png`). As Modificações de um mesmo slot compartilham `exclusive` (`shot`: múltiplo, múltiplo épico, perfurante, rebatedor, metralhadora, esfera; `help`: drone, escudo, sustentação). `addOrEvolve` devolve a mesma build quando o slot já tem outra Modificação, e `isExclusiveBlocked(build, u, catalog)` (`core/build.js`) expõe a regra para recompensa de combate e loja da partida (tarefas 9.3 e 9.4), que devem filtrar candidatos com ela. Atributos não ocupam slot.
  - `machineGun` (rara): `set` fireInterval 0,08, projectileDamage 0,6, heatCapacity 30, overheatTime 1,5; `limitDelta` projectileDamage −2 (teto 6 → 4) e fireInterval −0,04 (piso 0,1 → 0,06; no modelo `bulwark`, 0,14 → 0,10).
  - `sphere` (rara): `set` fireInterval 0,7, heatCapacity 3, heatDecay 0,5 (com o resfriamento base de 6/s a arma nunca esquentaria), overheatTime 2 (o maior), projectileBlastDamage 4, projectileBlastRadius 50.
  - `multiShot` (comum, atributo, +1: 2 projéteis) e `multiShotEpic` (épica, atributo, +4: 5 projéteis); `projectileCount` tem teto 5 em todos os modelos.
- Raridades do catálogo: comum = shotDamage, fireRate, shotRange, speed, friction, dashDistance, dashCooldown, bounceCount, sustainHp, shieldRecharge; incomum = multiShot, pierce, nimble, sustain, shieldBlastPower, droneCount; rara = bounce, drones, shield, shieldReflect, machineGun, sphere; épica = multiShotEpic, shieldBlast; lendária = nenhuma por enquanto.
- Um adjetivo define o valor inicial de um comportamento. Exemplo: `bounce` leva `projectileBounces` de 0 a 1. A melhoria de atributo `bounceCount` (com `requires: 'bounce'`) soma rebatidas por nível (6.15). O mesmo vale para o impulso com dano no fim (`dashEndDamage`, `dashEndRadius`) e para o escudo que causa dano (`shieldBlast`). A modificação não muda, o valor dela sobe (22.12).
- `isComplete` é verdadeiro se `level == maxLevel` ou se o atributo já está no limite do modelo (6.12).
- `addOrEvolve` soma um nível a uma Melhoria_de_Atributo existente ou insere o item no nível 1. Para uma Modificação já instalada, devolve a build sem mudança. Só `applyEventOption` remove ou troca Modificações (6.5, 6.17).
- `removeUpgrade` só é chamado por evento de remoção (20.5).
- Catálogo inicial: pelo menos oito itens, com ao menos um em cada categoria (6.3), pelo menos um adjetivo de comportamento (6.8) e as subcategorias de Ajuda `drones`, `sustain` e `shield` (22.2, 22.6).
- O catálogo fica em `GameConfig.upgrades.catalog` (32 itens). Uma Modificação soma `step` à estatística `trait` (o valor inicial do comportamento) com `maxLevel` 1; um atributo soma `level * step` à `stat`. `computeStats` ignora melhorias cuja `requires` não está instalada e só aplica piso e teto a estatísticas que existem em `model.limits` (atributos de modificação, como `droneCount` e `shieldRechargeTime`, não têm piso, para o 0 de "sem a modificação" valer). `removeUpgrade(build, id, catalog)` remove também as melhorias que exigiam a removida. O catálogo ainda não tem adjetivo de Impulso (`dashEndDamage`/`dashEndRadius` existem em `ShipStats`, mas nada os usa) e o adjetivo de Aceleração (`nimble`) só aumenta `angularSpeed`.
- Escudo (subcategoria `shield` de Ajuda): ativado pelo impacto. Se `shieldRechargeTime > 0` e `shieldCooldown == 0`, o dano que atingiria a Nave é absorvido, `shieldCooldown = shieldRechargeTime` e os adjetivos agem: `shieldReflect` devolve o Projétil inimigo com a direção invertida, e `shieldBlastDamage` causa dano aos inimigos e asteroides dentro de `shieldBlastRadius`. Durante a recarga o dano é aplicado normalmente (22.6 a 22.10).
- Drones (`core/drones.js`): entidade `Drone` com `syncDrones(drones, count, ship)` (mantém exatamente `droneCount`) e `stepDrones(drones, ship, targets, cfg, dt)`. Cada drone orbita a Nave (ponto de órbita distribuído em círculo, que gira com a Nave) e, com a recarga pronta, atira no alvo mais próximo dentro de `drones.range`, com projétil `owner: 'drone'`. Valores em `GameConfig.drones`. `stepCombat` chama os dois e guarda a lista em `GameState.drones` (ausente vale `[]`). O número de drones vem de `stats.droneCount`.
- Drone de proteção (22.15): Drone com kind: 'guard', phase (idle ou spin), 	imer, spinAngle e hitIds. syncGuards mantém stats.guardDroneCount e stepGuards faz o ciclo: em repouso orbita perto da nave; com a recarga pronta e algum alvo a guard.trigger px da nave, gira por guard.activeTime em raio guard.spinRadius; ao fim entra em recarga de guard.cooldown. detectCollisions emite guardHit (asteroide, inimigo ou chefe tocado, ainda fora de hitIds) e esolveCollisions causa guard.damage uma vez por alvo por giro. O drone de tiro agora tem intervalo longo (drones.fireInterval 1,6 s). Os dois tipos ficam em GameState.drones, ocupam o slot de Ajuda e se excluem com escudo e sustentação. Itens: guardDrone (rara) e guardDroneCount (incomum, requer guardDrone). Catálogo com 26 itens.

### Opções do escudo e do Impulso (22.16, 22.17)

- **Escudo: opções excludentes.** `shieldBlast` (dano), `shieldReflect` (refletor) e `shieldPhase` (dimensão) têm `exclusive: 'shieldMode'` e `requires: 'shield'`. O escudo base continua no grupo `help`. Só uma opção por build; `canGrant` e `isExclusiveBlocked` já respeitam o grupo. Trocar o escudo (`swapMod`) usa `removeUpgrade`, que remove as opções e atributos dependentes.
- **Dimensão.** `shieldPhase` (rara) define `shieldPhaseTime` (1,5 s). Atributo `shieldPhaseTime` (incomum, requer `shieldPhase`, +0,5 s por nível, 3 níveis, teto 3). Em `impact` (`collision.js`), com o escudo pronto e `shieldPhaseTime > 0`: sem dano, `invulnerableFor = shieldPhaseTime` (a nave pisca) e `shieldCooldown = shieldRechargeTime + GameConfig.shield.phaseRechargeBonus`.
- **Impulso: slot único** (`exclusive: 'dash'`). `dashDamage` (incomum) define `dashContactDamage` (1); atributo `dashDamagePower` (+1 por nível, 3 níveis, teto 4, requer `dashDamage`). `detectCollisions` emite `dashHit` para asteroide, inimigo e chefe tocados enquanto `ship.dashTimer > 0`; `resolveCollisions` aplica o dano e guarda o id em `ship.dashHitIds` (um dano por alvo por surto; `stepShip` zera a lista ao iniciar um surto).
- **Desaparecer.** `dashGhost` (rara) define `stats.dashGhost = 1`. `stepShip` ao iniciar o surto soma `GameConfig.dash.ghostCooldownBonus` à recarga e põe `invulnerableFor >= dashDuration`; `impact` também ignora o dano com `dashGhost` e `dashTimer > 0`. O renderer usa `ship.dashTimer > 0` com `stats.dashGhost`.
- Catálogo com 32 itens. Conquistas: `shieldPhase` e `shieldPhaseTime` em Exterminador, `dashDamage` e `dashDamagePower` em Caçador de rochas, `dashGhost` em Veterano.
### Recompensa de combate

```ts
type CombatReward = { kind: 'upgrade'; id: string; evolved: boolean } | { kind: 'coins'; amount: number }
function rollCombatReward(run: RunState, difficulty: 1|2|3, unlocked: string[], catalog: BuildUpgrade[], cfg: RewardConfig, rng: Rng): CombatReward
```

Algoritmo (23): sorteia o grupo (`attribute` com peso `attributeWeight`, `modification` com o peso restante, ambos em `GameConfig`) e depois uma categoria ativa (`activeCategories`). Grupo `attribute`: se a build já tem Melhoria_de_Atributo da categoria, sorteia uma delas. Se estiver completa, devolve `coins`. Se não, devolve `upgrade` com `evolved: true`. Se a build não tem nenhuma, sorteia uma liberada da categoria pela Raridade (probabilidades por dificuldade em `GameConfig`) e devolve `upgrade` com `evolved: false`. Grupo `modification`: sorteia uma Modificação liberada da categoria que a build ainda não tem, e devolve `upgrade` com `evolved: false`. Nunca evolui nem troca uma Modificação instalada. Itens com `requires` só entram se o requisito estiver na build. Se não há candidato, devolve `coins`.

### Loja da partida e eventos

```ts
interface Stock { items: { id: string; price: number }[]; rerolls: number }   // até 6 itens (21.5)
function rollStock(run: RunState, unlocked: string[], catalog: BuildUpgrade[], cfg: ShopConfig, rng: Rng): Stock
function buyFromStock(run: RunState, stock: Stock, id: string, catalog: BuildUpgrade[]): { run: RunState; stock: Stock } | { error: 'insufficientFunds' | 'notInStock' }
function rerollCost(stock: Stock, cfg: ShopConfig): number   // base + passo * rerolls
function reroll(run: RunState, stock: Stock, unlocked: string[], catalog: BuildUpgrade[], cfg: ShopConfig, rng: Rng): { run: RunState; stock: Stock } | { error: 'insufficientFunds' }

interface EventOption { label: string; effect: EventEffect }
type EventEffect = { kind: 'grant'; category: BuildCategory } | { kind: 'grantId'; id: string } | { kind: 'remove' } | { kind: 'swapMod' } | { kind: 'coins'; amount: number } | { kind: 'heal'; amount: number }
interface EventDef { id: string; title: string; description: string; options: EventOption[] }   // 2 ou 3 opções (20.2)
function rollEvent(catalog: EventDef[], rng: Rng): EventDef | null   // null se vazio (20.4)
function applyEventOption(run: RunState, opt: EventOption, choice: { removeId?: string }, unlocked: string[], catalog: BuildUpgrade[], rng: Rng): RunState
```

- O preço vem da Raridade (`priceByRarity`). Itens do estoque são distintos e liberados.
- O custo de renovação é pago pelo Jogador e soma `rerollStep` por renovação anterior. O passo pode ser zero em `GameConfig`.
- O catálogo de eventos é dado de configuração. Vazio, o nó de evento é passagem sem efeito (20.3, 20.4). Só os efeitos `remove` e `swapMod` mudam Modificações instaladas, e só em eventos (20.5, 6.17). A loja da partida (`rollStock`) não oferece Modificação já instalada (21.6).

### MapGenerator

```ts
type NodeKind = 'combat' | 'event' | 'shop' | 'miniBoss' | 'boss'
interface MapNode { id: number; layer: number; kind: NodeKind; profile?: string /* só miniBoss e boss */; difficulty?: 1 | 2 | 3; waves?: number; arena?: 'wave' | 'survival'; duration?: number; next: number[] }
interface GameMap { nodes: MapNode[]; startId: number; bossId: number }

function generateMap(cfg: GameConfig, rng: Rng): GameMap   // usa cfg.map e cfg.waves (ondas por dificuldade)
function nextNodes(map: GameMap, currentId: number): MapNode[]
```

- O mapa é em camadas, no formato de losango do desenho: `cfg.layerWidths` (por exemplo `[1, 2, 3, 2, 3, 2, 1]`). A primeira camada tem o nó inicial. A última tem só o Nó_de_Chefe.
- Toda rota cruza cada camada uma vez. Por isso `cfg.shopLayer` é uma camada só de lojas e `cfg.miniBossLayer` é uma camada só de mini chefes. Assim toda rota tem loja e mini chefe (18.3). As demais camadas sorteiam `combat` ou `event` por pesos em `GameConfig`.
- Nós de combate recebem `difficulty` e `waves` (1 a 5) dentro dos limites da `DifficultySpec`.
- Ligações: cada nó liga a um ou dois nós da camada seguinte, e todo nó da camada seguinte recebe pelo menos uma entrada. Isso garante o caminho do início ao chefe (18.4).
- O mapa depende só de `cfg` e do `rng` com semente (18.5).
- Implementado (tarefas 9.1 a 9.5): o nó inicial é um combate de dificuldade 1 e precisa ser concluído como os outros. `enterNode` só aceita o nó inicial antes de qualquer conclusão e, depois, nós ligados ao nó concluído atual. Mini chefe e chefe têm `waves: 1`. Configuração em `GameConfig.map`, `rewards`, `shop`, `currency` e `events` (vazio). `nodeCoins` está em `core/scoring.js`. `buyFromStock` tira o item comprado do estoque e os que ficaram bloqueados (slot ocupado); item não aplicável devolve `notInStock`. `refreshShip(run)` (`core/run.js`) recria a nave com a build atual mantendo a vida; `enterNode`, `completeNode` e `applyEventOption` já o chamam. `swapMod` troca por outra Modificação liberada do mesmo slot, sorteada. `rollCombatReward`, `rollStock` e eventos usam `canGrant` (`core/build.js`), que repete o teste de `addOrEvolve` (requisito, slot, nível máximo e teto).

### ShipModels

```ts
interface StatLimit { min?: number; max?: number }
interface ShipModel {
  id: string; name: string; description: string
  baseStats: ShipStats; baseHp: number
  limits: Partial<Record<keyof ShipStats, StatLimit>>   // Teto_de_Atributo
  price: number                                          // 0 para o modelo padrão
}
```

- Três modelos em `GameConfig` (24.1). O `standard` usa os valores neutros do jogo e é liberado por padrão. Os outros dois têm pelo menos um valor melhor e um pior que o `standard` (24.3).
- `computeStats` e a criação da Nave usam sempre o modelo escolhido (24.2, 24.5).
- `createShip(model, cfg = GameConfig, build = [])` (`core/models.js`) devolve a Nave completa: `stats = computeStats(...)`, `hp = maxHp = baseHp + stats.bonusHp`, recargas zeradas (`fireCooldown`, `dashTimer`, `dashCooldown`, `shieldCooldown`), parada no centro da arena e apontando para cima. `getModel(id, cfg)` procura o modelo. Os modelos ficam em `GameConfig.models` (o primeiro é o `standard`): `standard` (grátis), `interceptor` (150: mais veloz e ágil; 2 de vida, dano máximo 4) e `bulwark` (250: 5 de vida e mais vida extra; mais lenta e de tiro mais vagaroso).

### RunFlow (corrida)

```ts
function startRun(model: ShipModel, seed: number, cfg: GameConfig): RunState
function enterNode(run: RunState, nodeId: number, rng: Rng): RunState        // só para nós ligados ao atual (18.2)
function completeNode(run: RunState, rng: Rng, progress: ProgressData, cfg: GameConfig): { run: RunState; reward: CombatReward | null }
function finishRun(progress: ProgressData, run: RunState, victory: boolean): { progress: ProgressData; summary: RunSummary }
```

`completeNode` soma a moeda do nó (por dificuldade), sorteia a `CombatReward` nos nós de combate e de mini chefe e marca o nó como concluído. O nó de chefe termina a partida com vitória.

### Scoring e Currency

```ts
function pointsFor(kind: ScorableKind, cfg: ScoreConfig): number
function nodeCoins(difficulty: 1 | 2 | 3 | 'miniBoss' | 'boss', cfg: CurrencyConfig): number   // fonte principal (10.2)
function maybeCoinDrop(kind: ScorableKind, cfg: CurrencyConfig, rng: Rng): number              // fonte secundária (10.1)
```

`nodeCoins` é não negativa e não decrescente na dificuldade (19.3). `maybeCoinDrop` devolve 0 ou a quantidade configurada para o tipo.
### PermanentShop (Loja permanente)

```ts
type PurchaseResult =
  | { ok: true; progress: ProgressData }
  | { ok: false; reason: 'insufficientFunds' | 'alreadyUnlocked' | 'unknownItem' }

type ShopItemRef = { kind: 'upgrade'; id: string } | { kind: 'model'; id: string }
function purchase(progress: ProgressData, item: ShopItemRef, upgrades: BuildUpgrade[], models: ShipModel[], priceByRarity?: Record<Rarity, number>): PurchaseResult   // preço da melhoria vem de GameConfig.permanentShop.priceByRarity
function priceOf(item: ShopItemRef, upgrades: BuildUpgrade[], models: ShipModel[]): number | null
```

A loja libera Melhorias_de_Partida e Modelos_de_Nave. Ela não concede melhorias de atributo (11.7). O conjunto liberado por padrão (11.6, 24.1) vem de `GameConfig`. Em compra recusada, o estado não muda e a mensagem de erro é exibida (11.3, 11.4). Após compra bem-sucedida, o `SaveSystem` grava o progresso (11.5).
### Serialização (Impressor e Analisador)

```ts
function printProgress(data: ProgressData): string                 // Impressor / Serializador: JSON válido
function parseProgress(text: string, cfg?: GameConfig): { ok: true; data: ProgressData } | { ok: false; error: ParseError }   // Analisador; cfg valida os ids\nfunction initialProgress(cfg?: GameConfig): ProgressData   // 12.2; liberados por padrão em GameConfig.progress

interface ParseError { field: string; message: string }
```

O Analisador valida cada campo: ausência, tipo e intervalo (saldo >= 0, níveis entre 0 e o máximo do catálogo, recorde >= 0, `version` conhecido). O erro identifica o campo inválido (12.8). `JSON.parse` malformado gera erro com `field: '$'`.

### SaveSystem e StorageAdapter

```ts
// Chaves de texto, como no localStorage. Síncrono, mas o contrato continua simples de trocar.
interface StorageAdapter {
  read(key: string): string | null     // null se não existir
  write(key: string, text: string): void
}
interface SaveSystem {
  load(): { data: ProgressData; notice?: string }
  save(data: ProgressData): void
}
```

Chaves usadas: `asteroid.progress` (dados atuais) e `asteroid.progress.bak-<timestamp>` (cópia de segurança).

Comportamento de `load`:
- Chave ausente: retorna dados iniciais e grava a chave (12.2).
- Conteúdo inválido: grava o texto original em `asteroid.progress.bak-<timestamp>`, retorna dados iniciais e preenche `notice` para informar o Jogador (12.3).
- `save` grava o JSON completo em uma única chamada de `write`. O `localStorage` não deixa gravação parcial, então não há arquivo temporário.

O `StorageAdapter` de produção envolve `window.localStorage`. Os testes usam uma implementação em memória (um `Map`). Se `write` lançar erro (cota cheia, modo privado), a interface mostra um aviso e o jogo continua.

### Configuração de jogo, entrada e tela

```ts
type InputKind = 'keyboard' | 'gamepad' | 'touch'
interface GameSettings {
  version: 1
  volume: { sfx: number; music: number }          // 0..1
  screen: { minScale: number; maxScale: number }  // escala do canvas em relação à Arena lógica
  input: 'auto' | InputKind                         // 'auto' usa a detecção
}
function detectInput(env: { hasTouch: boolean; gamepads: number }): InputKind   // gamepad > touch > keyboard
function fitScale(win: { width: number; height: number }, arena: { width: number; height: number }, s: GameSettings['screen']): number
function parseSettings(text: string, defaults: GameSettings): GameSettings       // campo inválido volta ao padrão
```

- Os valores padrão ficam em `src/assets/conf/settings.json`, importado pelo `game.js`. As escolhas do Jogador ficam no `localStorage`, na chave `asteroid.settings` (25.5).
- `detectInput`, `fitScale` e `parseSettings` são puras e ficam em `app/settings.js`. O `InputAdapter` lê teclado, Gamepad API (`navigator.getGamepads`, eventos `gamepadconnected` e `gamepaddisconnected`) e toque, e produz o mesmo `ShipInput` (25.2, 25.4).
- No toque, o `Renderer` desenha os controles na tela: giro à esquerda e à direita, propulsão, disparo, impulso e pausa (25.3).
- `fitScale = clamp(min(win.width / arena.width, win.height / arena.height), minScale, maxScale)`. A Arena lógica não muda, só o tamanho exibido (26.1 a 26.3). Abaixo do mínimo, a página mostra aviso para girar o aparelho (26.4).

### Renderer, HUD e Áudio

```ts
interface HudViewModel { score: number; hp: number; maxHp: number; wave: number; activeUpgrades: string[]; boss?: { hp: number; maxHp: number } }
function buildHud(state: GameState): HudViewModel
function formatUpgradeOption(u: RunUpgrade): string
function formatShopEntry(u: PermanentUpgrade, level: number): string
function formatSummary(r: RunSummary): string

interface AudioPlayer { play(sfx: 'shot' | 'explosion' | 'damage'): void; setVolume(channel: 'sfx' | 'music', v: number): void; startMusic(): void; stopMusic(): void }
```

As funções `build*` e `format*` são puras e testáveis. O `Renderer` apenas desenha o resultado. A nave invulnerável pisca (4.5). Efeitos de explosão e dano são partículas gerenciadas pelo `Renderer` a partir dos eventos (15.2, 15.3).

## Data Models

```ts
interface Ship {
  pos: Vec2; vel: Vec2; angle: number
  hp: number; maxHp: number
  invulnerableFor: number        // segundos restantes
  fireCooldown: number           // segundos restantes
  dashTimer: number; dashCooldown: number; dashDir: Vec2
  shieldCooldown: number         // segundos restantes; 0 = escudo pronto (se shieldRechargeTime > 0)
  heat: number; overheatTimer: number   // calor da arma e bloqueio restante (s); ausentes valem 0
  stats: ShipStats
}

interface ShipStats {
  maxSpeed: number; accel: number; angularSpeed: number; friction: number
  projectileDamage: number; fireInterval: number; projectileCount: number
  piercing: number; projectileSpeed: number; projectileRange: number
  projectileBounces: number                  // 0 sem o adjetivo de rebatida
  dashDistance: number; dashDuration: number; dashCooldownTime: number
  dashEndDamage: number; dashEndRadius: number   // 0 sem a modificação de dano no fim do impulso
  droneCount: number
  bonusHp: number                            // pontos de vida somados a baseHp (modificação de sustentação)
  shieldRechargeTime: number                 // 0 sem escudo; tempo de recarga após absorver um impacto
  shieldReflect: number                      // 0 ou 1: adjetivo refletor
  shieldBlastDamage: number                  // 0 sem o adjetivo de dano; dano em área no impacto
  shieldBlastRadius: number
  shieldPhaseTime: number                    // 0 sem o escudo de dimensão; segundos sem dano após absorver o impacto
  dashContactDamage: number                  // 0 sem o Impulso com dano; dano por alvo tocado durante o surto
  dashGhost: number                          // 0 ou 1: Impulso que desaparece (invulnerável no surto, recarga maior)
  heatPerShot: number; heatCapacity: number  // calor por disparo e limite; heatCapacity 0 ou ausente = sem superaquecimento
  heatDecay: number; overheatTime: number    // calor perdido por segundo sem disparar; bloqueio ao superaquecer (s)
  projectileBlastDamage: number              // 0 sem o tiro de esfera; dano em área
  projectileBlastRadius: number
}

// Campos de calor ausentes valem 0. A esfera acrescenta blastDamage/blastRadius (ausentes = 0, tiro comum).
interface Projectile { pos: Vec2; vel: Vec2; damage: number; traveled: number; range: number; piercingLeft: number; bouncesLeft: number; hitIds?: number[]; blastDamage?: number; blastRadius?: number; turnRate?: number /* tiro inimigo teleguiado (rad/s) */; fuse?: number; debris?: { count: number; speed: number; range: number; damage: number } /* bomba inimiga */; owner: 'ship' | 'enemy' | 'drone' }

type AsteroidSize = 'large' | 'medium' | 'small'
interface Asteroid { id: number; pos: Vec2; vel: Vec2; size: AsteroidSize; hp: number; radius: number }

interface Enemy { id: number; kind: 'hunter' | 'shooter'; pos: Vec2; vel: Vec2; hp: number; fireCooldown: number; speedFactor?: number }   // speedFactor vem da dificuldade (padrao 1)
interface Boss { id: number; profile: string /* id em GameConfig.bosses */; pos: Vec2; vel: Vec2; hp: number; maxHp: number; stage: 1 | 2 | 3; phase: string; timer: number; angle: number; spin: 1 | -1; side: -1 | 1; count: number; hidden: boolean; fireCooldown: number }
interface Drone { pos: Vec2; fireCooldown: number }


interface RunState {
  seed: number
  modelId: string
  map: GameMap
  currentNodeId: number
  completedNodeIds: number[]
  screen: 'map' | 'combat' | 'event' | 'shop' | 'ended'
  victory: boolean
  coins: number
  survivalTime: number; survivalTimer: number   // arena de sobrevivência: tempo decorrido e contagem até o próximo nascimento
  score: number
  build: BuildEntry[]
  // combate (preenchido quando screen === 'combat')
  waveIndex: number; wavesTotal: number
  ship: Ship
  asteroids: Asteroid[]; enemies: Enemy[]; boss: Boss | null; drones: Drone[]
  projectiles: Projectile[]
  phase: 'playing' | 'waveCleared' | 'nodeCleared' | 'ended'
}

interface ProgressData {
  version: 2
  balance: number                       // Saldo, inteiro >= 0
  unlockedUpgrades: string[]            // ids de BuildUpgrade liberados, sem repetição
  unlockedModels: string[]              // ids de ShipModel liberados, sem repetição
  highScore: number                     // inteiro >= 0
}

interface RunSummary { nodesCompleted: number; score: number; coinsLeft: number; victory: boolean; newRecord: boolean }
```

Exemplo do JSON de salvamento (valor da chave `asteroid.progress`):

```json
{
  "version": 2,
  "balance": 120,
  "unlockedUpgrades": ["shotDamage", "dashDistance"],
  "unlockedModels": ["standard"],
  "highScore": 5400
}
```

Invariantes do modelo:
- `0 <= ship.hp <= ship.maxHp`.
- `|ship.vel| <= ship.stats.maxSpeed`, exceto durante o surto do Impulso.
- Posições de todas as entidades ficam dentro da arena após cada passo.
- Cada atributo de `ship.stats` respeita `model.limits`.
- `balance`, `highScore` e `coins` são inteiros não negativos. Os ids em `unlockedUpgrades` e `unlockedModels` existem nos catálogos e `standard` está sempre liberado.
- `currentNodeId` é o nó inicial ou um nó ligado a um nó concluído.
## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Reflexão sobre redundância

Os critérios de wrap (1.5, 2.5, 3.5) usam a mesma função e viram uma propriedade. Os critérios de pontuação (3.4, 7.3) viram uma propriedade. Os critérios de seleção de melhorias (6.1, 6.5) viram uma propriedade. Aplicar e acumular melhorias (6.2, 6.4) viram uma propriedade. As propriedades de formatação (6.7, 10.3, 11.1, 13.1) ficam separadas porque validam funções diferentes. Os critérios de round trip e validade do JSON (12.4 a 12.7) ficam em uma propriedade de round trip mais uma de validade do JSON. Critérios de UI, desempenho e catálogos fixos viram testes de exemplo ou de fumaça e não aparecem aqui.

### Property 1: Rotação da nave

*For any* nave, direção de giro em {-1, +1} e passo `dt` positivo, o ângulo após `stepShip` deve ser igual ao ângulo anterior mais `turn * angularSpeed * dt` (módulo 2π).

**Validates: Requirements 1.1**

### Property 2: Propulsão e limite de velocidade

*For any* nave, ângulo e sequência de passos com propulsão ativa, o módulo da velocidade nunca deve exceder `maxSpeed`, e, quando o módulo está abaixo do limite, a componente da velocidade na direção apontada deve aumentar.

**Validates: Requirements 1.2, 1.4**

### Property 3: Atrito sem propulsão

*For any* nave e passo `dt` sem propulsão, o módulo da velocidade não deve aumentar e a direção do vetor velocidade deve ser mantida.

**Validates: Requirements 1.3**

### Property 4: Wrap da arena

*For any* posição de qualquer entidade (nave, projétil, asteroide) e qualquer arena, `wrap` deve retornar uma posição dentro da arena e a velocidade da entidade deve permanecer igual.

**Validates: Requirements 1.5, 2.5, 3.5**

### Property 5: Disparo e recarga

*For any* nave com ângulo qualquer, um comando de disparo deve criar projéteis na direção apontada se e somente se `fireCooldown <= 0`. Se `fireCooldown > 0`, nenhum projétil é criado.

**Validates: Requirements 2.1, 2.2**

### Property 6: Colisão de projétil da nave com alvo

*For any* projétil da nave que colide com um asteroide ou inimigo, o hp do alvo deve diminuir pelo dano do projétil, e o projétil deve ser removido, exceto quando restar atravessamento.

**Validates: Requirements 2.3**

### Property 7: Alcance máximo do projétil

*For any* projétil e sequência de passos sem colisão, o projétil deve ser removido quando a distância percorrida chega ao alcance máximo e não deve existir com distância percorrida maior que o alcance.

**Validates: Requirements 2.4**

### Property 8: Divisão de asteroides

*For any* asteroide destruído, se o tamanho for grande, o resultado deve ser exatamente dois fragmentos médios. Se for médio, exatamente três fragmentos pequenos. Se for pequeno, o resultado deve ser vazio. As direções dos fragmentos são distintas entre si, e a velocidade de cada fragmento é pelo menos `speedMin` do tamanho mais `splitImpulse`.

**Validates: Requirements 3.2, 3.3, 3.6**

### Property 9: Pontuação por destruição

*For any* pontuação inicial e alvo destruído (asteroide de qualquer tamanho ou inimigo de qualquer tipo), a pontuação final deve ser igual à inicial mais o valor configurado para aquele tamanho ou tipo.

**Validates: Requirements 3.4, 7.3**

### Property 10: Pontos de vida iniciais

*For any* modelo de nave, os Pontos_de_Vida da nave ao iniciar a partida devem ser iguais a `baseHp` do modelo e `hp == maxHp`.

**Validates: Requirements 4.1, 24.2**

### Property 11: Dano e invulnerabilidade

*For any* nave e colisão com perigo, se a nave não estiver invulnerável nem protegida por escudo, os Pontos_de_Vida devem diminuir pelo dano e `invulnerableFor` deve passar a 1,5 s. Se estiver invulnerável, os Pontos_de_Vida não devem mudar.

**Validates: Requirements 4.2, 4.3**

### Property 12: Fim de partida por vida zero

*For any* estado de partida, se os Pontos_de_Vida da nave chegam a zero, a fase da partida deve passar a `ended`.

**Validates: Requirements 4.4**

### Property 13: Dificuldade crescente

*For any* par de níveis `a < b`, a `DifficultySpec` de `b` deve ter quantidade de asteroides, quantidade de inimigos e fator de velocidade maiores ou iguais aos de `a`, e o conjunto de tipos de inimigo de `a` deve estar contido no de `b`. O número máximo de ondas de qualquer nível não passa de cinco.

**Validates: Requirements 5.4, 19.2**

### Property 14: Distância mínima de spawn

*For any* onda e posição da nave, toda entidade gerada deve estar a uma distância maior ou igual a `minSpawnDistance` da nave, considerando o wrap da arena.

**Validates: Requirements 5.5**

### Property 15: Estoque da loja da partida

*For any* conjunto de melhorias liberadas e build, `rollStock` deve retornar no máximo seis itens, todos distintos, todos liberados e todos com preço igual ao da sua Raridade. Itens com `requires` só aparecem se a modificação exigida está na build. Nenhuma Modificação já instalada aparece.

**Validates: Requirements 21.1, 21.5, 21.6**

### Property 16: Estatísticas calculadas e teto

*For any* modelo e build, `computeStats` deve ser igual a `baseStats` mais a soma de `level * step` de cada entrada, limitada a `model.limits`. Aplicar a mesma melhoria `k` vezes deve somar `k` vezes o seu `step` até o limite, e nenhum atributo deve passar do limite.

**Validates: Requirements 6.4, 6.11, 6.12, 24.5**

### Property 17: Reset da build entre partidas

*For any* build da partida anterior, uma nova partida do mesmo modelo deve iniciar com build vazia, moeda zero e estatísticas iguais às de uma partida criada do zero.

**Validates: Requirements 6.6**

### Property 18: Formatação de melhorias, loja, resumo e HUD

*For any* melhoria de partida, item da loja permanente, resumo de partida ou estado de combate, o texto ou modelo formatado deve conter todos os campos exigidos: nome, categoria, raridade e descrição da melhoria (6.7), nome, descrição, categoria, raridade, custo e se está liberada (11.1), nós concluídos, pontuação e moeda do resumo (10.4), e pontuação, vida, onda atual e total, moeda e melhorias ativas do HUD (5.6, 13.1).

**Validates: Requirements 5.6, 6.7, 10.4, 11.1, 13.1**

### Property 19: Disparo de inimigo

*For any* inimigo atirador e posição da nave, o inimigo deve disparar na direção da nave se e somente se a nave está dentro do alcance e a recarga terminou, e nunca antes de a recarga terminar.

**Validates: Requirements 7.2**

### Property 20: Composição do nó

*For any* nó de combate, os tipos de inimigo gerados devem pertencer aos permitidos pela sua dificuldade e o número de ondas deve estar entre um e cinco. Um nó de mini chefe ou de chefe deve gerar exatamente um Chefe do perfil correspondente. Nós de combate não geram Chefe.

**Validates: Requirements 5.4, 7.4, 8.1, 19.2**

### Property 21: Removida

Removida junto com o Requisito 9 (power-ups temporários).

### Property 22: Removida

Removida junto com o Requisito 9.

### Property 23: Removida

Removida junto com o Requisito 9.

### Property 24: Moeda por nó e por drop

*For any* dificuldade, `nodeCoins` deve ser não negativa e não decrescente na dificuldade. *For any* tipo e valor sorteado `r`, `maybeCoinDrop` deve devolver a quantidade configurada se e somente se `r < p` do tipo, e zero nos demais casos.

**Validates: Requirements 10.1, 10.2, 19.3**

### Property 25: Saldo e recorde ao fim da partida

*For any* Dados_de_Progresso e partida terminada, o novo saldo deve ser igual ao saldo anterior mais a moeda que sobrou, o novo recorde deve ser o máximo entre o anterior e a pontuação, e `newRecord` deve ser verdadeiro se e somente se a pontuação supera o recorde anterior.

**Validates: Requirements 10.3, 10.5**

### Property 26: Compra bem-sucedida na loja permanente

*For any* Dados_de_Progresso, item ainda não liberado (melhoria ou modelo) e saldo maior ou igual ao preço, `purchase` deve retornar sucesso com saldo reduzido exatamente pelo preço e o item presente na lista de liberados.

**Validates: Requirements 11.2, 11.8**

### Property 27: Compra recusada na loja permanente

*For any* Dados_de_Progresso e item cujo preço supera o saldo ou que já está liberado, `purchase` deve retornar erro com o motivo correspondente e os Dados_de_Progresso devem permanecer idênticos.

**Validates: Requirements 11.3, 11.4**

### Property 28: Round trip do progresso e validade do JSON

*For any* Dados_de_Progresso válidos, `parseProgress(printProgress(x))` deve produzir dados equivalentes a `x`, e `printProgress(x)` deve ser sempre aceito por `JSON.parse`.

**Validates: Requirements 12.4, 12.5, 12.6, 12.7**

### Property 29: Erro descritivo na análise

*For any* JSON de progresso com um campo ausente ou com valor fora do intervalo permitido, `parseProgress` deve retornar erro cujo campo `field` identifica o campo inválido.

**Validates: Requirements 12.8**

### Property 30: Recuperação de dado corrompido

*For any* texto armazenado que não seja um progresso válido, `load` deve retornar Dados_de_Progresso iniciais, deve gravar a cópia de segurança com o conteúdo original idêntico e deve preencher o aviso ao Jogador.

**Validates: Requirements 12.3**

### Property 31: Pausa preserva o estado

*For any* estado de partida e qualquer quantidade de quadros processados em pausa, o estado da simulação (posições e temporizadores de todas as entidades) deve permanecer idêntico.

**Validates: Requirements 14.3**

### Property 32: Independência da taxa de quadros

*For any* sequência de entradas e duração total `T`, processar o tempo em quadros de durações variadas (incluindo quadros longos) deve levar ao mesmo estado final, dentro da tolerância de um passo fixo, que processar em quadros de duração uniforme.

**Validates: Requirements 16.3**

### Property 33: Impulso

*For any* nave parada ou em movimento, ângulo e `dt`, um comando de impulso com recarga zerada deve deslocar a nave, ao longo do surto e sem contar o wrap, por uma distância igual a `dashDistance` na direção apontada no início. Com `dashCooldown > 0` ou surto em andamento, o comando deve ser ignorado. Ao fim do surto, o módulo da velocidade deve ser menor ou igual a `maxSpeed`.

**Validates: Requirements 17.1, 17.2, 17.3**

### Property 34: Mapa

*For any* semente, o mapa deve ter um nó inicial e um único Nó_de_Chefe na última camada, existir caminho do início ao chefe, e toda rota do início ao chefe deve passar por pelo menos um Nó_de_Loja e um Nó_de_Mini_Chefe. Todo nó de combate deve ter de um a cinco ondas. Duas gerações com a mesma semente devem produzir mapas idênticos.

**Validates: Requirements 18.1, 18.3, 18.4, 18.5, 19.1, 5.4**

### Property 35: Escolha de rota

*For any* mapa e nó atual, `nextNodes` deve retornar somente nós ligados ao atual, e `enterNode` com um nó não ligado deve ser recusado sem alterar o estado.

**Validates: Requirements 18.2**

### Property 36: Recompensa de combate

*For any* build, grupo e categoria sorteados e dificuldade: no grupo `attribute`, se a build tem Melhoria_de_Atributo da categoria e ela não está completa, a recompensa deve ser a evolução dela (nível + 1, demais entradas iguais). Se está completa, deve ser moeda. Se a build não tem nenhuma, deve ser uma liberada dessa categoria, com os requisitos satisfeitos. No grupo `modification`, a recompensa deve ser uma Modificação liberada da categoria que a build ainda não tem, ou moeda se não houver. A recompensa nunca deve alterar nem remover outra melhoria instalada. A categoria sorteada para o grupo `attribute` pertence a `activeCategories`, e uma Melhoria_de_Atributo com `requires` só é concedida se a modificação exigida está instalada, e então só o valor dela sobe, sem trocá-la. *For any* grande número de sorteios, a frequência do grupo `attribute` deve tender a `attributeWeight`.

**Validates: Requirements 6.5, 6.17, 23.1 a 23.6**

### Property 37: Compra e renovação na loja da partida

*For any* run, estoque e item do estoque: se a moeda é maior ou igual ao preço, a compra deve deduzir exatamente o preço e aplicar a melhoria. Caso contrário, o estado deve permanecer idêntico. A renovação deve custar `rerollCost`, deduzir esse valor e gerar um estoque com no máximo seis itens. Sair da loja não deve alterar a moeda.

**Validates: Requirements 21.2, 21.3, 21.4, 21.5, 21.6**

### Property 38: Eventos

*For any* evento do catálogo, o número de opções deve ser dois ou três. Aplicar uma opção não deve alterar a moeda quando o efeito não for de moeda. Somente os efeitos `remove` e `swapMod` devem alterar Modificações instaladas, e só a Modificação escolhida. Com catálogo vazio, `rollEvent` deve retornar nulo e o estado deve permanecer idêntico.

**Validates: Requirements 20.1, 20.2, 20.4, 20.5, 6.5**

### Property 39: Modelos de nave

*For any* modelo do catálogo diferente do padrão, existe pelo menos um atributo melhor e pelo menos um pior que no modelo padrão. O modelo padrão tem o menor preço (zero) e está sempre liberado. *For any* modelo e build, `computeStats` respeita `model.limits`.

**Validates: Requirements 24.1, 24.3, 24.5**

### Property 41: Escudo de impacto

*For any* nave com `shieldRechargeTime > 0` e impacto de perigo: se `shieldCooldown == 0`, os Pontos_de_Vida não mudam e `shieldCooldown` passa a `shieldRechargeTime`. Se `shieldCooldown > 0`, o dano é aplicado normalmente. Com `shieldReflect`, o projétil inimigo atingido é substituído por um projétil da nave com direção invertida. Com `shieldBlastDamage > 0`, todo alvo dentro do raio perde esse dano. A recarga nunca fica negativa.

**Validates: Requirements 22.6, 22.7, 22.8, 22.9, 22.10**

### Property 40: Drones

*For any* nave com `droneCount = n`, a simulação deve manter exatamente `n` drones. Cada drone só dispara se a recarga terminou e há alvo no alcance.

**Validates: Requirements 22.5**

### Property 42: Superaquecimento

*For any* nave e sequência de comandos de disparo, nenhum projétil é criado enquanto `overheatTimer > 0`; o calor nunca é negativo; ao atingir `heatCapacity` o timer passa a `overheatTime`; ao fim do bloqueio o calor é zero; sem disparar, o calor não aumenta.

**Validates: Requirements 2.6, 2.7**

### Property 43: Explosão da esfera

*For any* esfera que acerta um alvo, todo asteroide, inimigo e chefe a até `blastRadius` do ponto de impacto perde `blastDamage`, a nave não é afetada e o projétil é removido. (Contrato: "a até `blastRadius`" significa que o círculo do alvo toca o círculo de raio `blastRadius` centrado no ponto de impacto, a mesma regra do escudo. O alvo atingido perde `blastDamage`, e não `damage`.)

**Validates: Requirements 22.3**

## Error Handling

| Situação | Tratamento |
|---|---|
| Dados de progresso ausentes | Cria dados iniciais e grava a chave (12.2). |
| Dados de progresso corrompidos ou inválidos | Grava o original em `asteroid.progress.bak-<timestamp>`, usa dados iniciais e mostra aviso no menu principal (12.3). |
| JSON com campo ausente ou fora do intervalo | `parseProgress` retorna `ParseError` com o nome do campo (12.8). |
| Falha ao gravar o progresso (cota cheia, `localStorage` indisponível) | `save` lança erro. A interface mostra um aviso e mantém os dados em memória para nova tentativa. O jogo continua. |
| Gravação interrompida | Não se aplica: `localStorage.setItem` é atômico por chave. |
| Compra sem saldo ou de item já liberado (loja permanente), ou sem moeda (loja da partida) | A compra retorna erro tipado, o estado não muda e a loja exibe a mensagem (11.3, 11.4, 21.3). |
| Identificador de melhoria ou modelo desconhecido nos dados salvos | `parseProgress` retorna erro no campo `unlockedUpgrades` ou `unlockedModels`. Tratado como dado inválido. |
| Catálogo de eventos vazio | ollEvent retorna nulo e o nó de evento é só uma passagem (20.4). |
| Dados salvos na versão 1 | parseProgress retorna erro no campo ersion. Tratado como dado inválido, com cópia de segurança. |
| Falha ao carregar áudio | O jogo continua sem som e registra o erro. Áudio não é requisito para jogar. |
| Quadro muito longo (aba em segundo plano, janela arrastada) | O acumulador é limitado a um máximo por quadro. Isso evita centenas de passos seguidos e mantém a simulação dependente do tempo real decorrido sem travar (16.3). |
| Nenhuma melhoria elegível para a recompensa de combate | A recompensa vira moeda (23.3). |
| Entrada de tecla simultânea de conflito (esquerda e direita) | Os efeitos se anulam e a rotação é zero. |

## Testing Strategy

### Abordagem dupla

- **Testes de propriedades** verificam as propriedades universais do núcleo puro (física, colisões, geração de ondas, melhorias, loja, serialização).
- **Testes unitários** cobrem exemplos específicos, casos de borda e integrações.

A propriedade de testes baseados em propriedades é adequada aqui porque o núcleo é composto de funções puras com grande espaço de entrada. Camadas de interface, áudio e desempenho não usam esse tipo de teste.

### Testes de propriedades

- Biblioteca: **fast-check**, executada com **Vitest**. Não implementar geração de dados aleatórios do zero.
- Configuração: mínimo de **100 iterações** por propriedade (`numRuns: 100` ou mais).
- Cada propriedade do documento é implementada por **um único** teste de propriedade.
- Cada teste inclui um comentário de rastreabilidade no formato: `Feature: asteroidV0.1, Property N: <texto da propriedade>`.
- Geradores (arbitraries) próprios para `Ship`, `Asteroid`, `RunState`, `ProgressData` válidos e inválidos, e textos arbitrários (incluindo JSON bem formado com campos errados e texto não JSON).
- O gerador pseudoaleatório do jogo é injetado com semente, para reproduzir falhas.
- O teste de round trip (Property 28) usa `ProgressData` com saldos nos limites (zero, grande) e listas de liberados vazias e completas e `highScore` grande.

### Testes unitários (exemplos e bordas)

- Estados de tela: escolha de modelo, mapa, entrada em nó, fim de nó abre recompensa e volta ao mapa, pausa, continuar e sair para o menu (14.2, 14.4, 14.5), menu principal com três opções (14.1).
- Chefe: ao morrer, o nó é concluído e a moeda adicional é concedida (8.4). O chefe final termina a partida com vitória. Dois padrões de ataque existem (8.2).
- Catálogos: três tamanhos de asteroide (3.1), pelo menos dois tipos de inimigo (7.1), pelo menos oito melhorias de partida, com uma em cada categoria e subcategorias de Ajuda (6.3, 22.2), três modelos de nave (24.1) e três níveis de dificuldade (19.1).
- Salvamento com armazenamento em memória: carregar no início (12.1), dados ausentes (12.2), gravar após compra na loja permanente com mock (11.5).
- Áudio com mock: eventos de disparo, explosão e dano acionam o efeito sonoro correto (15.1 a 15.3).
- HUD: o `ViewModel` gerado no mesmo quadro reflete mudanças de pontuação e vida (13.2, 13.3).

### Testes de integração e manuais

- Navegador: o jogo abre com `npm run dev`, grava e lê `asteroid.progress` no `localStorage` e mantém o progresso após recarregar a página.
- Verificação manual de interface: indicação visual de invulnerabilidade (4.5), exibição de onda e barra do chefe (5.6, 8.3), controles de volume (15.4), música em repetição (15.5).

### Desempenho

- Um teste de carga com 100 entidades mede o tempo médio de `Simulation.step` e do desenho e confere o orçamento de 16,6 ms por quadro (16.1). O hardware mínimo de referência é definido na fase de implementação.
- A latência de entrada (16.2) é verificada por teste de exemplo: a tecla lida no quadro N afeta a nave no estado do quadro N ou N+1.

## Ajustes de jogabilidade (sessão de design)
- Calor acumulativo: ireShip só aplica heatDecay com o gatilho solto; com o gatilho apertado, o calor se mantém entre disparos até superaquecer.
- Eventos: EventOption ganha cost? (moeda) e os efeitos 
one e 	reasure. ollEvent(catalog, rng, run?, upgrades?) só sorteia eventos com alguma opção útil. ollTreasure devolve 3 melhorias. pplyEventOption só cobra o preço se algo mudou. O mapa nunca liga evento a evento (generateMap).
- Aviso entre ondas: waves.clearDelay é 3 s e o renderer mostra a contagem.
- Conquistas: ProgressData ganha stats, chievements e shopUnlocked (save antigo sem eles usa os padrões). GameConfig.achievements lista 10 conquistas (stat, tLeast, unlocks). pplyRunToProgress (core/achievements.js) soma as estatísticas da corrida e libera os itens na loja permanente; a sessão conta destruições pelos eventos explosion e ossDefeated. shopListing separa orSale e ought; purchase recusa item não liberado (locked). Tela de Conquistas no menu.
- Nomes na interface: combate comum é Fase N (N = fases concluídas + 1); mini chefe e chefe têm nome próprio e não contam como fase. Texto de introdução: ALERTA DE INVASÃO (caça Aegis-09).
- Cartões: MenuOption.card e MenuView.cards (pp/menus.js, upgradeCard, modelCard) trazem nome, raridade, categoria, tipo, descrição e preço. O renderer desenha em grade de 3 por linha com rolagem; recompensa, loja da partida, tesouro, loja permanente e info da nave usam cartões.
- Imagens: src/assets/conf/assets.json mapeia chave -> arquivo de src/assets/img/ (guia em LEIA-ME.md da pasta). dapters/assets.js carrega via import.meta.glob do Vite e devolve 
ull quando falta, e o renderer desenha o vetor. Sprites apontam para a direita. MenuView.image ('menu', 'cutscene') mostra imagem acima do título.
- Arena de sobrevivência no mapa: Fase N · sobrevivência 45 s; o HUD mostra Sobreviva: N s.

## Properties 44 a 73 (sessão de design e mecânicas novas)

Numeradas pelo `asteroid-tester`; cada uma está em `tests/core/` com o comentário `// Feature: asteroidV0.1, Property N`.

### Escudo, Impulso, conquistas, eventos, mapa e calor (`mods`, `achievements`, `events.cost`, `map.events`, `heat`)
- **44:** `shieldBlast`, `shieldReflect` e `shieldPhase` nunca coexistem na build, em nenhum passo de qualquer sequência de `addOrEvolve`.
- **45:** com `shieldPhase` e escudo pronto, o impacto não tira vida, `invulnerableFor` fica igual a `shieldPhaseTime` e a recarga vale `shieldRechargeTime + shield.phaseRechargeBonus`.
- **46:** `dashDamage` e `dashGhost` nunca coexistem.
- **47:** com `dashGhost` e surto ativo, nenhum perigo tira vida nem gasta o escudo.
- **48:** com `dashDamage`, cada alvo toma dano uma vez só por surto (`dashHitIds`).
- **49:** `applyRunToProgress` é monotônica: estatísticas nunca diminuem; conquistas e `shopUnlocked` só crescem, sem duplicatas; saldo, recorde e listas liberadas não mudam.
- **50:** uma corrida vazia aplicada duas vezes não muda conquistas nem `shopUnlocked`; só `runsPlayed` sobe.
- **51:** `purchase` nunca aceita item fora de `shopUnlocked`, e uma compra aceita muda só aquele item.
- **52:** `applyEventOption` com preço nunca deixa `coins` negativo; sem moeda o estado não muda; o preço só é cobrado se a opção mudaria o estado.
- **53:** `rollEvent` com `run` devolve um evento com opção útil sempre que o catálogo tem algum.
- **54:** nenhuma ligação evento para evento em mapas com camadas e chances arbitrárias.
- **55:** com o gatilho apertado, o calor nunca diminui, exceto quando o superaquecimento acaba e volta a zero (2.7).

### Arena de sobrevivência (`survival.properties`)
- **56:** asteroides mais inimigos nunca passam de `survival.maxEntities` mais os iniciais.
- **57:** `survivalTime` só cresce e não passa de `duration`; `survivalTimeLeft` nunca é negativa e nunca aumenta.
- **58:** tudo que nasce fica a `waves.minSpawnDistance` ou mais da nave parada.
- **59:** `survivalInterval` não cresce com o tempo e fica entre `minInterval` e `baseInterval`.
- **60:** no fim do tempo a fase vira `nodeCleared`, sai `survivalEnd`, o campo é limpo (asteroides, inimigos e projéteis inimigos), a vida da nave não muda e o estado congela.
- **61:** mesma semente e mesmas entradas dão estado e eventos idênticos.
- **62:** em mapas de camadas arbitrárias a sobrevivência só aparece da camada 2 em diante, com `waves === 1` e `duration` correta.
- **63:** em nós de ondas, o `step` nunca altera `survivalTime`.

### Chefes e mini chefes (`bosses.properties`)
- **64:** `bossStage` é monotônica (vida menor, etapa igual ou maior), de 1 a 3 nos chefes e sempre 1 nos mini chefes.
- **65:** `stepBoss` é determinístico e não altera a entrada.
- **66:** chefe escondido (`hidden`) não recebe dano nem fere a nave. `resolveCollisions` também ignora um contato `shipBoss` montado à mão com chefe escondido.
- **67:** todo tiro de `stepBoss` tem `owner: 'enemy'`, dano igual ao `projectileDamage` do perfil e valores finitos (inclui destroços da bomba).
- **68:** a Nave Mãe nunca passa de `summon.maxAlive` batedores vivos.
- **69:** na etapa 3 o Attacker fica sempre dentro da arena e mantém o módulo da velocidade ao quicar.
- **70:** o `pull` do Batedor Elite é nulo a `pull.radius` ou mais e, dentro dele, vale `accel * (1 - dist / radius) * dt` (não cresce com a distância).
- **71:** o tiro teleguiado mantém o módulo da velocidade e gira no máximo `turnRate * dt` por passo.
- **72:** nó `boss` tem `profile` de tier 'boss', nó `miniBoss` de tier 'miniBoss', os demais nós não têm `profile`, e a mesma semente repete o perfil.
- **73:** `bossDefeated` traz `profile` e `tier` coerentes, a pontuação soma `score[tier]` e a sessão conta em `bosses` ou `miniBosses` pelo tier.
