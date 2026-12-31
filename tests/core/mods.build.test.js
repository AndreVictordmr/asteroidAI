import { describe, it, expect } from 'vitest'
import { GameConfig } from '../../src/script/core/config.js'
import { addOrEvolve, canGrant, computeStats, isExclusiveBlocked, removeUpgrade } from '../../src/script/core/build.js'
import { applyEventOption } from '../../src/script/core/events.js'
import { startRun } from '../../src/script/core/run.js'
import { createRng } from '../../src/script/core/rng.js'

const catalog = GameConfig.upgrades.catalog
const standard = GameConfig.models[0]
const get = (id) => catalog.find((u) => u.id === id)
const apply = (ids) => ids.reduce((b, id) => addOrEvolve(b, id, catalog, standard), [])
const ids = (b) => b.map((e) => e.id)

describe('escudo: opções excludentes (22.16)', () => {
  it('dano, refletor e dimensão compartilham o grupo shieldMode e exigem o escudo', () => {
    for (const id of ['shieldBlast', 'shieldReflect', 'shieldPhase']) {
      expect(get(id).exclusive).toBe('shieldMode')
      expect(get(id).requires).toBe('shield')
    }
    expect(get('shield').exclusive).toBe('help')
  })

  it('só uma opção de escudo entra na build', () => {
    expect(ids(apply(['shield', 'shieldReflect', 'shieldBlast', 'shieldPhase']))).toEqual(['shield', 'shieldReflect'])
    expect(ids(apply(['shield', 'shieldPhase', 'shieldReflect']))).toEqual(['shield', 'shieldPhase'])
  })

  it('a opção bloqueada não é concedível (recompensa e loja usam canGrant)', () => {
    const b = apply(['shield', 'shieldPhase'])
    expect(isExclusiveBlocked(b, get('shieldBlast'), catalog)).toBe(true)
    expect(canGrant(b, get('shieldBlast'), catalog, standard)).toBe(false)
    expect(canGrant(apply(['shield']), get('shieldBlast'), catalog, standard)).toBe(true)
  })

  it('sem o escudo, nenhuma opção entra', () => {
    expect(apply(['shieldPhase'])).toEqual([])
  })

  it('shieldPhase define o tempo e o atributo soma por nível até o teto', () => {
    expect(computeStats(standard, apply(['shield', 'shieldPhase']), catalog).shieldPhaseTime).toBe(1.5)
    const b = apply(['shield', 'shieldPhase', 'shieldPhaseTime', 'shieldPhaseTime', 'shieldPhaseTime', 'shieldPhaseTime'])
    expect(b.find((e) => e.id === 'shieldPhaseTime').level).toBe(3)
    expect(computeStats(standard, b, catalog).shieldPhaseTime).toBe(3)
  })

  it('shieldPhaseTime só entra com shieldPhase instalado', () => {
    expect(apply(['shield', 'shieldPhaseTime'])).toEqual(apply(['shield']))
  })

  it('remover o escudo leva junto a opção e o atributo dela', () => {
    const b = apply(['shield', 'shieldPhase', 'shieldPhaseTime', 'shotDamage'])
    expect(removeUpgrade(b, 'shield', catalog)).toEqual([{ id: 'shotDamage', level: 1 }])
    expect(ids(removeUpgrade(b, 'shieldPhase', catalog))).toEqual(['shield', 'shotDamage'])
  })
})

describe('troca de modificação com escudo (swapMod)', () => {
  const run0 = startRun(standard, 1, GameConfig)
  const swap = { label: 'x', effect: { kind: 'swapMod' } }
  const all = catalog.map((u) => u.id)

  it('trocar o escudo não deixa opção órfã', () => {
    const run = { ...run0, build: apply(['shield', 'shieldPhase', 'shieldPhaseTime', 'shieldRecharge']) }
    const out = applyEventOption(run, swap, { removeId: 'shield' }, all, catalog, createRng(3))
    expect(ids(out.build)).toHaveLength(1)
    expect(['drones', 'guardDrone', 'sustain']).toContain(out.build[0].id)
  })

  it('trocar a opção do escudo escolhe outra opção e mantém o escudo', () => {
    const run = { ...run0, build: apply(['shield', 'shieldPhase', 'shieldPhaseTime']) }
    const out = applyEventOption(run, swap, { removeId: 'shieldPhase' }, all, catalog, createRng(3))
    expect(ids(out.build)).toContain('shield')
    expect(ids(out.build).filter((id) => ['shieldReflect', 'shieldBlast'].includes(id))).toHaveLength(1)
    expect(ids(out.build)).not.toContain('shieldPhaseTime')
  })
})

describe('Impulso: slot único (22.17)', () => {
  it('dashDamage e dashGhost são excludentes (grupo dash)', () => {
    expect(get('dashDamage').exclusive).toBe('dash')
    expect(get('dashGhost').exclusive).toBe('dash')
    expect(ids(apply(['dashDamage', 'dashGhost']))).toEqual(['dashDamage'])
    expect(ids(apply(['dashGhost', 'dashDamage']))).toEqual(['dashGhost'])
  })

  it('dashDamagePower exige dashDamage e soma dano até o teto', () => {
    expect(apply(['dashDamagePower'])).toEqual([])
    expect(apply(['dashGhost', 'dashDamagePower'])).toEqual(apply(['dashGhost']))
    expect(computeStats(standard, apply(['dashDamage']), catalog).dashContactDamage).toBe(1)
    const b = apply(['dashDamage', 'dashDamagePower', 'dashDamagePower', 'dashDamagePower', 'dashDamagePower'])
    expect(computeStats(standard, b, catalog).dashContactDamage).toBe(4)
  })

  it('dashGhost liga a flag', () => {
    expect(computeStats(standard, apply(['dashGhost']), catalog).dashGhost).toBe(1)
    expect(computeStats(standard, [], catalog).dashGhost).toBe(0)
  })
})