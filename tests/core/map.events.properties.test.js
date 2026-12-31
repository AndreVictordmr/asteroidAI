import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { createRng } from '../../src/script/core/rng.js'
import { generateMap } from '../../src/script/core/map.js'
import { mapConfigArb, seedArb } from '../helpers/runArbs.js'

describe('Propriedade de mapa: eventos', () => {
  // Garante: em mapas de qualquer formato (1 a 4 nós por camada) e qualquer chance de evento (de 0 a 1, com
  // os extremos), nenhum nó de evento leva direto a outro nó de evento. Com eventChance 1 o gerador sortearia
  // eventos em toda camada comum, então o caso extremo exercita a correção do gerador.
  it('nenhuma ligação evento → evento', () => {
    // Feature: asteroidV0.1, Property 54: nenhuma ligação evento→evento em mapas gerados com larguras de camada arbitrárias (valida 18.1, 20)
    fc.assert(
      fc.property(
        mapConfigArb,
        fc.oneof(fc.constantFrom(0, 1), fc.double({ min: 0, max: 1, noNaN: true })),
        fc.double({ min: 0, max: 1, noNaN: true }),
        seedArb,
        (base, eventChance, extraLinkChance, seed) => {
          const cfg = { ...base, map: { ...base.map, eventChance, extraLinkChance } }
          const map = generateMap(cfg, createRng(seed))
          for (const n of map.nodes) {
            if (n.kind !== 'event') continue
            for (const id of n.next) expect(map.nodes[id].kind).not.toBe('event')
          }
        },
      ),
      { numRuns: 300 },
    )
  })
})
