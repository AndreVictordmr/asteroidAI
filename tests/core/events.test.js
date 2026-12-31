import { describe, it, expect } from 'vitest'
import { GameConfig } from '../../src/script/core/config.js'
import { createRng } from '../../src/script/core/rng.js'
import { startRun } from '../../src/script/core/run.js'
import { rollEvent, applyEventOption } from '../../src/script/core/events.js'

const catalog = GameConfig.upgrades.catalog
const all = catalog.map((u) => u.id)
const base = startRun(GameConfig.models[0], 1, GameConfig)
const withBuild = (build) => ({ ...base, build, coins: 50 })
const opt = (effect) => ({ label: 'x', effect })

describe('rollEvent', () => {
  it('catálogo de configuração tem eventos úteis (conserto, troca, tesouro) e nunca sorteia null', () => {
    expect(GameConfig.events.map((e) => e.id)).toEqual(['repair', 'modSwap', 'treasure'])
    for (let s = 1; s <= 20; s++) expect(rollEvent(GameConfig.events, createRng(s))).not.toBeNull()
    expect(rollEvent([], createRng(1))).toBeNull()
  })

  it('sorteia um evento do catálogo', () => {
    const ev = { id: 'a', title: 'A', description: '', options: [opt({ kind: 'coins', amount: 1 }), opt({ kind: 'heal', amount: 1 })] }
    expect(rollEvent([ev], createRng(1))).toBe(ev)
  })
})

describe('applyEventOption', () => {
  it('coins e heal não mexem na build; heal respeita o máximo', () => {
    const run = withBuild([{ id: 'shotDamage', level: 1 }])
    expect(applyEventOption(run, opt({ kind: 'coins', amount: 10 }), {}, all, catalog, createRng(1)).coins).toBe(60)
    const hurt = { ...run, ship: { ...run.ship, hp: 1 } }
    expect(applyEventOption(hurt, opt({ kind: 'heal', amount: 99 }), {}, all, catalog, createRng(1)).ship.hp).toBe(run.ship.maxHp)
  })

  it('grant concede melhoria da categoria sem tocar na moeda', () => {
    const r = applyEventOption(withBuild([]), opt({ kind: 'grant', category: 'dash' }), {}, all, catalog, createRng(1))
    expect(r.coins).toBe(50)
    expect(r.build).toHaveLength(1)
    expect(catalog.find((u) => u.id === r.build[0].id).category).toBe('dash')
  })

  it('grantId respeita requisito e slot', () => {
    const run = withBuild([{ id: 'bounce', level: 1 }])
    expect(applyEventOption(run, opt({ kind: 'grantId', id: 'machineGun' }), {}, all, catalog, createRng(1))).toBe(run)
    expect(applyEventOption(run, opt({ kind: 'grantId', id: 'shieldBlast' }), {}, all, catalog, createRng(1))).toBe(run)
    expect(applyEventOption(run, opt({ kind: 'grantId', id: 'shotDamage' }), {}, all, catalog, createRng(1)).build).toHaveLength(2)
  })

  it('remove tira só a Modificação escolhida e o que dependia dela', () => {
    const run = withBuild([{ id: 'bounce', level: 1 }, { id: 'bounceCount', level: 2 }, { id: 'drones', level: 1 }])
    const r = applyEventOption(run, opt({ kind: 'remove' }), { removeId: 'bounce' }, all, catalog, createRng(1))
    expect(r.build).toEqual([{ id: 'drones', level: 1 }])
  })

  it('remove ignora atributo e id não instalado', () => {
    const run = withBuild([{ id: 'shotDamage', level: 1 }])
    expect(applyEventOption(run, opt({ kind: 'remove' }), { removeId: 'shotDamage' }, all, catalog, createRng(1))).toBe(run)
    expect(applyEventOption(run, opt({ kind: 'remove' }), {}, all, catalog, createRng(1))).toBe(run)
  })

  it('swapMod troca por outra Modificação do mesmo slot', () => {
    const run = withBuild([{ id: 'bounce', level: 1 }, { id: 'bounceCount', level: 1 }])
    const r = applyEventOption(run, opt({ kind: 'swapMod' }), { removeId: 'bounce' }, all, catalog, createRng(3))
    expect(r.build).toHaveLength(1)
    const u = catalog.find((c) => c.id === r.build[0].id)
    expect(u.exclusive).toBe('shot')
    expect(u.id).not.toBe('bounce')
  })

  it('swapMod sem candidato liberado deixa tudo igual', () => {
    const run = withBuild([{ id: 'bounce', level: 1 }])
    expect(applyEventOption(run, opt({ kind: 'swapMod' }), { removeId: 'bounce' }, ['bounce'], catalog, createRng(1))).toBe(run)
  })
})
