import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { detectInput, fitScale, parseSettings } from '../../src/script/app/settings.js'

const defaults = JSON.parse(readFileSync('src/assets/conf/settings.json', 'utf8'))
const arena = { width: 960, height: 720 }
const screen = { minScale: 0.5, maxScale: 2 }

describe('detectInput (25.1)', () => {
  it('controle tem prioridade sobre toque e teclado', () => {
    expect(detectInput({ hasTouch: true, gamepads: 1 })).toBe('gamepad')
  })
  it('toque sem controle', () => {
    expect(detectInput({ hasTouch: true, gamepads: 0 })).toBe('touch')
  })
  it('teclado por padrão; controle desconectado volta (25.2)', () => {
    expect(detectInput({ hasTouch: false, gamepads: 0 })).toBe('keyboard')
  })
})

describe('fitScale (26.1 a 26.4)', () => {
  it('mantém a proporção usando o menor lado', () => {
    expect(fitScale({ width: 1440, height: 540 }, arena, screen)).toBeCloseTo(0.75)
  })
  it('limita ao máximo', () => {
    expect(fitScale({ width: 9999, height: 9999 }, arena, screen)).toBe(2)
  })
  it('janela menor que o mínimo usa o mínimo', () => {
    expect(fitScale({ width: 100, height: 100 }, arena, screen)).toBe(0.5)
  })
  it('recalcula ao girar o aparelho', () => {
    const a = fitScale({ width: 800, height: 400 }, arena, screen)
    const b = fitScale({ width: 400, height: 800 }, arena, screen)
    expect(a).toBeCloseTo(0.5555, 3)
    expect(b).toBe(0.5)
  })
  it('medida inválida cai no mínimo', () => {
    expect(fitScale({ width: NaN, height: 500 }, arena, screen)).toBe(0.5)
  })
})

describe('parseSettings (25.5)', () => {
  it('o arquivo de padrões tem os campos esperados', () => {
    expect(parseSettings(JSON.stringify(defaults), defaults)).toEqual(defaults)
  })
  it('texto malformado ou não objeto devolve os padrões sem lançar', () => {
    for (const t of ['', '{', 'null', '[1]', '42', '"x"']) {
      expect(parseSettings(t, defaults)).toEqual(defaults)
    }
  })
  it('aceita valores válidos do jogador', () => {
    const t = JSON.stringify({ volume: { sfx: 0.2, music: 0 }, screen: { minScale: 1, maxScale: 3 }, input: 'touch' })
    expect(parseSettings(t, defaults)).toEqual({
      version: 1,
      volume: { sfx: 0.2, music: 0 },
      screen: { minScale: 1, maxScale: 3 },
      input: 'touch',
    })
  })
  it('campo inválido volta ao padrão e os outros se mantêm', () => {
    const t = JSON.stringify({ volume: { sfx: 5, music: 'alto' }, screen: { minScale: -1, maxScale: 3 }, input: 'mouse' })
    const r = parseSettings(t, defaults)
    expect(r.volume).toEqual(defaults.volume)
    expect(r.screen).toEqual({ minScale: defaults.screen.minScale, maxScale: 3 })
    expect(r.input).toBe('auto')
  })
  it('mínimo maior que o máximo volta os dois ao padrão', () => {
    const r = parseSettings(JSON.stringify({ screen: { minScale: 3, maxScale: 1 } }), defaults)
    expect(r.screen).toEqual(defaults.screen)
  })
  it('seções com tipo errado não lançam', () => {
    const r = parseSettings(JSON.stringify({ volume: null, screen: 7 }), defaults)
    expect(r).toEqual(defaults)
  })
})
