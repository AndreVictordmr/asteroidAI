import { describe, it, expect } from 'vitest'
import { vec2, add, sub, scale, length } from '../../src/script/core/vec2.js'

describe('vec2', () => {
  it('soma e subtrai sem alterar os operandos', () => {
    const a = vec2(1, 2)
    const b = vec2(3, -4)
    expect(add(a, b)).toEqual({ x: 4, y: -2 })
    expect(sub(a, b)).toEqual({ x: -2, y: 6 })
    expect(a).toEqual({ x: 1, y: 2 })
    expect(b).toEqual({ x: 3, y: -4 })
  })

  it('multiplica por escalar', () => {
    expect(scale(vec2(1.5, -2), 2)).toEqual({ x: 3, y: -4 })
  })

  it('calcula o módulo', () => {
    expect(length(vec2(3, 4))).toBe(5)
    expect(length(vec2(0, 0))).toBe(0)
  })
})
