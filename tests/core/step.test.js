import { describe, it, expect } from 'vitest'
import { GameConfig as cfg } from '../../src/script/core/config.js'
import { step } from '../../src/script/core/simulation.js'
import { startRun, enterNode } from '../../src/script/core/run.js'
import { getModel } from '../../src/script/core/models.js'
import { createRng } from '../../src/script/core/rng.js'

const idle = { turn: 0, thrust: false, fire: false }
const dt = 1 / 120

function combatRun(wavesTotal) {
  const rng = createRng(3)
  const run = startRun(getModel('standard', cfg), 3, cfg)
  const inNode = enterNode(run, run.map.startId, rng, cfg)
  return { run: { ...inNode, wavesTotal }, rng }
}
const cleared = (s) => ({ ...s, asteroids: [], enemies: [], boss: null })

describe('step: fim de onda e de nó', () => {
  it('onda limpa com mais ondas: waveCleared, espera clearDelay e gera a próxima', () => {
    const { run, rng } = combatRun(3)
    let { state, events } = step(cleared(run), idle, dt, rng, cfg)
    expect(state.phase).toBe('waveCleared')
    expect(events).toContainEqual({ type: 'waveCleared', wave: 0 })
    expect(state.waveTimer).toBe(cfg.waves.clearDelay)
    for (let i = 0; i < Math.ceil(cfg.waves.clearDelay / dt) + 2; i++) ({ state } = step(state, idle, dt, rng, cfg))
    expect(state.phase).toBe('playing')
    expect(state.waveIndex).toBe(1)
    expect(state.asteroids.length + state.enemies.length).toBeGreaterThan(0)
  })

  it('última onda limpa: nodeCleared, e depois disso o estado não muda', () => {
    const { run, rng } = combatRun(1)
    const { state } = step(cleared(run), idle, dt, rng, cfg)
    expect(state.phase).toBe('nodeCleared')
    const again = step(state, idle, dt, rng, cfg)
    expect(again.state).toBe(state)
    expect(again.events).toEqual([])
  })

  it('emite shot ao disparar', () => {
    const { run, rng } = combatRun(1)
    const { events } = step(run, { ...idle, fire: true }, dt, rng, cfg)
    expect(events).toContainEqual({ type: 'shot' })
  })

  it('emite dash ao iniciar o Impulso', () => {
    const { run, rng } = combatRun(1)
    const { events } = step(run, { ...idle, dash: true }, dt, rng, cfg)
    expect(events).toContainEqual({ type: 'dash' })
  })

  it('sem mapa (combate solto) só roda o combate', () => {
    const { run, rng } = combatRun(1)
    const { map, ...loose } = cleared(run)
    expect(step(loose, idle, dt, rng, cfg).state.phase).toBe('playing')
  })
})
