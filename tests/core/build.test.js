import { describe, it, expect } from 'vitest'
import { GameConfig } from '../../src/script/core/config.js'
import { activeCategories, addOrEvolve, computeStats, isComplete, removeUpgrade } from '../../src/script/core/build.js'

const catalog = GameConfig.upgrades.catalog
const standard = GameConfig.models[0]
const get = (id) => catalog.find((u) => u.id === id)

/** Aplica uma sequência de ids com addOrEvolve. */
const apply = (ids, model) => ids.reduce((b, id) => addOrEvolve(b, id, catalog, model), [])

describe('catálogo inicial', () => {
  it('tem pelo menos oito melhorias, com ids únicos e uma por categoria (6.3)', () => {
    expect(catalog.length).toBeGreaterThanOrEqual(8)
    expect(new Set(catalog.map((u) => u.id)).size).toBe(catalog.length)
    for (const c of ['shot', 'acceleration', 'dash', 'help']) {
      expect(catalog.some((u) => u.category === c), c).toBe(true)
    }
  })

  it('toda Ajuda tem subcategoria; há drones, sustentação e escudo (22.2)', () => {
    const help = catalog.filter((u) => u.category === 'help')
    expect(help.every((u) => u.sub)).toBe(true)
    expect(new Set(help.map((u) => u.sub))).toEqual(new Set(['drones', 'sustain', 'shield']))
  })

  it('tem o adjetivo de rebatida e a melhoria que a exige (6.8, 6.15)', () => {
    expect(get('bounce')).toMatchObject({ group: 'modification', type: 'adjective' })
    expect(get('bounceCount')).toMatchObject({ group: 'attribute', requires: 'bounce' })
  })

  it('cada item é coerente: modificação tem nível 1 e todos apontam para uma estatística', () => {
    for (const u of catalog) {
      // Modificacao de modo de tiro define valores por set, sem stat/trait/step.
      if (u.set) {
        for (const key of Object.keys(u.set)) expect(Object.keys(standard.baseStats), u.id + '.set.' + key).toContain(key)
      } else {
        expect(u.stat ?? u.trait, u.id).toBeDefined()
        expect(u.step, u.id).toBeTypeOf('number')
        expect(Object.keys(standard.baseStats)).toContain(u.stat ?? u.trait)
      }
      if (u.group === 'modification') expect(u.maxLevel).toBe(1)
      if (u.requires) expect(get(u.requires)?.group).toBe('modification')
    }
  })
})

describe('computeStats', () => {
  it('sem melhorias devolve as estatísticas do modelo', () => {
    expect(computeStats(standard, [], catalog)).toEqual(standard.baseStats)
  })

  it('soma level * step', () => {
    const stats = computeStats(standard, [{ id: 'shotDamage', level: 2 }], catalog)
    expect(stats.projectileDamage).toBe(standard.baseStats.projectileDamage + 2)
  })

  it('o adjetivo liga o comportamento e o atributo o aumenta', () => {
    const stats = computeStats(standard, apply(['bounce', 'bounceCount', 'bounceCount']), catalog)
    expect(stats.projectileBounces).toBe(3)
  })

  it('limita ao teto do modelo (6.11, 24.5)', () => {
    const stats = computeStats(standard, [{ id: 'shotDamage', level: 99 }, { id: 'fireRate', level: 99 }], catalog)
    expect(stats.projectileDamage).toBe(standard.limits.projectileDamage.max)
    expect(stats.fireInterval).toBe(standard.limits.fireInterval.min)
  })

  it('o teto vale por modelo', () => {
    const interceptor = GameConfig.models[1]
    const stats = computeStats(interceptor, [{ id: 'shotDamage', level: 99 }], catalog)
    expect(stats.projectileDamage).toBe(interceptor.limits.projectileDamage.max)
  })

  it('ignora ids desconhecidos e melhorias sem a Modificação exigida', () => {
    const stats = computeStats(standard, [{ id: 'xyz', level: 1 }, { id: 'shieldRecharge', level: 2 }], catalog)
    expect(stats).toEqual(standard.baseStats)
  })

  it('não altera o modelo nem a build', () => {
    const build = [{ id: 'shotDamage', level: 1 }]
    computeStats(standard, build, catalog)
    expect(build).toEqual([{ id: 'shotDamage', level: 1 }])
    expect(standard.baseStats.projectileDamage).toBe(1)
  })
})

describe('addOrEvolve', () => {
  it('instala no nível 1 e depois evolui o atributo', () => {
    const b1 = addOrEvolve([], 'shotDamage', catalog)
    expect(b1).toEqual([{ id: 'shotDamage', level: 1 }])
    expect(addOrEvolve(b1, 'shotDamage', catalog)).toEqual([{ id: 'shotDamage', level: 2 }])
  })

  it('Modificação instalada não evolui nem é recebida de novo (6.5, 6.17)', () => {
    const b = addOrEvolve([], 'bounce', catalog)
    expect(b).toEqual([{ id: 'bounce', level: 1 }])
    expect(addOrEvolve(b, 'bounce', catalog)).toBe(b)
  })

  it('para no maxLevel', () => {
    const u = get('multiShot')
    const b = apply(Array(u.maxLevel + 3).fill('multiShot'))
    expect(b).toEqual([{ id: 'multiShot', level: u.maxLevel }])
  })

  it('para no teto do modelo quando o modelo é informado', () => {
    // Interceptor: dano máximo 4, base 1; shotDamage tem maxLevel 5, mas só 3 níveis cabem.
    const interceptor = GameConfig.models[1]
    const b = apply(Array(5).fill('shotDamage'), interceptor)
    expect(b).toEqual([{ id: 'shotDamage', level: 3 }])
  })

  it('recusa melhoria cuja Modificação exigida não está instalada', () => {
    const b = []
    expect(addOrEvolve(b, 'bounceCount', catalog)).toBe(b)
    expect(addOrEvolve(b, 'shieldRecharge', catalog)).toBe(b)
  })

  it('recusa id desconhecido e não altera a build original', () => {
    const b = [{ id: 'shotDamage', level: 1 }]
    expect(addOrEvolve(b, 'xyz', catalog)).toBe(b)
    addOrEvolve(b, 'shotDamage', catalog)
    expect(b).toEqual([{ id: 'shotDamage', level: 1 }])
  })
})

describe('isComplete', () => {
  it('é falso para melhoria nova e verdadeiro no maxLevel', () => {
    const u = get('multiShot')
    expect(isComplete(standard, [], u, catalog)).toBe(false)
    expect(isComplete(standard, [{ id: 'multiShot', level: u.maxLevel }], u, catalog)).toBe(true)
  })

  it('é verdadeiro quando o atributo chega ao teto do modelo (6.12)', () => {
    const interceptor = GameConfig.models[1]
    const u = get('shotDamage')
    expect(isComplete(interceptor, [{ id: 'shotDamage', level: 2 }], u, catalog)).toBe(false)
    expect(isComplete(interceptor, [{ id: 'shotDamage', level: 3 }], u, catalog)).toBe(true)
  })

  it('vale também para tempos, que descem até o piso', () => {
    const u = get('dashCooldown')
    expect(isComplete(standard, [{ id: 'dashCooldown', level: 3 }], u, catalog)).toBe(false)
    expect(isComplete(standard, [{ id: 'dashCooldown', level: 4 }], u, catalog)).toBe(true)
  })

  it('Modificação instalada está completa', () => {
    expect(isComplete(standard, [{ id: 'pierce', level: 1 }], get('pierce'), catalog)).toBe(true)
  })
})

describe('activeCategories', () => {
  it('sem Ajuda instalada, só as três categorias base (22.11)', () => {
    expect(activeCategories([], catalog)).toEqual(['shot', 'acceleration', 'dash'])
  })

  it('a Modificação de Ajuda ativa a subcategoria', () => {
    expect(activeCategories(apply(['shield']), catalog)).toEqual(['shot', 'acceleration', 'dash', 'shield'])
  })

  it('cada slot guarda uma Modificação: drone bloqueia escudo, rebatedor bloqueia esfera e múltiplo', () => {
    expect(apply(['drones', 'shield']).map((e) => e.id)).toEqual(['drones'])
    expect(apply(['bounce', 'sphere', 'multiShot']).map((e) => e.id)).toEqual(['bounce'])
    expect(apply(['sustain', 'drones']).map((e) => e.id)).toEqual(['sustain'])
  })

  it('um atributo da subcategoria sozinho não a ativa', () => {
    expect(activeCategories([{ id: 'droneCount', level: 1 }], catalog)).toEqual(['shot', 'acceleration', 'dash'])
  })
})

describe('removeUpgrade', () => {
  it('remove a melhoria e as que dependem dela', () => {
    const b = apply(['shield', 'shieldRecharge', 'shieldBlast', 'shieldBlastPower', 'shotDamage'])
    expect(removeUpgrade(b, 'shield', catalog)).toEqual([{ id: 'shotDamage', level: 1 }])
    expect(removeUpgrade(b, 'shieldBlast', catalog).map((e) => e.id)).toEqual(['shield', 'shieldRecharge', 'shotDamage'])
  })

  it('id ausente deixa a build igual', () => {
    const b = apply(['shotDamage'])
    expect(removeUpgrade(b, 'bounce', catalog)).toEqual(b)
  })
})
