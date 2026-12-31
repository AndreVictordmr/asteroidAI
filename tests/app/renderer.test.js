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
})
