# Documento de Design

## Overview

Este documento descreve o design técnico da versão 0.1 do jogo estilo Asteroids com elementos de roguelite. O jogo é desktop (Windows), 2D, para um jogador, com teclado como entrada principal.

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
        IN[InputAdapter: teclado e mouse]
        RN[Renderer: Canvas 2D]
        AU[AudioPlayer: Web Audio]
        FS[StorageAdapter: leitura e escrita no localStorage]
    end
    subgraph Aplicacao
        LP[GameLoop: passo fixo e acumulador]
        SM[ScreenStateMachine: menu, partida, pausa, seletor, resumo, loja]
        SS[SaveSystem]
        SH[ShopService]
    end
    subgraph Nucleo
        SIM[Simulation.step]
        WG[WaveGenerator]
        UP[UpgradeService]
        PW[PowerUpSystem]
        CO[CollisionSystem]
        PH[Physics]
        SC[Scoring e Currency]
        SER[ProgressSerializer: Impressor e Analisador]
    end
    IN --> LP
    LP --> SM
    SM --> SIM
    SIM --> PH
    SIM --> CO
    SIM --> WG
    SIM --> PW
    SIM --> SC
    SM --> UP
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
    MenuPrincipal --> Partida: Jogar
    MenuPrincipal --> Loja: Loja Permanente
    MenuPrincipal --> [*]: Sair
    Loja --> MenuPrincipal: Voltar
    Partida --> Pausa: tecla de pausa
    Pausa --> Partida: Continuar
    Pausa --> MenuPrincipal: Sair para o menu
    Partida --> SeletorDeMelhorias: onda concluída
    SeletorDeMelhorias --> Partida: melhoria escolhida (inicia próxima onda)
    Partida --> Resumo: Pontos_de_Vida = 0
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
- **Dados permanentes separados do estado da partida.** `ProgressData` só muda em compras na loja e no fim da partida. O estado da partida é descartado ao terminar, o que implementa o reset de melhorias (6.6).

## Components and Interfaces

As interfaces abaixo usam sintaxe de tipos TypeScript apenas para descrever contratos. A implementação é JavaScript com os tipos escritos em JSDoc (`@typedef`, `@param`, `@returns`).

### Vec2 e Physics

```ts
interface Vec2 { x: number; y: number }

// Reposiciona p na borda oposta se ultrapassar a arena. Velocidade não é alterada.
function wrap(p: Vec2, arena: { width: number; height: number }): Vec2

// Atualiza a nave por dt. Aplica rotação, propulsão, atrito e limite de velocidade.
function stepShip(ship: Ship, input: ShipInput, cfg: ShipConfig, dt: number): Ship  // ShipConfig = { arena }; as estatísticas vêm de ship.stats
```

Regras de `stepShip`:
- Rotação: `angle += turn * angularSpeed * dt`, com `turn` em {-1, 0, 1} (1.1).
- Propulsão: `v += (cos(angle), sin(angle)) * accel * dt` quando `thrust` é verdadeiro (1.2).
- Atrito: `v *= max(0, 1 - friction * dt)` quando `thrust` é falso (1.3).
- Limite: se `|v| > maxSpeed`, `v = v / |v| * maxSpeed` (1.4).
- Posição: `p = wrap(p + v * dt)` (1.5).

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
  | { type: 'waveCleared'; wave: number; bossDefeated: boolean }
  | { type: 'runEnded' }
```

`step` executa, em ordem: física das entidades, disparo da nave, comportamento de inimigos e chefe, colisões, divisão de asteroides, drops de power-up, expiração de power-ups e efeitos, verificação de fim de onda e de fim de partida.

### CollisionSystem

```ts
function detectCollisions(state: GameState): Collision[]   // círculo contra círculo, considerando o wrap
function resolveCollisions(state: GameState, hits: Collision[], rng: Rng): { state: GameState; events: GameEvent[] }
```

Resoluções:
- Projétil da nave contra asteroide ou inimigo: aplica dano e remove o projétil (2.3).
- Nave contra asteroide, inimigo ou projétil inimigo: subtrai dano dos Pontos_de_Vida e ativa invulnerabilidade de 1,5 s, exceto se já estiver invulnerável ou com escudo (4.2, 4.3).
- Nave contra power-up: aplica o efeito e remove o item (9.2).

### AsteroidSystem

```ts
function splitAsteroid(a: Asteroid, rng: Rng): Asteroid[]
// large -> 2 medium; medium -> 2 small; small -> []. Direções distintas.
```

### WaveGenerator

```ts
interface WaveGenerator {
  generate(wave: number, shipPos: Vec2, cfg: WaveConfig, rng: Rng): WaveSpec
  difficulty(wave: number, cfg: WaveConfig): number   // medida monotônica usada nos testes
}
```

- A quantidade de asteroides e inimigos e a velocidade crescem com `wave` (5.4).
- Cada tipo de inimigo tem `minWave` e só entra em ondas maiores ou iguais (7.4).
- Se `wave % 5 === 0`, a onda inclui um chefe (8.1).
- Toda entidade é gerada a distância mínima `minSpawnDistance` da nave, medida considerando o wrap (5.5).

### Inimigos e Chefe

```ts
function stepEnemy(e: Enemy, ship: Ship, cfg: EnemyConfig, dt: number): { enemy: Enemy; shots: Projectile[] }
function stepBoss(b: Boss, ship: Ship, cfg: BossConfig, dt: number): { boss: Boss; shots: Projectile[] }
```

Tipos iniciais de Inimigo:
- **Caçador**: persegue a Nave e não atira. Dano por contato.
- **Atirador**: mantém distância e atira na direção da Nave quando ela está dentro do alcance, respeitando a recarga (7.2).

O Chefe alterna dois padrões: rajada em leque e anel de projéteis (8.2). A barra de vida do chefe é exibida pelo HUD enquanto ele está ativo (8.3). Ao morrer, a onda termina, a Moeda_Permanente adicional é concedida e o Seletor_de_Melhorias abre (8.4).

### UpgradeService (Melhorias de partida)

```ts
interface RunUpgrade {
  id: string; name: string; description: string
  stackable: boolean
  apply(stats: ShipStats): ShipStats
}
function rollOptions(pool: RunUpgrade[], count: 3, rng: Rng): RunUpgrade[]  // min(3, pool.length) opções distintas
function applyUpgrade(run: RunState, upgrade: RunUpgrade): RunState
```

Catálogo inicial (oito itens, cobrindo os eixos exigidos em 6.3): dano do projétil, cadência de disparo, Pontos_de_Vida máximos, velocidade da nave, projéteis por disparo, atravessamento de projéteis, velocidade do projétil e alcance do projétil.

Melhorias acumuláveis somam o efeito a cada seleção (6.4). Melhorias não acumuláveis saem do conjunto sorteável depois de escolhidas, por isso o conjunto pode ter menos de três opções (6.5).

### PowerUpSystem

```ts
type PowerUpKind = 'shield' | 'rapidFire' | 'heal'
function maybeDrop(at: Vec2, cfg: DropConfig, rng: Rng): PowerUp | null
function applyPowerUp(ship: Ship, p: PowerUp, cfg: PowerUpConfig): Ship
function tickPowerUps(state: GameState, dt: number): GameState   // expira itens na arena (10 s) e efeitos ativos
```

- `shield` e `rapidFire` são efeitos temporizados. `heal` é instantâneo e limitado aos Pontos_de_Vida máximos.
- O tempo restante dos efeitos ativos vai para o HUD (9.3).

### Scoring e Currency

```ts
function pointsFor(kind: ScorableKind, cfg: ScoreConfig): number
function runCurrency(wave: number, score: number, bonuses: ProgressBonuses, cfg: CurrencyConfig): number
function finishRun(progress: ProgressData, wave: number, score: number, cfg: CurrencyConfig): { progress: ProgressData; earned: number; newRecord: boolean }
```

`runCurrency` é não negativa e não decrescente em `wave` e em `score`. O bônus de ganho de moeda vem da Melhoria_Permanente correspondente (11.6).

### ShopService (Loja permanente)

```ts
type PurchaseResult =
  | { ok: true; progress: ProgressData }
  | { ok: false; reason: 'insufficientFunds' | 'maxLevel' | 'unknownUpgrade' }

function purchase(progress: ProgressData, upgradeId: string, catalog: PermanentUpgrade[]): PurchaseResult
function cost(upgrade: PermanentUpgrade, level: number): number
```

Catálogo inicial (4 itens): Pontos_de_Vida iniciais, dano base, velocidade da nave e ganho de Moeda_Permanente. Cada um tem nível máximo e custo crescente por nível. Em compra recusada, o estado não muda e a mensagem de erro é exibida (11.3, 11.4). Após compra bem-sucedida, o `SaveSystem` grava o progresso (11.5).

### Serialização (Impressor e Analisador)

```ts
function printProgress(data: ProgressData): string                 // Impressor / Serializador: JSON válido
function parseProgress(text: string): Result<ProgressData, ParseError>   // Analisador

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

### Renderer, HUD e Áudio

```ts
interface HudViewModel { score: number; hp: number; maxHp: number; wave: number; activeUpgrades: string[]; activeEffects: { kind: PowerUpKind; remaining: number }[]; boss?: { hp: number; maxHp: number } }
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
  effects: ActiveEffect[]
  stats: ShipStats
}

interface ShipStats {
  maxSpeed: number; accel: number; angularSpeed: number; friction: number
  projectileDamage: number; fireInterval: number; projectileCount: number
  piercing: number; projectileSpeed: number; projectileRange: number
}

interface Projectile { pos: Vec2; vel: Vec2; damage: number; traveled: number; range: number; piercingLeft: number; owner: 'ship' | 'enemy' }

type AsteroidSize = 'large' | 'medium' | 'small'
interface Asteroid { pos: Vec2; vel: Vec2; size: AsteroidSize; hp: number; radius: number }

interface Enemy { id: number; kind: 'hunter' | 'shooter'; pos: Vec2; vel: Vec2; hp: number; fireCooldown: number }
interface Boss { pos: Vec2; vel: Vec2; hp: number; maxHp: number; pattern: 0 | 1; patternTimer: number }

interface PowerUp { kind: PowerUpKind; pos: Vec2; age: number }       // some em 10 s
interface ActiveEffect { kind: PowerUpKind; remaining: number }

interface RunState {
  wave: number; score: number
  chosenUpgrades: { id: string; count: number }[]
  ship: Ship
  asteroids: Asteroid[]; enemies: Enemy[]; boss: Boss | null
  projectiles: Projectile[]; powerUps: PowerUp[]
  phase: 'playing' | 'waveCleared' | 'ended'
}

interface ProgressData {
  version: 1
  currency: number                                   // inteiro >= 0
  upgradeLevels: Record<string, number>              // id -> nível (0..máximo)
  highScore: number                                  // inteiro >= 0
}

interface RunSummary { wave: number; score: number; earned: number; newRecord: boolean }
```

Exemplo do JSON de salvamento (valor da chave `asteroid.progress`):

```json
{
  "version": 1,
  "currency": 120,
  "upgradeLevels": { "startHp": 2, "baseDamage": 1, "shipSpeed": 0, "currencyGain": 1 },
  "highScore": 5400
}
```

Invariantes do modelo:
- `0 <= ship.hp <= ship.maxHp`.
- `|ship.vel| <= ship.stats.maxSpeed`.
- Posições de todas as entidades ficam dentro da arena após cada passo.
- `currency`, `highScore` e níveis são inteiros não negativos, e cada nível não excede o máximo do catálogo.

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

*For any* asteroide destruído, se o tamanho for grande ou médio, o resultado deve ser exatamente dois fragmentos do tamanho imediatamente menor com direções distintas. Se for pequeno, o resultado deve ser vazio.

**Validates: Requirements 3.2, 3.3**

### Property 9: Pontuação por destruição

*For any* pontuação inicial e alvo destruído (asteroide de qualquer tamanho ou inimigo de qualquer tipo), a pontuação final deve ser igual à inicial mais o valor configurado para aquele tamanho ou tipo.

**Validates: Requirements 3.4, 7.3**

### Property 10: Pontos de vida iniciais

*For any* configuração base e níveis de Melhorias_Permanentes, os Pontos_de_Vida da nave ao iniciar a partida devem ser iguais à base mais o bônus dos níveis comprados.

**Validates: Requirements 4.1**

### Property 11: Dano e invulnerabilidade

*For any* nave e colisão com perigo, se a nave não estiver invulnerável nem protegida por escudo, os Pontos_de_Vida devem diminuir pelo dano e `invulnerableFor` deve passar a 1,5 s. Se estiver invulnerável, os Pontos_de_Vida não devem mudar.

**Validates: Requirements 4.2, 4.3**

### Property 12: Fim de partida por vida zero

*For any* estado de partida, se os Pontos_de_Vida da nave chegam a zero, a fase da partida deve passar a `ended`.

**Validates: Requirements 4.4**

### Property 13: Dificuldade crescente

*For any* par de ondas `a < b`, `difficulty(b)` deve ser maior ou igual a `difficulty(a)`, e deve ser estritamente maior para uma sequência suficientemente longa de ondas.

**Validates: Requirements 5.4**

### Property 14: Distância mínima de spawn

*For any* onda e posição da nave, toda entidade gerada deve estar a uma distância maior ou igual a `minSpawnDistance` da nave, considerando o wrap da arena.

**Validates: Requirements 5.5**

### Property 15: Opções do seletor de melhorias

*For any* conjunto de melhorias disponíveis, `rollOptions` deve retornar `min(3, n)` opções, todas distintas e todas pertencentes ao conjunto.

**Validates: Requirements 6.1, 6.5**

### Property 16: Aplicação e acúmulo de melhorias

*For any* estatística da nave e melhoria acumulável aplicada `k` vezes, o efeito resultante deve ser igual à soma de `k` efeitos individuais.

**Validates: Requirements 6.2, 6.4**

### Property 17: Reset de melhorias entre partidas

*For any* estado de progresso e conjunto de melhorias escolhidas na partida anterior, uma nova partida deve iniciar sem nenhuma Melhoria_de_Partida e com estatísticas iguais às de uma partida criada do zero.

**Validates: Requirements 6.6**

### Property 18: Formatação de opções, loja, resumo e HUD

*For any* melhoria de partida, melhoria permanente com nível, resumo de partida ou estado de partida, o texto ou modelo formatado deve conter todos os campos exigidos: nome e descrição da melhoria (6.7), nome, descrição, custo e nível da melhoria permanente (11.1), onda, pontuação e moeda do resumo (10.3), e pontuação, vida, onda e melhorias ativas do HUD (13.1).

**Validates: Requirements 6.7, 10.3, 11.1, 13.1**

### Property 19: Disparo de inimigo

*For any* inimigo atirador e posição da nave, o inimigo deve disparar na direção da nave se e somente se a nave está dentro do alcance e a recarga terminou, e nunca antes de a recarga terminar.

**Validates: Requirements 7.2**

### Property 20: Composição da onda por tipo e por chefe

*For any* número de onda, nenhum tipo de inimigo deve aparecer antes da sua onda mínima, e a onda deve conter um chefe se e somente se o número da onda é múltiplo de cinco.

**Validates: Requirements 7.4, 8.1**

### Property 21: Drop de power-up

*For any* posição de destruição, probabilidade configurada `p` e valor sorteado `r`, um power-up deve ser gerado se e somente se `r < p`.

**Validates: Requirements 9.1**

### Property 22: Coleta de power-up

*For any* nave e power-up coletado, o efeito do tipo correspondente deve ser aplicado à nave e o item deve ser removido da arena. Para cura, os Pontos_de_Vida resultantes não devem exceder o máximo.

**Validates: Requirements 9.2**

### Property 23: Duração e expiração de power-ups

*For any* efeito ativo, ao passar o tempo igual à sua duração o efeito deve ser removido e as estatísticas da nave devem voltar às de antes do efeito. *For any* power-up na arena, ao completar 10 s sem coleta o item deve ser removido.

**Validates: Requirements 9.4, 9.5**

### Property 24: Cálculo de Moeda_Permanente

*For any* onda e pontuação não negativas, `runCurrency` deve ser não negativa e não decrescente em cada argumento, mantendo o outro fixo.

**Validates: Requirements 10.1**

### Property 25: Saldo e recorde ao fim da partida

*For any* Dados_de_Progresso e resultado de partida, o novo saldo deve ser igual ao saldo anterior mais a moeda ganha, o novo recorde deve ser o máximo entre o anterior e a pontuação, e `newRecord` deve ser verdadeiro se e somente se a pontuação supera o recorde anterior.

**Validates: Requirements 10.2, 10.4**

### Property 26: Compra bem-sucedida

*For any* Dados_de_Progresso, melhoria abaixo do nível máximo e saldo maior ou igual ao custo, `purchase` deve retornar sucesso com saldo reduzido exatamente pelo custo e nível aumentado em um.

**Validates: Requirements 11.2**

### Property 27: Compra recusada

*For any* Dados_de_Progresso e melhoria cujo custo supera o saldo ou que já está no nível máximo, `purchase` deve retornar erro com o motivo correspondente e os Dados_de_Progresso devem permanecer idênticos.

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

## Error Handling

| Situação | Tratamento |
|---|---|
| Dados de progresso ausentes | Cria dados iniciais e grava a chave (12.2). |
| Dados de progresso corrompidos ou inválidos | Grava o original em `asteroid.progress.bak-<timestamp>`, usa dados iniciais e mostra aviso no menu principal (12.3). |
| JSON com campo ausente ou fora do intervalo | `parseProgress` retorna `ParseError` com o nome do campo (12.8). |
| Falha ao gravar o progresso (cota cheia, `localStorage` indisponível) | `save` lança erro. A interface mostra um aviso e mantém os dados em memória para nova tentativa. O jogo continua. |
| Gravação interrompida | Não se aplica: `localStorage.setItem` é atômico por chave. |
| Compra sem saldo ou em nível máximo | `purchase` retorna erro tipado. A loja exibe mensagem e não altera o estado (11.3, 11.4). |
| Identificador de melhoria desconhecido nos dados salvos | `parseProgress` retorna erro no campo `upgradeLevels`. Tratado como dado inválido. |
| Falha ao carregar áudio | O jogo continua sem som e registra o erro. Áudio não é requisito para jogar. |
| Quadro muito longo (aba em segundo plano, janela arrastada) | O acumulador é limitado a um máximo por quadro. Isso evita centenas de passos seguidos e mantém a simulação dependente do tempo real decorrido sem travar (16.3). |
| Menos de três melhorias disponíveis | O seletor mostra as restantes. Se não houver nenhuma, a próxima onda inicia direto (6.5). |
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
- O teste de round trip (Property 28) usa `ProgressData` com saldos e níveis nos limites (zero, máximo) e `highScore` grande.

### Testes unitários (exemplos e bordas)

- Estados de tela: início da onda 1 (5.1), fim de onda abre seletor (5.2), escolha inicia próxima onda (5.3), pausa, continuar e sair para o menu (14.2, 14.4, 14.5), menu principal com três opções (14.1).
- Chefe: ao morrer, a onda termina, a moeda adicional é concedida e o seletor abre (8.4). Dois padrões de ataque existem (8.2).
- Catálogos: três tamanhos de asteroide (3.1), pelo menos dois tipos de inimigo (7.1), pelo menos oito melhorias de partida (6.3), três tipos de power-up (9.6) e quatro melhorias permanentes (11.6).
- Salvamento com armazenamento em memória: carregar no início (12.1), dados ausentes (12.2), gravar após compra com mock (11.5).
- Áudio com mock: eventos de disparo, explosão e dano acionam o efeito sonoro correto (15.1 a 15.3).
- HUD: o `ViewModel` gerado no mesmo quadro reflete mudanças de pontuação e vida (13.2, 13.3).

### Testes de integração e manuais

- Navegador: o jogo abre com `npm run dev`, grava e lê `asteroid.progress` no `localStorage` e mantém o progresso após recarregar a página.
- Verificação manual de interface: indicação visual de invulnerabilidade (4.5), exibição de onda e barra do chefe (5.6, 8.3), tempo restante de power-ups (9.3), controles de volume (15.4), música em repetição (15.5).

### Desempenho

- Um teste de carga com 100 entidades mede o tempo médio de `Simulation.step` e do desenho e confere o orçamento de 16,6 ms por quadro (16.1). O hardware mínimo de referência é definido na fase de implementação.
- A latência de entrada (16.2) é verificada por teste de exemplo: a tecla lida no quadro N afeta a nave no estado do quadro N ou N+1.
