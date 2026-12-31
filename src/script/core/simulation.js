import { GameConfig } from './config.js'
import { stepShip, fireShip, stepProjectile } from './physics.js'
import { detectCollisions, resolveCollisions } from './collision.js'
import { stepEnemy, stepBoss } from './enemies.js'
import { syncDrones, stepDrones, syncGuards, stepGuards, isGuard } from './drones.js'
import { generate } from './waves.js'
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
  if (boss) {
    const r = stepBoss(boss, ship, cfg, dt)
    enemyShots.push(...r.shots)
    boss = r.boss
  }

  // Drones (22.5): a quantidade acompanha `stats.droneCount`; atiram nos alvos ja movidos.
  const allDrones = state.drones ?? []
  const targets = [...asteroids, ...enemies, ...(boss ? [boss] : [])]
  const droneSet = syncDrones(allDrones.filter((d) => !isGuard(d)), ship.stats.droneCount ?? 0, ship)
  const droneStep = stepDrones(droneSet, ship, targets, cfg, dt)
  const guards = stepGuards(syncGuards(allDrones.filter(isGuard), ship.stats.guardDroneCount ?? 0, ship), ship, targets, cfg, dt)

  const next = {
    ...state,
    ship,
    asteroids,
    enemies,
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
 * @param {GameState & { map?: import('./map.js').GameMap, currentNodeId?: number, waveIndex?: number, wavesTotal?: number, waveTimer?: number }} state
 * @param {ShipInput} input
 * @param {number} dt
 * @param {import('./rng.js').Rng} rng
 * @param {import('./config.js').GameConfig} [cfg]
 * @returns {{ state: typeof state, events: Array<CollisionEvent | { type: 'shot' } | { type: 'dash' } | { type: 'waveCleared', wave: number }> }}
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

  const empty = next.asteroids.length === 0 && next.enemies.length === 0 && !next.boss
  if (next.phase !== 'playing' || !empty) return { state: next, events }
  const node = state.map.nodes[state.currentNodeId ?? 0]
  const bossNode = node.kind === 'miniBoss' || node.kind === 'boss'
  const last = bossNode || (state.waveIndex ?? 0) + 1 >= (state.wavesTotal ?? 1)
  if (last) return { state: { ...next, phase: 'nodeCleared' }, events }
  events.push({ type: 'waveCleared', wave: state.waveIndex ?? 0 })
  return { state: { ...next, phase: 'waveCleared', waveTimer: cfg.waves.clearDelay }, events }
}
