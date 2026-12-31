import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { GameConfig } from '../../src/script/core/config.js'
import { createShip } from '../../src/script/core/models.js'
import { computeStats, addOrEvolve, isComplete } from '../../src/script/core/build.js'
import { CATALOG, MODELS, modelArb, buildArb, validBuildArb, upgradeSequenceArb } from '../helpers/buildArbs.js'

/*
 * Propriedades 10, 16, 17 e 39: modelos de nave, estatisticas calculadas e build.
 * Sorteio: nao ha `rng` aqui. O fast-check imprime a semente (`seed`) e o contraexemplo
 * quando um teste falha; use `fc.assert(..., { seed, path })` para reproduzir.
 */

const standard = MODELS[0]
const byId = (id) => CATALOG.find((u) => u.id === id)

/**
 * Oraculo independente de `computeStats`: base + soma de nivel * step das melhorias com
 * requisito satisfeito, e depois piso e teto de `model.limits` so nas estatisticas que existem.
 */
function limitDelta(build, key) {
  return build.reduce((sum, e) => sum + (byId(e.id).limitDelta?.[key] ?? 0), 0)
}

function expectedStats(model, build) {
  const s = { ...model.baseStats }
  const ok = build.filter((e) => {
    const u = byId(e.id)
    return u && !(u.requires && !build.some((x) => x.id === u.requires))
  })
  // Ordem: base, set, soma dos step, teto e piso com limitDelta.
  for (const e of ok) Object.assign(s, byId(e.id).set)
  for (const e of ok) {
    const u = byId(e.id)
    const key = u.stat ?? u.trait
    if (key) s[key] = (s[key] ?? 0) + e.level * (u.step ?? 0)
  }
  for (const [k, lim] of Object.entries(model.limits)) {
    if (s[k] === undefined) continue
    const d = limitDelta(ok, k)
    if (lim.max !== undefined) s[k] = Math.min(s[k], lim.max + d)
    if (lim.min !== undefined) s[k] = Math.max(s[k], lim.min + d)
  }
  return s
}

describe('Propriedades: modelos de nave e build', () => {
  it('Property 10: pontos de vida iniciais', () => {
    // Feature: asteroidV0.1, Property 10: Para qualquer modelo de nave, os Pontos_de_Vida da nave ao
    // iniciar a partida sao iguais a baseHp do modelo (mais o bonusHp da build, vazio no inicio) e hp == maxHp.
    // Valida: Requisitos 4.1, 24.2
    // Garante: toda partida comeca com a vida do modelo escolhido, cheia, e nunca acima do maximo.
    fc.assert(
      fc.property(modelArb, validBuildArb, (model, build) => {
        // Partida nova: build vazia, vida = baseHp do modelo.
        const fresh = createShip(model, GameConfig)
        expect(fresh.hp).toBe(model.baseHp + (model.baseStats.bonusHp ?? 0))
        expect(fresh.hp).toBe(model.baseHp)
        expect(fresh.hp).toBe(fresh.maxHp)

        // Com uma build qualquer: hp = maxHp = baseHp + bonusHp, e 0 < hp <= maxHp.
        const ship = createShip(model, GameConfig, build)
        const expected = model.baseHp + (ship.stats.bonusHp ?? 0)
        expect(ship.hp).toBe(expected)
        expect(ship.maxHp).toBe(expected)
        expect(ship.hp).toBeLessThanOrEqual(ship.maxHp)
        expect(ship.hp).toBeGreaterThan(0)
      }),
      { numRuns: 200 },
    )
  })

  it('Property 16: estatisticas calculadas e teto', () => {
    // Feature: asteroidV0.1, Property 16: Para qualquer modelo e build, computeStats e igual a baseStats
    // mais a soma de level * step de cada entrada, limitada a model.limits. Aplicar a mesma melhoria k
    // vezes soma k vezes o seu step ate o limite, e nenhum atributo passa do limite.
    // Valida: Requisitos 6.4, 6.11, 6.12, 24.5
    // Garante: as estatisticas dependem so do modelo e da build (nao se acumulam por fora) e respeitam o teto.
    fc.assert(
      fc.property(modelArb, buildArb, upgradeSequenceArb, fc.integer({ min: 1, max: 8 }), (model, build, seq, k) => {
        // 1) Formula: computeStats == oraculo (inclui ignorar melhorias sem o requisito).
        const stats = computeStats(model, build, CATALOG)
        expect(stats).toEqual(expectedStats(model, build))

        // 2) Teto e piso: nenhuma estatistica limitada sai de [min, max].
        for (const [key, lim] of Object.entries(model.limits)) {
          if (stats[key] === undefined) continue
          const d = limitDelta(build.filter((e) => !byId(e.id).requires || build.some((x) => x.id === byId(e.id).requires)), key)
          if (lim.max !== undefined) expect(stats[key]).toBeLessThanOrEqual(lim.max + d)
          if (lim.min !== undefined) expect(stats[key]).toBeGreaterThanOrEqual(lim.min + d)
        }

        // 3) Aplicar a mesma melhoria de atributo k vezes soma min(k, maxLevel) * step (antes do limite).
        for (const u of CATALOG.filter((x) => x.group === 'attribute')) {
          let b = u.requires ? [{ id: u.requires, level: 1 }] : []
          for (let i = 0; i < k; i++) b = addOrEvolve(b, u.id, CATALOG)
          expect(b.find((e) => e.id === u.id)?.level).toBe(Math.min(k, u.maxLevel))
          expect(computeStats(model, b, CATALOG)).toEqual(expectedStats(model, b))
        }

        // 4) Sequencia qualquer com o modelo (ativa a recusa por teto): niveis validos,
        // Modificacao sem duplicar e estatisticas dentro do limite a cada passo.
        let b = []
        for (const id of seq) {
          const u = byId(id)
          const next = addOrEvolve(b, id, CATALOG, model)
          if (u.group === 'modification' && b.some((e) => e.id === id)) expect(next).toBe(b)
          if (isComplete(model, b, u, CATALOG) && b.some((e) => e.id === id)) expect(next).toBe(b)
          b = next
          for (const e of b) {
            expect(e.level).toBeGreaterThanOrEqual(1)
            expect(e.level).toBeLessThanOrEqual(byId(e.id).maxLevel)
          }
          expect(new Set(b.map((e) => e.id)).size).toBe(b.length)
          expect(computeStats(model, b, CATALOG)).toEqual(expectedStats(model, b))
        }
      }),
      { numRuns: 100 },
    )
  })

  it('Property 17: reset da build entre partidas', () => {
    // Feature: asteroidV0.1, Property 17: Para qualquer build da partida anterior, uma nova partida do
    // mesmo modelo inicia com build vazia, moeda zero e estatisticas iguais as de uma partida criada do zero.
    // Valida: Requisito 6.6
    // Garante: nada da build anterior vaza para a nave nova. (Moeda e build vivem no RunState, da tarefa 9;
    // aqui a nave nova nao herda estatisticas, vida nem recargas e a build antiga nao e alterada.)
    fc.assert(
      fc.property(modelArb, validBuildArb, (model, previousBuild) => {
        const frozen = JSON.stringify(previousBuild)
        const previous = createShip(model, GameConfig, previousBuild)
        const fresh = createShip(model, GameConfig)
        const baseline = createShip(model, GameConfig, [])

        expect(fresh).toEqual(baseline)
        expect(fresh.stats).toEqual(computeStats(model, [], CATALOG))
        expect(fresh.stats).toEqual(model.baseStats)
        expect(fresh.hp).toBe(model.baseHp)
        expect([fresh.fireCooldown, fresh.dashTimer, fresh.dashCooldown, fresh.shieldCooldown]).toEqual([0, 0, 0, 0])
        // Criar a nave da partida anterior nao mudou a build recebida, e a nova nao e a mesma nave.
        expect(JSON.stringify(previousBuild)).toBe(frozen)
        expect(fresh).not.toBe(previous)
      }),
      { numRuns: 100 },
    )
  })

  it('Property 39: modelos de nave', () => {
    // Feature: asteroidV0.1, Property 39: Para qualquer modelo do catalogo diferente do padrao, existe pelo
    // menos um atributo melhor e pelo menos um pior que no modelo padrao. O modelo padrao tem o menor preco
    // (zero). Para qualquer modelo e build, computeStats respeita model.limits.
    // Valida: Requisitos 24.1, 24.3, 24.5
    // Garante: cada modelo extra troca algo por algo e o teto do modelo vale com qualquer build.
    const lowerIsBetter = ['friction', 'fireInterval', 'dashCooldownTime']
    fc.assert(
      fc.property(modelArb, buildArb, (model, build) => {
        // O padrao e o unico gratis e o mais barato.
        expect(standard.id).toBe('standard')
        expect(standard.price).toBe(0)
        expect(MODELS.filter((m) => m.price === 0).map((m) => m.id)).toEqual(['standard'])
        expect(MODELS).toHaveLength(3)

        if (model.id !== 'standard') {
          expect(model.price).toBeGreaterThan(standard.price)
          const better = []
          const worse = []
          for (const key of Object.keys(standard.baseStats)) {
            const sign = lowerIsBetter.includes(key) ? -1 : 1
            const d = (model.baseStats[key] - standard.baseStats[key]) * sign
            if (d > 0) better.push(key)
            if (d < 0) worse.push(key)
          }
          if (model.baseHp > standard.baseHp) better.push('baseHp')
          if (model.baseHp < standard.baseHp) worse.push('baseHp')
          for (const [key, lim] of Object.entries(model.limits)) {
            const ref = standard.limits[key]
            if (lim.max !== undefined && ref?.max !== undefined) {
              if (lim.max > ref.max) better.push(`teto ${key}`)
              if (lim.max < ref.max) worse.push(`teto ${key}`)
            }
            if (lim.min !== undefined && ref?.min !== undefined) {
              if (lim.min < ref.min) better.push(`piso ${key}`)
              if (lim.min > ref.min) worse.push(`piso ${key}`)
            }
          }
          expect(better.length).toBeGreaterThan(0)
          expect(worse.length).toBeGreaterThan(0)
        }

        // Teto: a build qualquer nunca passa do limite do modelo.
        const stats = computeStats(model, build, CATALOG)
        const active = build.filter((e) => !byId(e.id).requires || build.some((x) => x.id === byId(e.id).requires))
        for (const [key, lim] of Object.entries(model.limits)) {
          if (stats[key] === undefined) continue
          const d = limitDelta(active, key)
          if (lim.max !== undefined) expect(stats[key]).toBeLessThanOrEqual(lim.max + d)
          if (lim.min !== undefined) expect(stats[key]).toBeGreaterThanOrEqual(lim.min + d)
        }
      }),
      { numRuns: 200 },
    )
  })
})
