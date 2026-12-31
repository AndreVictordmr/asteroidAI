import { makeAsteroid } from '../core/asteroids.js'
import { stepCombat } from '../core/simulation.js'

/**
 * Sessão da prévia: cria a nave, gera asteroides e reinicia. É TEMPORÁRIA.
 * - A criação da nave a partir do modelo vem na tarefa 7.1 (ShipModels).
 * - A geração de ondas vem na tarefa 6.1 (WaveGenerator).
 * - A corrida e as telas vêm nas tarefas 9 e 12.
 */

/** Valores só da prévia. A geração de ondas de verdade (tarefa 6) usa o GameConfig. */
const PREVIEW = { asteroidCount: 4, spawnMinDistance: 220 }

/**
 * @typedef {import('../core/collision.js').GameState} GameState
 */

/**
 * @param {import('../core/config.js').GameConfig} cfg
 * @param {import('../core/rng.js').Rng} rng
 */
export function createPreviewSession(cfg, rng) {
  let wave = 0
  /** @type {GameState} */
  let state = newState()

  /** @returns {GameState} */
  function newState() {
    return {
      ship: {
        pos: { x: cfg.arena.width / 2, y: cfg.arena.height / 2 },
        vel: { x: 0, y: 0 },
        angle: -Math.PI / 2, // apontando para cima
        stats: cfg.ship.stats,
        hp: cfg.ship.startHp,
        maxHp: cfg.ship.startHp,
        invulnerableFor: 0,
        fireCooldown: 0,
        dashTimer: 0,
        dashCooldown: 0,
        dashDir: { x: 0, y: 0 },
      },
      asteroids: [],
      enemies: [],
      projectiles: [],
      score: 0,
      phase: 'playing',
      nextId: 1,
    }
  }

  /** Asteroides grandes longe da nave; cada onda tem um a mais. */
  function spawnWave() {
    wave++
    let nextId = state.nextId
    const c = cfg.asteroids.large
    const list = []
    for (let i = 0; i < PREVIEW.asteroidCount + wave - 1; i++) {
      let pos
      do {
        pos = { x: rng.next() * cfg.arena.width, y: rng.next() * cfg.arena.height }
      } while (Math.hypot(pos.x - state.ship.pos.x, pos.y - state.ship.pos.y) < PREVIEW.spawnMinDistance)
      const speed = c.speedMin + rng.next() * (c.speedMax - c.speedMin)
      const a = rng.next() * Math.PI * 2
      list.push(makeAsteroid(nextId++, 'large', pos, { x: Math.cos(a) * speed, y: Math.sin(a) * speed }, cfg))
    }
    state = { ...state, asteroids: list, nextId }
  }

  function reset() {
    wave = 0
    state = newState()
    spawnWave()
  }

  reset()

  return {
    reset,
    /**
     * @param {import('../core/physics.js').ShipInput} input
     * @param {number} dt
     */
    step(input, dt) {
      state = stepCombat(state, input, dt, rng, cfg).state
      if (state.phase !== 'ended' && state.asteroids.length === 0) spawnWave()
    },
    get state() {
      return state
    },
    get wave() {
      return wave
    },
  }
}
