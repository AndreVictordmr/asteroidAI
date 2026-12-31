import { GameConfig } from './config.js'
import { stepShip, fireShip, stepProjectile } from './physics.js'
import { detectCollisions, resolveCollisions } from './collision.js'
import { stepEnemy, stepBoss, stepEnemyProjectile } from './enemies.js'
import { syncDrones, stepDrones, syncGuards, stepGuards, isGuard } from './drones.js'
import { generate, difficultySpec, spawnAsteroid, spawnEnemy } from './waves.js'
import { add, scale, wrap } from './vec2.js'
import { maybeCoinDrop } from './scoring.js'

/**
 * @typedef {import('./collision.js').GameState} GameState
 * @typedef {import('./collision.js').CollisionEvent} CollisionEvent
 * @typedef {import('./physics.js').ShipInput} ShipInput
 * @typedef {import('./physics.js').Projectile} Projectile
 */

/**
 * Um passo de combate (primeira versão do `Simulation.step` da tarefa 12.1).
 * Ordem: nave (giro, propulsão, Impulso), disparo, invulnerabilidade, projéteis,
 * asteroides, inimigos, chefe, colisões. Drop de moeda e fim de onda entram nas
 * tarefas seguintes. Função pura: o estado entra e um novo estado sai.
 * @param {GameState} state
 * @param {ShipInput} input
 * @param {number} dt
 * @param {import('./rng.js').Rng} rng
 * @param {import('./config.js').GameConfig} [cfg]
 * @returns {{ state: GameState, events: CollisionEvent[] }}
 */
export function stepCombat(state, input, dt, rng, cfg = GameConfig) {
  if (state.phase === 'ended') return { state, events: [] }

  const moved = stepShip(state.ship, input, cfg, dt)
  const fired = fireShip(moved, input, cfg, dt)
  const cooled = fired.ship
  // Recarga do escudo de impacto (22.8): so mexe no campo se ele esta em andamento.
  const shieldTick = (cooled.shieldCooldown ?? 0) > 0 ? { shieldCooldown: Math.max(0, cooled.shieldCooldown - dt) } : {}
  const ship = { ...cooled, ...shieldTick, invulnerableFor: Math.max(0, cooled.invulnerableFor - dt) }

  /** @type {Projectile[]} */
  const projectiles = []
  for (const p of state.projectiles) {
    // Tiros inimigos especiais (teleguiado do Atirador Elite, bomba do Attacker) tem passo proprio.
    if (p.owner === 'enemy' && ((p.turnRate ?? 0) > 0 || p.fuse !== undefined)) {
      projectiles.push(...stepEnemyProjectile(p, ship, cfg, dt))
      continue
    }
    const next = stepProjectile(p, cfg, dt)
    if (next) projectiles.push(next)
  }

  const asteroids = state.asteroids.map((a) => ({ ...a, pos: wrap(add(a.pos, scale(a.vel, dt)), cfg.arena) }))

  // Inimigos e chefe: movem-se e atiram na nave (a posicao da nave e a deste passo).
  /** @type {Projectile[]} */
  const enemyShots = []
  const enemies = state.enemies.map((e) => {
    const r = stepEnemy(e, ship, cfg, dt)
    enemyShots.push(...r.shots)
    return r.enemy
  })
  let boss = state.boss ?? null
  let nextId = state.nextId
  /** @type {typeof enemies} */
  const summoned = []
  let pulled = ship
  if (boss) {
    // Contexto do chefe: cacadores vivos (teto da Nave Mae) e tiros da nave (desvio do Atirador Elite).
    const hunters = enemies.filter((e) => e.kind === 'hunter').length
    const r = stepBoss(boss, ship, cfg, dt, { rng, hunters, projectiles })
    enemyShots.push(...r.shots)
    boss = r.boss
    for (const sp of r.spawns) {
      summoned.push({ id: nextId++, kind: sp.kind, pos: sp.pos, vel: { x: 0, y: 0 }, hp: cfg.enemies[sp.kind].hp, fireCooldown: 0, speedFactor: 1 })
    }
    // Atracao (Batedor Elite): soma a variacao de velocidade na nave, sem passar de maxSpeed (fora do surto).
    if (r.pull && (ship.dashTimer ?? 0) <= 0) {
      const v = add(ship.vel, r.pull)
      const sp = Math.hypot(v.x, v.y)
      const max = ship.stats.maxSpeed
      pulled = { ...ship, vel: sp > max ? scale(v, max / sp) : v }
    }
  }
  const allEnemies = summoned.length > 0 ? [...enemies, ...summoned] : enemies

  // Drones (22.5): a quantidade acompanha `stats.droneCount`; atiram nos alvos ja movidos.
  const allDrones = state.drones ?? []
  const targets = [...asteroids, ...allEnemies, ...(boss && !boss.hidden ? [boss] : [])]
  const droneSet = syncDrones(allDrones.filter((d) => !isGuard(d)), ship.stats.droneCount ?? 0, ship)
  const droneStep = stepDrones(droneSet, ship, targets, cfg, dt)
  const guards = stepGuards(syncGuards(allDrones.filter(isGuard), ship.stats.guardDroneCount ?? 0, ship), ship, targets, cfg, dt)

  const next = {
    ...state,
    ship: pulled,
    asteroids,
    enemies: allEnemies,
    nextId,
    boss,
    drones: [...droneStep.drones, ...guards],
    projectiles: projectiles.concat(fired.projectiles, droneStep.shots, enemyShots),
  }
  const resolved = resolveCollisions(next, detectCollisions(next, cfg), rng, cfg)
  // Moeda solta (10.1): cada asteroide ou inimigo que sumiu neste passo sorteia um drop.
  // O sorteio vem depois de todo o resto, para nao mudar o rng das quebras de asteroide.
  const aliveA = new Set(resolved.state.asteroids.map((a) => a.id))
  const aliveE = new Set(resolved.state.enemies.map((e) => e.id))
  let dropped = 0
  for (const a of next.asteroids) if (!aliveA.has(a.id)) dropped += maybeCoinDrop(a.size, cfg.currency, rng)
  for (const e of next.enemies) if (!aliveE.has(e.id)) dropped += maybeCoinDrop(e.kind, cfg.currency, rng)
  const finalState = dropped > 0 ? { ...resolved.state, coins: (resolved.state.coins ?? 0) + dropped } : resolved.state
  // Eventos de som: disparo da nave e inicio do Impulso.
  /** @type {Array<{ type: 'shot' } | { type: 'dash' }>} */
  const extra = []
  if (fired.projectiles.length > 0) extra.push({ type: 'shot' })
  if ((moved.dashTimer ?? 0) > (state.ship.dashTimer ?? 0)) extra.push({ type: 'dash' })
  return { state: finalState, events: [...extra, ...resolved.events] }
}

/**
 * Passo completo da simulacao (12.1): combate (`stepCombat`) mais fim de onda e fim de no.
 * Vale para um `RunState` em combate (tem `map`); um estado de combate solto so recebe o
 * combate. Fluxo da fase:
 *  - `playing` sem asteroides, inimigos e chefe: se havia mais ondas, vira `waveCleared`
 *    (evento `waveCleared`, `waveTimer = waves.clearDelay`); na ultima onda ou ao derrotar
 *    mini chefe/chefe, vira `nodeCleared` (a passagem para o mapa e a recompensa sao do
 *    `completeNode`).
 *  - `waveCleared`: a nave segue se movendo; ao fim do `waveTimer` nasce a proxima onda.
 *  - `nodeCleared` e `ended`: o estado nao muda.
 *  - Sobrevivencia (no com `arena: 'survival'`): sem fim de onda por tela limpa; ver stepSurvival.
 * @param {GameState & { map?: import('./map.js').GameMap, currentNodeId?: number, waveIndex?: number, wavesTotal?: number, waveTimer?: number, survivalTime?: number, survivalTimer?: number }} state
 * @param {ShipInput} input
 * @param {number} dt
 * @param {import('./rng.js').Rng} rng
 * @param {import('./config.js').GameConfig} [cfg]
 * @returns {{ state: typeof state, events: Array<CollisionEvent | { type: 'shot' } | { type: 'dash' } | { type: 'waveCleared', wave: number } | { type: 'survivalEnd' }> }}
 */
export function step(state, input, dt, rng, cfg = GameConfig) {
  if (state.phase === 'ended' || state.phase === 'nodeCleared') return { state, events: [] }
  const combat = stepCombat(state, input, dt, rng, cfg)
  /** @type {typeof state} */
  let next = { ...state, ...combat.state }
  const events = [...combat.events]
  if (!state.map || next.phase === 'ended') return { state: next, events }

  if (next.phase === 'waveCleared') {
    const timer = (state.waveTimer ?? 0) - dt
    if (timer > 0) return { state: { ...next, waveTimer: timer }, events }
    const node = state.map.nodes[state.currentNodeId ?? 0]
    const waveIndex = (state.waveIndex ?? 0) + 1
    const w = generate(node, waveIndex, next.ship.pos, cfg, rng, next.nextId)
    next = {
      ...next,
      waveIndex,
      waveTimer: 0,
      phase: 'playing',
      asteroids: w.asteroids,
      enemies: w.enemies,
      boss: w.boss,
      nextId: w.nextId,
      // Projeteis inimigos da onda anterior somem ao comecar a proxima.
      projectiles: next.projectiles.filter((p) => p.owner !== 'enemy'),
    }
    return { state: next, events }
  }

  const snode = state.map.nodes[state.currentNodeId ?? 0]
  if (snode.kind === 'combat' && snode.arena === 'survival') return stepSurvival(next, snode, dt, rng, cfg, events)

  const node = state.map.nodes[state.currentNodeId ?? 0]
  const bossNode = node.kind === 'miniBoss' || node.kind === 'boss'
  // Em no de chefe basta o chefe cair (os cacadores chamados pela Nave Mae nao seguram o fim do no).
  const empty = bossNode ? !next.boss : next.asteroids.length === 0 && next.enemies.length === 0 && !next.boss
  if (next.phase !== 'playing' || !empty) return { state: next, events }
  const last = bossNode || (state.waveIndex ?? 0) + 1 >= (state.wavesTotal ?? 1)
  if (last) return { state: { ...next, phase: 'nodeCleared' }, events }
  events.push({ type: 'waveCleared', wave: state.waveIndex ?? 0 })
  return { state: { ...next, phase: 'waveCleared', waveTimer: cfg.waves.clearDelay }, events }
}

/**
 * Intervalo (s) entre nascimentos na sobrevivencia: encolhe com o tempo decorrido, sem passar de `minInterval`.
 * @param {number} time Segundos decorridos.
 * @param {number} duration Duracao da fase (s).
 * @param {import('./config.js').GameConfig} [cfg]
 * @returns {number}
 */
export function survivalInterval(time, duration, cfg = GameConfig) {
  const s = cfg.survival
  return Math.max(s.minInterval, s.baseInterval / (1 + (s.ramp * time) / duration))
}

/**
 * Parte do `step` da arena de sobrevivencia. O tempo soma `dt`; ao chegar a `duration` a fase vira
 * `nodeCleared` na hora, o campo e limpo (asteroides, inimigos e projeteis inimigos) e sai `survivalEnd`.
 * Antes disso, quando `survivalTimer` esgota nasce um asteroide (chance `asteroidChance`) ou um inimigo
 * da dificuldade do no, na borda e longe da nave, salvo com `maxEntities` vivos. Com `survivalTimer` 0 ao
 * entrar no no, o primeiro nascimento ocorre no primeiro passo.
 * @param {any} next Estado depois do combate (fase `playing`).
 * @param {import('./map.js').MapNode} node
 * @param {number} dt
 * @param {import('./rng.js').Rng} rng
 * @param {import('./config.js').GameConfig} cfg
 * @param {any[]} events
 * @returns {{ state: any, events: any[] }}
 */
function stepSurvival(next, node, dt, rng, cfg, events) {
  if (next.phase !== 'playing') return { state: next, events }
  const spec = difficultySpec(node.difficulty ?? 1, cfg)
  const list = cfg.survival.durationByDifficulty
  const duration = node.duration ?? list[Math.min(node.difficulty ?? 1, list.length) - 1]
  const time = (next.survivalTime ?? 0) + dt
  if (time >= duration) {
    events.push({ type: 'survivalEnd' })
    return {
      state: {
        ...next,
        phase: 'nodeCleared',
        survivalTime: duration,
        asteroids: [],
        enemies: [],
        projectiles: next.projectiles.filter((p) => p.owner !== 'enemy'),
      },
      events,
    }
  }
  let timer = (next.survivalTimer ?? 0) - dt
  let { asteroids, enemies, nextId } = next
  if (timer <= 0) {
    if (asteroids.length + enemies.length < cfg.survival.maxEntities) {
      if (rng.next() < cfg.survival.asteroidChance) {
        asteroids = [...asteroids, spawnAsteroid(nextId++, next.ship.pos, spec, cfg, rng, true)]
      } else {
        const kinds = spec.enemyKinds
        const kind = kinds[Math.min(kinds.length - 1, Math.floor(rng.next() * kinds.length))]
        enemies = [...enemies, spawnEnemy(nextId++, kind, next.ship.pos, spec, cfg, rng, true)]
      }
    }
    timer = survivalInterval(time, duration, cfg)
  }
  return { state: { ...next, asteroids, enemies, nextId, survivalTime: time, survivalTimer: timer }, events }
}