import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { GameConfig } from '../../src/script/core/config.js'
import { createRng } from '../../src/script/core/rng.js'
import { applyEventOption, rollEvent } from '../../src/script/core/events.js'
import { CATALOG } from '../helpers/buildArbs.js'
import { ALL_IDS, CATEGORIES, installedMods, runArb, seedArb, unlockedArb } from '../helpers/runArbs.js'

/*
 * Propriedades dos eventos com preço (`cost`) e do sorteio que evita evento inútil.
 * Complementam events.properties.test.js (Property 38, que usa opções sem preço).
 */

/** Efeito de evento qualquer, inclusive `none` e `treasure`. */
const effectArb = fc.oneof(
  fc.constantFrom(...CATEGORIES).map((category) => ({ kind: 'grant', category })),
  fc.constantFrom(...ALL_IDS).map((id) => ({ kind: 'grantId', id })),
  fc.constant({ kind: 'remove' }),
  fc.constant({ kind: 'swapMod' }),
  fc.integer({ min: 1, max: 50 }).map((amount) => ({ kind: 'coins', amount })),
  fc.integer({ min: 1, max: 5 }).map((amount) => ({ kind: 'heal', amount })),
  fc.constant({ kind: 'none' }),
  fc.constant({ kind: 'treasure', count: 3 }),
)

/** Opção com preço opcional (0 a 100). */
const optionArb = fc.record({ label: fc.constant('x'), cost: fc.integer({ min: 0, max: 100 }), effect: effectArb })

/** Corrida com a vida atual sorteada, para a cura ter ou não o que curar. */
const runHpArb = fc.tuple(runArb, fc.double({ min: 0, max: 1, noNaN: true })).map(([run, f]) => {
  const hp = Math.max(1, Math.round(f * run.ship.maxHp))
  return { ...run, ship: { ...run.ship, hp } }
})

/** Definição independente de "opção útil" (não repete o código testado). */
function useful(run, opt) {
  const k = opt.effect.kind
  if (k === 'none') return false
  if (k === 'heal') return run.ship.hp < run.ship.maxHp
  if (k === 'swapMod' || k === 'remove') return installedMods(run.build).length > 0
  return true
}

describe('Propriedades de eventos com preço', () => {
  // Garante: com qualquer opção e preço, a moeda nunca fica negativa; sem moeda para o preço, nada muda;
  // com moeda, o preço é descontado se e somente se a opção mudou o estado (comparado com a mesma opção
  // sem preço, mesma semente). Opção que não muda nada não cobra. A cura com vida cheia fica de fora
  // (ver o teste `it.fails` abaixo). Moeda com quantidade 0 também fica de fora, pelo mesmo motivo.
  it('applyEventOption nunca deixa coins negativo e só cobra quando o estado muda', () => {
    // Feature: asteroidV0.1, Property 52: applyEventOption nunca deixa coins negativo e só cobra o preço quando o estado muda (valida 20.2, 20.5)
    fc.assert(
      fc.property(runHpArb, optionArb, unlockedArb, fc.boolean(), fc.nat({ max: 30 }), fc.constantFrom(...ALL_IDS), seedArb, (run, opt, unlocked, useInstalled, idx, anyId, seed) => {
        fc.pre(!(opt.effect.kind === 'heal' && run.ship.hp >= run.ship.maxHp))
        const mods = installedMods(run.build)
        const choice = { removeId: useInstalled && mods.length > 0 ? mods[idx % mods.length] : anyId }
        const apply = (o) => applyEventOption(run, o, choice, unlocked, CATALOG, createRng(seed))
        const res = apply(opt)
        expect(res.coins).toBeGreaterThanOrEqual(0)
        if (opt.cost > run.coins) {
          expect(res).toBe(run)
          return
        }
        const free = apply({ ...opt, cost: 0 })
        const changed = JSON.stringify(free) !== JSON.stringify(run)
        if (!changed) {
          expect(res.coins).toBe(run.coins)
          expect(JSON.stringify(res)).toBe(JSON.stringify(run))
        } else {
          expect(res.coins).toBe(free.coins - opt.cost)
          expect(JSON.stringify({ ...res, coins: 0 })).toBe(JSON.stringify({ ...free, coins: 0 }))
        }
      }),
      { numRuns: 200 },
    )
  })

  // Garante: dado um catálogo e uma corrida, se algum evento do catálogo tem opção útil, o sorteado também
  // tem. Sem nenhum útil, devolve algum evento do catálogo (nunca nulo com catálogo não vazio).
  it('rollEvent com run nunca devolve evento sem opção útil se existir outro', () => {
    // Feature: asteroidV0.1, Property 53: rollEvent com run nunca devolve evento sem opção útil se existir outro (valida 20.1)
    const eventArb = fc.record({
      id: fc.string({ minLength: 1, maxLength: 6 }),
      title: fc.constant('t'),
      description: fc.constant('d'),
      options: fc.array(optionArb, { minLength: 2, maxLength: 3 }),
    })
    fc.assert(
      fc.property(fc.array(eventArb, { minLength: 1, maxLength: 6 }), runHpArb, seedArb, (events, run, seed) => {
        const ev = rollEvent(events, createRng(seed), run, CATALOG)
        expect(events).toContain(ev)
        if (events.some((e) => e.options.some((o) => useful(run, o)))) expect(ev.options.some((o) => useful(run, o))).toBe(true)
      }),
      { numRuns: 200 },
    )
  })

  it('o catálogo real: com qualquer corrida o sorteio tem opção útil', () => {
    fc.assert(
      fc.property(runHpArb, seedArb, (run, seed) => {
        const ev = rollEvent(GameConfig.events, createRng(seed), run, CATALOG)
        expect(ev.options.some((o) => useful(run, o))).toBe(true)
      }),
      { numRuns: 100 },
    )
  })

  // BUG CONHECIDO (relatado, não corrigido: src/ é fora do escopo dos testes). `applyEffect` devolve um
  // objeto novo no efeito `heal` mesmo com a vida cheia, então `out !== run` e o preço é cobrado sem efeito.
  // A tela evita o caso (canUse), mas o núcleo cobra. Quando for corrigido, este teste passa a falhar:
  // troque `it.fails` por `it`.
  it('cura com vida cheia não deveria cobrar', () => {
    const run = { ...fc.sample(runArb, 1)[0], coins: 100 }
    const full = { ...run, ship: { ...run.ship, hp: run.ship.maxHp } }
    const out = applyEventOption(full, { label: 'x', cost: 30, effect: { kind: 'heal', amount: 2 } }, {}, ALL_IDS, CATALOG, createRng(1))
    expect(out.coins).toBe(100)
  })
})
