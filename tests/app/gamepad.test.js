import { describe, it, expect } from 'vitest'
import { padToInput, padMenuKeys, createGamepadInput } from '../../src/script/adapters/gamepad.js'

const pad = (pressed = [], axes = [0, 0]) => ({
  connected: true,
  axes,
  buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i) })),
})

describe('controle', () => {
  it('analógico e botões viram comandos da nave', () => {
    expect(padToInput(pad([], [-0.8, 0])).turn).toBe(-1)
    expect(padToInput(pad([15])).turn).toBe(1)
    expect(padToInput(pad([0])).fire).toBe(true)
    expect(padToInput(pad([7])).fire).toBe(true)
    expect(padToInput(pad([], [0, -0.9])).thrust).toBe(true)
    expect(padToInput(pad([5])).dash).toBe(true)
    expect(padToInput(pad())).toEqual({ turn: 0, thrust: false, fire: false, dash: false })
  })

  it('zona morta: analógico quase parado não gira', () => {
    expect(padToInput(pad([], [0.2, 0.1])).turn).toBe(0)
  })

  it('botões de menu viram códigos de tecla', () => {
    expect(padMenuKeys(pad([13]))).toEqual(['ArrowDown'])
    expect(padMenuKeys(pad([0]))).toEqual(['Enter'])
    expect(padMenuKeys(pad([9]))).toEqual(['Escape'])
  })

  it('poll dispara a ação só na borda de subida', () => {
    let state = pad([0])
    const got = []
    const input = createGamepadInput({ getGamepads: () => [state] }, (k) => got.push(k))
    input.poll()
    input.poll()
    state = pad()
    input.poll()
    state = pad([0])
    input.poll()
    expect(got).toEqual(['Enter', 'Enter'])
  })

  it('sem controle conectado devolve entrada vazia', () => {
    const input = createGamepadInput({ getGamepads: () => [null] }, () => {})
    expect(input.connected()).toBe(false)
    expect(input.read().fire).toBe(false)
  })
})