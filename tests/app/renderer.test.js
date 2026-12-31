import { describe, it, expect } from 'vitest'
import { GameConfig as cfg } from '../../src/script/core/config.js'
import { createRenderer } from '../../src/script/adapters/renderer.js'
import { createRng } from '../../src/script/core/rng.js'
import { createSaveSystem } from '../../src/script/app/save.js'
import { createSession } from '../../src/script/app/session.js'
import { buildMenu } from '../../src/script/app/menus.js'
import { buildHud } from '../../src/script/app/hud.js'
import { createMemoryStorage } from '../helpers/memoryStorage.js'

/** Contexto 2D falso: qualquer chamada é aceita e `measureText` mede 7 px por letra. */
function fakeCanvas() {
  const calls = []
  const ctx = new Proxy(
    {},
    {
      get(target, prop) {
        if (prop === 'measureText') return (text) => ({ width: String(text).length * 7 })
        if (prop in target) return target[prop]
        return (...args) => calls.push([prop, ...args])
      },
      set(target, prop, value) {
        target[prop] = value
        return true
      },
    },
  )
  return { canvas: { width: 0, height: 0, getContext: () => ctx }, calls }
}

const fakeImage = { naturalWidth: 200, naturalHeight: 100 }
const assets = { get: (key) => (key === 'cutscene' || key === 'ship' ? fakeImage : null) }

describe('renderer (sem navegador)', () => {
  it('desenha menus simples, com cartões e com imagem, sem lançar erro', () => {
    const { canvas, calls } = fakeCanvas()
    const r = createRenderer(canvas, cfg, assets)
    const card = { title: 'Esfera', tag: 'Rara · Tiro · Modificação', rarity: 'rare', description: 'Projétil lento que explode numa área pequena e trava a arma por 2 s.', footer: 'Preço 80' }
    const options = Array.from({ length: 8 }, (_, i) => ({ label: `Item ${i}`, card, run: () => {} }))
    options.push({ label: 'Voltar', run: () => {} })
    r.renderMenu({ title: 'Loja', lines: ['Saldo: 10'], options }, 4)
    r.renderMenu({ title: 'Cutscene', lines: ['x'], image: 'cutscene', options: [{ label: 'Decolar', run: () => {} }] }, 0)
    r.renderMenu({ title: 'Recompensa', lines: [], cards: [card], options: [{ label: 'Continuar', run: () => {} }] }, 0)
    expect(calls.some((c) => c[0] === 'drawImage')).toBe(true)
    expect(calls.some((c) => c[0] === 'strokeRect')).toBe(true)
  })

  it('desenha o combate com a nave em sprite e o HUD', () => {
    const save = createSaveSystem(createMemoryStorage(), () => 1, cfg)
    const s = createSession({ cfg, rng: createRng(3), save, seed: () => 3 })
    buildMenu(s, cfg).options[0].run()
    buildMenu(s, cfg).options[0].run()
    buildMenu(s, cfg).options[0].run()
    expect(s.machine.screen).toBe('combat')
    const { canvas, calls } = fakeCanvas()
    const r = createRenderer(canvas, cfg, assets)
    const hud = buildHud(s.run, { name: 'Fase 1', wave: 1, wavesTotal: 1 })
    r.burst({ x: 10, y: 10 }, 'asteroid')
    r.render({ state: s.run, input: { turn: 0, thrust: true, fire: false, dash: false }, hud, help: [] })
    expect(calls.some((c) => c[0] === 'drawImage')).toBe(true)
  })

  it('usa ícone no cartão e folha de animação na explosão e na chama, sem lançar erro', () => {
    const sheet = { img: { naturalWidth: 400, naturalHeight: 50 }, frames: 8, fps: 16 }
    const withAll = { get: (k) => (k.startsWith('icon:') ? fakeImage : null), sheet: () => sheet }
    const { canvas, calls } = fakeCanvas()
    const r = createRenderer(canvas, cfg, withAll)
    const card = { title: 'Esfera', tag: 'Rara', rarity: 'rare', description: 'x', icon: 'icon:sphere' }
    r.renderMenu({ title: 'Loja', lines: [], options: [{ label: 'a', card, run: () => {} }] }, 0)
    expect(calls.filter((c) => c[0] === 'drawImage').length).toBeGreaterThan(0)
    r.burst({ x: 5, y: 5 }, 'boss')
  })

  it('desenha todos os tipos de tiro sem lançar erro (esfera, metralhadora, traços)', () => {
    const { canvas, calls } = fakeCanvas()
    const r = createRenderer(canvas, cfg, null)
    const base = { pos: { x: 10, y: 10 }, vel: { x: 100, y: 0 }, damage: 1, traveled: 0, range: 500, piercingLeft: 0, bouncesLeft: 0, owner: 'ship' }
    const projectiles = [
      { ...base, look: 'shot' },
      { ...base, look: 'rapid' },
      { ...base, look: 'pierce' },
      { ...base, look: 'bounce' },
      { ...base, look: 'sphere', blastDamage: 4, blastRadius: 50 },
    ]
    const state = { ship: { ...cfg.ship, pos: { x: 100, y: 100 }, vel: { x: 0, y: 0 }, angle: 0, invulnerableFor: 0, stats: cfg.ship.stats, hp: 3, maxHp: 3 }, asteroids: [], enemies: [], boss: null, drones: [], projectiles, score: 0, phase: 'playing', nextId: 1 }
    const hud = { hp: 3, maxHp: 3, score: 0, coins: 0, node: 'Fase 1', wave: '', bars: [] }
    r.render({ state, input: { turn: 0, thrust: false, fire: false, dash: false }, hud, help: [] })
    const fills = calls.filter((c) => c[0] === 'arc').length
    expect(fills).toBeGreaterThanOrEqual(2) // esfera e ponto da metralhadora
  })

  it('desenha cada perfil de chefe e mini chefe (escondido ou não) sem lançar erro', () => {
    const { canvas } = fakeCanvas()
    const r = createRenderer(canvas, cfg, null)
    const hud = { hp: 3, maxHp: 3, score: 0, coins: 0, node: 'Chefe', wave: '', bars: [] }
    const ship = { ...cfg.ship, pos: { x: 100, y: 100 }, vel: { x: 0, y: 0 }, angle: 0, invulnerableFor: 0, stats: cfg.ship.stats, hp: 3, maxHp: 3 }
    for (const profile of ['scouterMaster', 'attacker', 'motherShip', 'eliteHunter', 'eliteShooter']) {
      for (const hidden of [false, true]) {
        const boss = { id: 1, profile, pos: { x: 400, y: 300 }, vel: { x: 10, y: 5 }, hp: 10, maxHp: 20, stage: 2, hidden }
        const state = { ship, asteroids: [], enemies: [], boss, drones: [], projectiles: [{ pos: { x: 5, y: 5 }, vel: { x: 1, y: 0 }, damage: 1, traveled: 0, range: 9, piercingLeft: 0, bouncesLeft: 0, owner: 'enemy', fuse: 1 }, { pos: { x: 9, y: 5 }, vel: { x: 1, y: 0 }, damage: 1, traveled: 0, range: 9, piercingLeft: 0, bouncesLeft: 0, owner: 'enemy', turnRate: 1.3 }], score: 0, phase: 'playing', nextId: 2 }
        expect(() => r.render({ state, input: { turn: 0, thrust: false, fire: false, dash: false }, hud, help: [] })).not.toThrow()
      }
    }
  })
})