import { describe, it, expect } from 'vitest'
import { GameConfig as cfg } from '../../src/script/core/config.js'
import { generateMap } from '../../src/script/core/map.js'
import { startRun, enterNode, completeNode, survivalTimeLeft } from '../../src/script/core/run.js'
import { step, survivalInterval } from '../../src/script/core/simulation.js'
import { getModel } from '../../src/script/core/models.js'
import { createRng } from '../../src/script/core/rng.js'
import { wrapDelta } from '../../src/script/core/vec2.js'

const idle = { turn: 0, thrust: false, fire: false }
const dt = 1 / 120
const model = getModel('standard', cfg)
const progress = { unlockedUpgrades: cfg.upgrades.catalog.map((u) => u.id) }

/** Primeiro nó de sobrevivência do mapa e o run já dentro dele (caminho forçado: o teste ignora a rota). */
function survivalRun(seed = 1, difficulty) {
  for (let s = seed; s < seed + 500; s++) {
    const run = startRun(model, s, cfg)
    const node = run.map.nodes.find((n) => n.arena === 'survival' && (difficulty ? n.difficulty === difficulty : true))
    if (!node) continue
    const rng = createRng(s)
    const forced = { ...run, completedNodeIds: [run.map.startId], currentNodeId: run.map.startId }
    const mapped = { ...forced, map: { ...run.map, nodes: run.map.nodes.map((n) => (n.id === run.map.startId ? { ...n, next: [node.id] } : n)) } }
    return { run: enterNode(mapped, node.id, rng, cfg), node, rng }
  }
  throw new Error('sem nó de sobrevivência')
}

describe('mapa com sobrevivência', () => {
  it('tem os dois tipos em muitas sementes, camadas 0 e 1 são ondas', () => {
    let survival = 0
    let wave = 0
    for (let s = 1; s <= 100; s++) {
      const map = generateMap(cfg, createRng(s))
      for (const n of map.nodes.filter((x) => x.kind === 'combat')) {
        if (n.layer < 2) expect(n.arena).toBeUndefined()
        if (n.arena === 'survival') {
          survival++
          expect(n.waves).toBe(1)
          expect(n.duration).toBe(cfg.survival.durationByDifficulty[n.difficulty - 1])
        } else {
          wave++
          expect(n.duration).toBeUndefined()
        }
      }
    }
    expect(survival).toBeGreaterThan(0)
    expect(wave).toBeGreaterThan(0)
  })

  it('mesma semente gera o mesmo mapa', () => {
    expect(generateMap(cfg, createRng(9))).toEqual(generateMap(cfg, createRng(9)))
  })
})

describe('enterNode em sobrevivência', () => {
  it('põe wavesTotal 1, zera o tempo e cria os asteroides iniciais longe da nave', () => {
    const { run } = survivalRun()
    expect(run.screen).toBe('combat')
    expect(run.wavesTotal).toBe(1)
    expect(run.survivalTime).toBe(0)
    expect(run.survivalTimer).toBe(0)
    expect(run.asteroids).toHaveLength(cfg.survival.initialAsteroids)
    expect(run.enemies).toHaveLength(0)
    for (const a of run.asteroids) {
      const d = wrapDelta(a.pos, run.ship.pos, cfg.arena)
      expect(Math.hypot(d.x, d.y)).toBeGreaterThanOrEqual(cfg.waves.minSpawnDistance)
    }
    expect(survivalTimeLeft(run, cfg)).toBe(run.map.nodes[run.currentNodeId].duration)
  })

  it('survivalTimeLeft vale 0 em nó de ondas', () => {
    const run = startRun(model, 3, cfg)
    const inWave = enterNode(run, run.map.startId, createRng(1), cfg)
    expect(survivalTimeLeft(inWave, cfg)).toBe(0)
  })
})

describe('step em sobrevivência', () => {
  it('nasce uma entidade logo no primeiro passo, na borda e longe da nave', () => {
    const { run, rng } = survivalRun()
    const { state } = step(run, idle, dt, rng, cfg)
    expect(state.asteroids.length + state.enemies.length).toBe(cfg.survival.initialAsteroids + 1)
    expect(state.survivalTime).toBeCloseTo(dt)
    expect(state.survivalTimer).toBeGreaterThan(0)
    expect(state.phase).toBe('playing')
  })

  it('continua nascendo ao longo do tempo e não termina por tela limpa', () => {
    const { run, rng } = survivalRun()
    let s = { ...run, asteroids: [], enemies: [] }
    for (let i = 0; i < 120 * 10; i++) ({ state: s } = step({ ...s, ship: { ...s.ship, hp: s.ship.maxHp, invulnerableFor: 9 } }, idle, dt, rng, cfg))
    expect(s.phase).toBe('playing')
    expect(s.asteroids.length + s.enemies.length).toBeGreaterThan(3)
  })

  it('respeita o teto de entidades', () => {
    const { run, rng, node } = survivalRun()
    const make = (i) => ({ ...run.asteroids[0], id: 1000 + i })
    const full = { ...run, asteroids: Array.from({ length: cfg.survival.maxEntities }, (_, i) => make(i)) }
    // Asteroides parados e nave invulnerável: o total só poderia mudar por nascimento.
    full.asteroids = full.asteroids.map((a) => ({ ...a, vel: { x: 0, y: 0 }, pos: { x: 5, y: 5 } }))
    full.ship = { ...full.ship, invulnerableFor: 99 }
    let s = full
    for (let i = 0; i < 120 * 5 && i < node.duration * 120; i++) ({ state: s } = step(s, idle, dt, rng, cfg))
    expect(s.asteroids.length + s.enemies.length).toBeLessThanOrEqual(cfg.survival.maxEntities)
    expect(s.asteroids.length).toBe(cfg.survival.maxEntities)
  })

  it('o intervalo encolhe com o tempo e respeita o mínimo', () => {
    const d = 60
    expect(survivalInterval(0, d, cfg)).toBe(cfg.survival.baseInterval)
    expect(survivalInterval(30, d, cfg)).toBeLessThan(survivalInterval(0, d, cfg))
    expect(survivalInterval(60, d, cfg)).toBeLessThan(survivalInterval(30, d, cfg))
    expect(survivalInterval(1e6, d, cfg)).toBe(cfg.survival.minInterval)
  })

  it('ao chegar à duração: nodeCleared, campo limpo, survivalEnd, nave viva', () => {
    const { run, rng, node } = survivalRun()
    const enemyShot = { pos: { x: 1, y: 1 }, vel: { x: 0, y: 0 }, damage: 1, traveled: 0, range: 999, piercingLeft: 0, bouncesLeft: 0, owner: 'enemy' }
    let s = { ...run, survivalTime: node.duration - dt / 2, projectiles: [enemyShot], ship: { ...run.ship, invulnerableFor: 99 } }
    const r = step(s, idle, dt, rng, cfg)
    expect(r.events).toContainEqual({ type: 'survivalEnd' })
    expect(r.state.phase).toBe('nodeCleared')
    expect(r.state.asteroids).toEqual([])
    expect(r.state.enemies).toEqual([])
    expect(r.state.projectiles.filter((p) => p.owner === 'enemy')).toEqual([])
    expect(r.state.ship.hp).toBeGreaterThan(0)
    expect(survivalTimeLeft(r.state, cfg)).toBe(0)
    // depois disso o estado congela
    expect(step(r.state, idle, dt, rng, cfg).state).toBe(r.state)
  })

  it('a morte da nave encerra a corrida', () => {
    const { run, rng } = survivalRun()
    const dying = { ...run, ship: { ...run.ship, hp: 1, invulnerableFor: 0, pos: { x: 100, y: 100 } }, asteroids: [{ ...run.asteroids[0], pos: { x: 100, y: 100 }, vel: { x: 0, y: 0 } }] }
    const r = step(dying, idle, dt, rng, cfg)
    expect(r.state.phase).toBe('ended')
  })

  it('completeNode funciona como combate: moeda do nó e volta ao mapa', () => {
    const { run, rng, node } = survivalRun()
    const done = step({ ...run, survivalTime: node.duration }, idle, dt, rng, cfg).state
    const out = completeNode(done, rng, progress, cfg)
    expect(out.run.screen).toBe('map')
    expect(out.run.completedNodeIds).toContain(node.id)
    expect(out.run.coins).toBeGreaterThanOrEqual(cfg.currency.nodeCoins[node.difficulty])
  })
})

describe('arena de ondas continua igual', () => {
  it('nó de ondas não sofre nascimento contínuo', () => {
    const run = startRun(model, 3, cfg)
    const rng = createRng(3)
    const inWave = enterNode(run, run.map.startId, rng, cfg)
    const before = inWave.asteroids.length + inWave.enemies.length
    const { state } = step({ ...inWave, ship: { ...inWave.ship, invulnerableFor: 99 } }, idle, dt, rng, cfg)
    expect(state.asteroids.length + state.enemies.length).toBe(before)
    expect(state.survivalTime).toBe(0)
  })
})