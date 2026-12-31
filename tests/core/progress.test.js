import { describe, it, expect } from 'vitest'
import { printProgress, parseProgress, initialProgress } from '../../src/script/core/progress.js'

const valid = () => ({ version: 2, balance: 120, unlockedUpgrades: ['shotDamage', 'dashDistance'], unlockedModels: ['standard'], highScore: 5400, stats: { runsPlayed: 3, runsWon: 1, asteroids: 80, enemies: 22, miniBosses: 1, bosses: 0, nodesCompleted: 12, bestScore: 5400 }, achievements: ['firstFlight'], shopUnlocked: ['multiShot', 'shotRange'] })
const parseObj = (o) => parseProgress(JSON.stringify(o))

describe('progress', () => {
  it('progresso inicial: saldo e recorde zero, só o padrão (12.2)', () => {
    const p = initialProgress()
    expect(p.balance).toBe(0)
    expect(p.highScore).toBe(0)
    expect(p.unlockedModels).toEqual(['standard'])
    expect(parseProgress(printProgress(p))).toEqual({ ok: true, data: p })
  })
  it('ida e volta do exemplo do design', () => {
    expect(parseProgress(printProgress(valid()))).toEqual({ ok: true, data: valid() })
  })
  it('JSON malformado ou que não é objeto: campo $', () => {
    expect(parseProgress('{x')).toMatchObject({ ok: false, error: { field: '$' } })
    expect(parseProgress('[1]')).toMatchObject({ ok: false, error: { field: '$' } })
    expect(parseProgress('null')).toMatchObject({ ok: false, error: { field: '$' } })
  })
  it.each(['version', 'balance', 'unlockedUpgrades', 'unlockedModels', 'highScore'])('campo ausente: %s', (f) => {
    const o = valid()
    delete o[f]
    expect(parseObj(o)).toMatchObject({ ok: false, error: { field: f } })
  })
  it.each([
    ['version', 1],
    ['balance', -1],
    ['balance', 1.5],
    ['balance', '10'],
    ['highScore', -5],
    ['unlockedUpgrades', 'x'],
    ['unlockedUpgrades', ['nada']],
    ['unlockedUpgrades', ['shotDamage', 'shotDamage']],
    ['unlockedUpgrades', [3]],
    ['unlockedModels', ['interceptor']],
    ['unlockedModels', ['standard', 'standard']],
  ])('valor inválido: %s = %j', (f, v) => {
    expect(parseObj({ ...valid(), [f]: v })).toMatchObject({ ok: false, error: { field: f } })
  })
})