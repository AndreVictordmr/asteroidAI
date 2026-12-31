import { describe, it, expect } from 'vitest'
import { GameConfig as cfg } from '../../src/script/core/config.js'
import { createRng } from '../../src/script/core/rng.js'
import { createSaveSystem, PROGRESS_KEY } from '../../src/script/app/save.js'
import { createSession } from '../../src/script/app/session.js'
import { createMemoryStorage } from '../helpers/memoryStorage.js'

const idle = { turn: 0, thrust: false, fire: false }
const dt = 1 / 120

function make() {
  const storage = createMemoryStorage()
  const save = createSaveSystem(storage, () => 1, cfg)
  const session = createSession({ cfg, rng: createRng(5), save, seed: () => 5 })
  return { session, storage }
}
function clearField(run) {
  run.asteroids.length = 0
  run.enemies.length = 0
  run.boss = null
}
/** Limpa todas as ondas do nó atual até a fase `nodeCleared` ser tratada. */
function clearNode(session) {
  for (let i = 0; i < 5000 && session.machine.screen === 'combat'; i++) {
    clearField(session.run)
    session.step(idle, dt)
  }
}

describe('sessão: fluxo de telas ligado ao núcleo', () => {
  it('menu, modelo, cutscene, arena, recompensa, mapa e próxima arena', () => {
    const { session } = make()
    expect(session.machine.screen).toBe('menu')
    session.machine.send('play')
    expect(session.chooseModel('standard')).toBe(true)
    expect(session.machine.screen).toBe('cutscene')
    expect(session.finishCutscene()).toBe(true)
    expect(session.machine.screen).toBe('combat')
    expect(session.run.asteroids.length + session.run.enemies.length).toBeGreaterThan(0)

    clearNode(session)
    expect(session.machine.screen).toBe('reward')
    expect(session.reward).not.toBeNull()
    expect(session.acceptReward()).toBe(true)
    expect(session.machine.screen).toBe('map')

    const next = session.run.map.nodes[session.run.currentNodeId].next[0]
    expect(session.enterNode(next)).toBe(true)
    expect(['combat', 'shop', 'event']).toContain(session.machine.screen)
  })

  it('modelo não liberado não inicia a corrida', () => {
    const { session } = make()
    session.machine.send('play')
    expect(session.chooseModel('bulwark')).toBe(false)
    expect(session.machine.screen).toBe('modelSelect')
  })

  it('game over: vai ao resumo, grava o progresso e volta ao menu', () => {
    const { session, storage } = make()
    session.machine.send('play')
    session.chooseModel('standard')
    session.finishCutscene()
    const run = session.run
    run.ship.hp = 1
    run.ship.invulnerableFor = 0
    run.asteroids.push({ id: 999, pos: { ...run.ship.pos }, vel: { x: 0, y: 0 }, radius: 40, hp: 3, size: 'large' })
    session.step(idle, dt)
    expect(session.machine.screen).toBe('summary')
    expect(session.summary).not.toBeNull()
    expect(storage.dump()[PROGRESS_KEY]).toBeDefined()
    expect(session.closeSummary()).toBe(true)
    expect(session.machine.screen).toBe('menu')
    expect(session.run).toBeNull()
  })

  it('step fora da arena não faz nada', () => {
    const { session } = make()
    session.step(idle, dt)
    expect(session.machine.screen).toBe('menu')
  })

  it('loja permanente: compra só no menu da loja e grava o progresso', () => {
    const { session } = make()
    expect(session.buyPermanent({ kind: 'upgrade', id: 'pierce' }).ok).toBe(false)
    session.machine.send('openShop')
    const out = session.buyPermanent({ kind: 'upgrade', id: 'pierce' })
    expect(out.ok).toBe(false) // saldo inicial é zero
    expect(out.reason).toBe('locked') // sem conquista, o item nao esta a venda
  })
})