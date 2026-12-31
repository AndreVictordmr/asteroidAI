import fc from 'fast-check'
import { upgradeIdArb } from './buildArbs.js'

/*
 * Arbitraries para as modificações de escudo e de Impulso, e para a corrida de conquistas.
 * As sequências são enviesadas para os ids que interessam, senão o fast-check demoraria a
 * sortear dois itens excludentes na mesma sequência (o catálogo tem 32 itens).
 */

/** Ids do grupo do escudo (base, opções excludentes e atributos). */
export const SHIELD_IDS = ['shield', 'shieldBlast', 'shieldReflect', 'shieldPhase', 'shieldPhaseTime', 'shieldRecharge', 'shieldBlastPower']

/** Ids do Impulso (modificações excludentes e atributos). */
export const DASH_IDS = ['dashDamage', 'dashGhost', 'dashDamagePower', 'dashDistance', 'dashCooldown']

/** Sequência de ids a aplicar com `addOrEvolve`, com muitos ids do escudo e algum ruído do catálogo. */
export const shieldSequenceArb = fc.array(
  fc.oneof({ weight: 4, arbitrary: fc.constantFrom(...SHIELD_IDS) }, { weight: 1, arbitrary: upgradeIdArb }),
  { minLength: 0, maxLength: 30 },
)

/** Sequência de ids a aplicar com `addOrEvolve`, com muitos ids do Impulso e algum ruído do catálogo. */
export const dashSequenceArb = fc.array(
  fc.oneof({ weight: 4, arbitrary: fc.constantFrom(...DASH_IDS) }, { weight: 1, arbitrary: upgradeIdArb }),
  { minLength: 0, maxLength: 30 },
)

const count = fc.integer({ min: 0, max: 1_000_000 })

/** Contagem de destruições de uma corrida (`RunStats`). */
export const runStatsArb = fc.record({ asteroids: count, enemies: count, miniBosses: fc.integer({ min: 0, max: 10 }), bosses: fc.integer({ min: 0, max: 10 }) })

/** Resumo de fim de corrida (`finishRun`). */
export const summaryArb = fc.record({ nodesCompleted: fc.integer({ min: 0, max: 100 }), score: count, victory: fc.boolean() })
