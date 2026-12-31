import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { GameConfig as cfg } from '../../src/script/core/config.js'
import { createRng } from '../../src/script/core/rng.js'
import { getModel } from '../../src/script/core/models.js'
import { startRun, enterNode } from '../../src/script/core/run.js'
import { step } from '../../src/script/core/simulation.js'
import { createGameLoop } from '../../src/script/app/loop.js'
import { createSaveSystem } from '../../src/script/app/save.js'
import { createSession } from '../../src/script/app/session.js'
import { createMemoryStorage } from '../helpers/memoryStorage.js'
import { seedArb } from '../helpers/runArbs.js'

/*
 * Tarefa 12.3: Properties 31 e 32 (pausa e laço de passo fixo) e transições do chefe (8.4).
 * Para reproduzir uma falha, use a semente que o fast-check imprime no contraexemplo.
 */

const dt = cfg.time.fixedStep
const idle = { turn: 0, thrust: false, fire: false, dash: false }
const model = getModel('standard', cfg)

const inputArb = fc.record({
  turn: fc.constantFrom(-1, 0, 1),
  thrust: fc.boolean(),
  fire: fc.boolean(),
  dash: fc.boolean(),
})

/** Sessão na arena do primeiro nó de combate. */
function sessionInCombat(seed) {
  const save = createSaveSystem(createMemoryStorage(), () => 1, cfg)
  const session = createSession({ cfg, rng: createRng(seed), save, seed: () => seed })
  session.machine.send('play')
  session.chooseModel('standard')
  session.finishCutscene()
  return session
}

/**
 * Corrida já dentro do nó `kind` (miniBoss ou boss): finge que o nó anterior foi concluído
 * e entra no nó do chefe com `enterNode`, como o jogo faz.
 */
function runAtBoss(kind, seed = 3) {
  const rng = createRng(seed)
  const base = startRun(model, seed, cfg)
  const node = base.map.nodes.find((n) => n.kind === kind)
  const pred = base.map.nodes.find((n) => n.next.includes(node.id))
  const ready = { ...base, screen: 'map', completedNodeIds: [pred.id], currentNodeId: pred.id }
  const run = enterNode(ready, node.id, rng, cfg)
  return { run, rng, node }
}

/** Põe um tiro da nave em cima do chefe com vida 1, para ele morrer no próximo passo. */
function aboutToDie(run) {
  const boss = { ...run.boss, hp: 1 }
  const shot = {
    pos: { ...boss.pos }, vel: { x: 0, y: 0 }, damage: 5, traveled: 0, range: 500,
    piercingLeft: 0, bouncesLeft: 0, owner: 'ship',
  }
  return { ...run, boss, projectiles: [shot] }
}

describe('Property 31: pausa preserva o estado', () => {
  // Feature: asteroidV0.1, Property 31: Pausa preserva o estado
  // Validates: Requirements 14.3
  // Garante: com a tela em pausa, chamar `session.step` quantas vezes e com a entrada que for
  // não muda nada (posições, temporizadores, projéteis, fase). O fast-check varia a semente, o
  // número de passos antes da pausa (para o estado não ser sempre o inicial) e a entrada em pausa.
  it('em pausa, nenhum passo altera o estado da corrida', () => {
    fc.assert(
      fc.property(
        seedArb,
        fc.integer({ min: 0, max: 60 }),
        fc.array(inputArb, { minLength: 1, maxLength: 30 }),
        (seed, before, pausedInputs) => {
          const session = sessionInCombat(seed)
          for (let i = 0; i < before; i++) session.step({ turn: 1, thrust: true, fire: true, dash: false }, dt)
          expect(session.machine.send('pause')).toBe(true)
          const frozen = structuredClone(session.run)
          const ref = session.run
          for (const input of pausedInputs) session.step(input, dt)
          expect(session.machine.screen).toBe('pause')
          expect(session.run).toBe(ref)
          expect(session.run).toEqual(frozen)
          // Continuar volta ao combate e a simulação anda de novo.
          expect(session.machine.send('resume')).toBe(true)
          expect(session.machine.screen).toBe('combat')
        },
      ),
      { numRuns: 100 },
    )
  })

  it('depois de continuar, o passo seguinte parte do estado congelado', () => {
    const a = sessionInCombat(11)
    const b = sessionInCombat(11)
    for (let i = 0; i < 20; i++) {
      a.step(idle, dt)
      b.step(idle, dt)
    }
    a.machine.send('pause')
    for (let i = 0; i < 50; i++) a.step(idle, dt)
    a.machine.send('resume')
    a.step(idle, dt)
    b.step(idle, dt)
    expect(a.run).toEqual(b.run)
  })
})

describe('Property 32: independência da taxa de quadros', () => {
  /**
   * Roda o laço com quadros de duração dada (ms inteiros) e uma entrada fixa. Devolve o estado
   * final do núcleo e o número de passos. `step` do laço chama `step` do núcleo (simulation.js).
   */
  function drive(frameMs, input, seed, maxFrameTime = cfg.time.maxFrameTime) {
    const rng = createRng(seed)
    const { run: start } = runAtStart(seed)
    let state = start
    let steps = 0
    let t = 0
    /** @type {((t: number) => void) | null} */
    let pending = null
    const loop = createGameLoop({
      step: (d) => {
        state = step(state, input, d, rng, cfg).state
        steps++
      },
      render: () => {},
      fixedStep: dt,
      maxFrameTime,
      now: () => 0,
      requestFrame: (cb) => { pending = cb },
    })
    loop.start()
    for (const ms of frameMs) {
      t += ms
      const cb = pending
      pending = null
      cb?.(t)
    }
    return { state, steps }
  }

  function runAtStart(seed) {
    const rng = createRng(seed)
    const run = enterNode(startRun(model, seed, cfg), 0, rng, cfg)
    return { run: { ...run, nextId: run.nextId } }
  }

  /** Estado do núcleo após exatamente n passos (referência, sem laço). */
  function reference(n, input, seed) {
    const rng = createRng(seed)
    let state = runAtStart(seed).run
    for (let i = 0; i < n; i++) state = step(state, input, dt, rng, cfg).state
    return state
  }

  // Feature: asteroidV0.1, Property 32: Independência da taxa de quadros
  // Validates: Requirements 16.3
  // Garante: o mesmo tempo total, dividido em quadros curtos, longos ou irregulares (todos
  // dentro do limite do acumulador), dá o mesmo número de passos fixos (com diferença de no
  // máximo 1 por arredondamento) e o estado final é exatamente o da simulação com esse número
  // de passos. Ou seja, a taxa de quadros não muda o resultado além de um passo.
  it('quadros irregulares e uniformes chegam ao mesmo estado, com tolerância de um passo', () => {
    fc.assert(
      fc.property(
        seedArb,
        inputArb,
        fc.array(fc.integer({ min: 1, max: 250 }), { minLength: 1, maxLength: 40 }),
        fc.integer({ min: 1, max: 250 }),
        (seed, input, irregular, uniformMs) => {
          const totalMs = irregular.reduce((s, x) => s + x, 0)
          // Mesmo tempo total em quadros uniformes; o resto vira um último quadro menor.
          const uniform = Array(Math.floor(totalMs / uniformMs)).fill(uniformMs)
          if (totalMs % uniformMs) uniform.push(totalMs % uniformMs)

          const a = drive(irregular, input, seed)
          const b = drive(uniform, input, seed)
          const expected = Math.floor(totalMs / 1000 / dt)
          expect(Math.abs(a.steps - expected)).toBeLessThanOrEqual(1)
          expect(Math.abs(b.steps - expected)).toBeLessThanOrEqual(1)
          expect(Math.abs(a.steps - b.steps)).toBeLessThanOrEqual(1)
          // Com o mesmo número de passos o estado é idêntico: nada depende dos quadros.
          expect(a.state).toEqual(reference(a.steps, input, seed))
          expect(b.state).toEqual(reference(b.steps, input, seed))
        },
      ),
      { numRuns: 100 },
    )
  })

  it('quadro mais longo que o limite é cortado em maxFrameTime (sem espiral de atraso)', () => {
    const { steps } = drive([10_000], idle, 1)
    expect(steps).toBe(Math.floor(cfg.time.maxFrameTime / dt + 1e-9))
  })

  it('chama render uma vez por quadro e para depois de stop', () => {
    let renders = 0
    let steps = 0
    let pending = null
    const loop = createGameLoop({
      step: () => steps++, render: () => renders++, fixedStep: dt, maxFrameTime: 0.25,
      now: () => 0, requestFrame: (cb) => { pending = cb },
    })
    loop.start()
    pending(100)
    pending(200)
    expect(renders).toBe(2)
    expect(steps).toBe(Math.floor(0.2 / dt))
    loop.stop()
    const n = steps
    pending(300)
    expect(steps).toBe(n)
    expect(renders).toBe(2)
  })
})

describe('transições do chefe (8.4)', () => {
  for (const kind of ['miniBoss', 'boss']) {
    it(`${kind}: ao derrotar o chefe a fase vira nodeCleared, sem onda nova`, () => {
      const { run, rng } = runAtBoss(kind)
      expect(run.screen).toBe('combat')
      expect(cfg.bosses[run.boss?.profile]?.tier).toBe(kind)
      expect(run.phase).toBe('playing')
      const out = step(aboutToDie(run), idle, dt, rng, cfg)
      expect(out.state.boss).toBeNull()
      expect(out.state.phase).toBe('nodeCleared')
      expect(out.events.some((e) => e.type === 'bossDefeated' && e.tier === kind && e.profile === run.boss.profile)).toBe(true)
      expect(out.events.some((e) => e.type === 'waveCleared')).toBe(false)
      // Fase nodeCleared congela o estado.
      expect(step(out.state, idle, dt, rng, cfg).state).toBe(out.state)
    })
  }

  it('chefe vivo mantém a fase playing', () => {
    const { run, rng } = runAtBoss('boss')
    expect(step(run, idle, dt, rng, cfg).state.phase).toBe('playing')
  })

  it('mini chefe: completeNode volta ao mapa com moeda e recompensa, sem vitória', async () => {
    const { completeNode } = await import('../../src/script/core/run.js')
    const { nodeCoins } = await import('../../src/script/core/scoring.js')
    const { run, rng } = runAtBoss('miniBoss')
    const cleared = step(aboutToDie(run), idle, dt, rng, cfg).state
    const out = completeNode(cleared, rng, { unlockedUpgrades: cfg.upgrades.catalog.map((u) => u.id) }, cfg)
    expect(out.run.screen).toBe('map')
    expect(out.run.victory).toBe(false)
    expect(out.run.completedNodeIds).toContain(run.currentNodeId)
    expect(out.reward).not.toBeNull()
    expect(out.run.coins).toBeGreaterThanOrEqual(cleared.coins + nodeCoins('miniBoss', cfg.currency))
  })

  it('chefe final: completeNode termina a corrida com vitória', async () => {
    const { completeNode } = await import('../../src/script/core/run.js')
    const { nodeCoins } = await import('../../src/script/core/scoring.js')
    const { run, rng } = runAtBoss('boss')
    const cleared = step(aboutToDie(run), idle, dt, rng, cfg).state
    const out = completeNode(cleared, rng, { unlockedUpgrades: [] }, cfg)
    expect(out.run.screen).toBe('ended')
    expect(out.run.phase).toBe('ended')
    expect(out.run.victory).toBe(true)
    expect(out.run.coins).toBe(cleared.coins + nodeCoins('boss', cfg.currency))
    // Já concluído: chamar de novo não paga duas vezes.
    expect(completeNode(out.run, rng, { unlockedUpgrades: [] }, cfg).run).toBe(out.run)
  })

  it('sessão: derrotar o chefe final vai ao resumo com vitória e grava o saldo', () => {
    const storage = createMemoryStorage()
    const save = createSaveSystem(storage, () => 1, cfg)
    const session = createSession({ cfg, rng: createRng(3), save, seed: () => 3 })
    session.machine.send('play')
    session.chooseModel('standard')
    session.finishCutscene()
    const { run: bossRun } = runAtBoss('boss')
    Object.assign(session.run, aboutToDie(bossRun))
    session.step(idle, dt)
    expect(session.machine.screen).toBe('summary')
    expect(session.summary.victory).toBe(true)
    expect(session.progress.balance).toBe(session.summary.coinsLeft)
    expect(session.progress.balance).toBeGreaterThan(0)
  })

  it('sessão: derrotar o mini chefe mostra a recompensa e volta ao mapa', () => {
    const session = sessionInCombat(3)
    const { run: miniRun } = runAtBoss('miniBoss')
    Object.assign(session.run, aboutToDie(miniRun))
    session.step(idle, dt)
    expect(session.machine.screen).toBe('reward')
    expect(session.reward).not.toBeNull()
    expect(session.acceptReward()).toBe(true)
    expect(session.machine.screen).toBe('map')
    expect(session.run.victory).toBe(false)
  })
})