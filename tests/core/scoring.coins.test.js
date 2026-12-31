import { describe, it, expect } from 'vitest'
import { GameConfig as cfg } from '../../src/script/core/config.js'
import { maybeCoinDrop, finishRun } from '../../src/script/core/scoring.js'
import { initialProgress } from '../../src/script/core/progress.js'
import { step } from '../../src/script/core/simulation.js'
import { startRun, enterNode } from '../../src/script/core/run.js'
import { getModel } from '../../src/script/core/models.js'
import { createRng } from '../../src/script/core/rng.js'

const fixed = (v) => ({ next: () => v })

describe('maybeCoinDrop (10.1)', () => {
  it('solta a quantidade configurada quando r < chance', () => {
    const { chance, amount } = cfg.currency.drops.shooter
    expect(maybeCoinDrop('shooter', cfg.currency, fixed(chance - 0.001))).toBe(amount)
  })
  it('não solta quando r >= chance', () => {
    expect(maybeCoinDrop('shooter', cfg.currency, fixed(cfg.currency.drops.shooter.chance))).toBe(0)
  })
  it('tipo sem entrada vale 0 e não consome o rng', () => {
    let calls = 0
    const rng = { next: () => (calls++, 0) }
    expect(maybeCoinDrop('boss', cfg.currency, rng)).toBe(0)
    expect(calls).toBe(0)
  })
})

describe('finishRun (10.3, 10.4, 10.5)', () => {
  const run = { coins: 30, score: 500, completedNodeIds: [0, 1, 2] }

  it('soma a moeda que sobrou ao saldo e monta o resumo', () => {
    const p = { ...initialProgress(), balance: 10, highScore: 100 }
    const { progress, summary } = finishRun(p, run, false)
    expect(progress.balance).toBe(40)
    expect(progress.highScore).toBe(500)
    expect(summary).toEqual({ nodesCompleted: 3, score: 500, coinsLeft: 30, victory: false, newRecord: true })
  })
  it('pontuação igual ou menor não é recorde', () => {
    const p = { ...initialProgress(), highScore: 500 }
    const { progress, summary } = finishRun(p, run, true)
    expect(summary.newRecord).toBe(false)
    expect(summary.victory).toBe(true)
    expect(progress.highScore).toBe(500)
  })
  it('não altera o progresso recebido', () => {
    const p = initialProgress()
    finishRun(p, run, false)
    expect(p.balance).toBe(0)
  })
})

describe('step: moeda solta (10.1)', () => {
  function killSmallAsteroid() {
    const rng = createRng(3)
    const base = enterNode(startRun(getModel('standard', cfg), 3, cfg), 0, rng, cfg)
    const pos = { x: 100, y: 100 }
    const asteroid = { id: 900, pos, vel: { x: 0, y: 0 }, size: 'small', hp: 1, radius: cfg.asteroids.small.radius }
    const shot = { pos, vel: { x: 0, y: 0 }, damage: 5, traveled: 0, range: 500, piercingLeft: 0, bouncesLeft: 0, owner: 'ship' }
    const state = { ...base, asteroids: [asteroid], enemies: [], boss: null, projectiles: [shot], ship: { ...base.ship, pos: { x: 700, y: 500 } } }
    return state
  }
  const idle = { turn: 0, thrust: false, fire: false }

  it('com sorteio favorável, o asteroide destruído soma moeda', () => {
    const s = killSmallAsteroid()
    const r = step(s, idle, 1 / 120, fixed(0), cfg)
    expect(r.state.asteroids).toHaveLength(0)
    expect(r.state.coins).toBe(s.coins + cfg.currency.drops.small.amount)
  })
  it('com sorteio desfavorável, a moeda não muda', () => {
    const s = killSmallAsteroid()
    const r = step(s, idle, 1 / 120, fixed(0.999), cfg)
    expect(r.state.coins).toBe(s.coins)
  })
})