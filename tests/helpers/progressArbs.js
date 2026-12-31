import fc from 'fast-check'
import { GameConfig } from '../../src/script/core/config.js'

/** Ids dos catálogos usados para gerar progresso válido. */
export const UPGRADE_IDS = GameConfig.upgrades.catalog.map((u) => u.id)
export const MODEL_IDS = GameConfig.models.map((m) => m.id)
export const STANDARD_ID = MODEL_IDS[0]
export const ACHIEVEMENT_IDS = GameConfig.achievements.map((a) => a.id)
/** Ids que podem estar em shopUnlocked (melhorias e modelos). */
export const SHOP_IDS = [...UPGRADE_IDS, ...MODEL_IDS]

/** Inteiro >= 0 nos limites (zero, grande) e no meio. */
export const nonNegIntArb = fc.oneof(
  fc.constantFrom(0, 1, Number.MAX_SAFE_INTEGER),
  fc.integer({ min: 0, max: 100000 }),
)

/** Dados_de_Progresso válidos: ids sem repetição e 'standard' sempre liberado. */
export const progressArb = fc.record({
  version: fc.constant(/** @type {2} */ (2)),
  balance: nonNegIntArb,
  unlockedUpgrades: fc.oneof(fc.constant(UPGRADE_IDS), fc.constant([]), fc.subarray(UPGRADE_IDS)),
  unlockedModels: fc.subarray(MODEL_IDS.slice(1)).map((rest) => [STANDARD_ID, ...rest]),
  highScore: nonNegIntArb,
  stats: fc.record({
    runsPlayed: nonNegIntArb,
    runsWon: nonNegIntArb,
    asteroids: nonNegIntArb,
    enemies: nonNegIntArb,
    miniBosses: nonNegIntArb,
    bosses: nonNegIntArb,
    nodesCompleted: nonNegIntArb,
    bestScore: nonNegIntArb,
  }),
  achievements: fc.subarray(ACHIEVEMENT_IDS),
  shopUnlocked: fc.subarray(SHOP_IDS),
})

/** Texto qualquer (inclui JSON bem formado de outro tipo e lixo). */
export const garbageTextArb = fc.oneof(
  fc.string({ maxLength: 60 }),
  fc.json(),
  fc.constantFrom('', '{', 'null', '[]', '42', '"x"', '{"version":1}'),
)

/**
 * Corrompe um progresso válido em um único campo. Devolve o objeto ruim e o `field` esperado.
 * @type {import('fast-check').Arbitrary<{ bad: any, field: string }>}
 */
export const corruptionArb = progressArb.chain((p) => {
  const base = { ...p }
  const without = (/** @type {string} */ f) => {
    const o = { ...base }
    delete o[f]
    return { bad: o, field: f }
  }
  const withValue = (/** @type {string} */ f, /** @type {any} */ v) => ({ bad: { ...base, [f]: v }, field: f })
  return fc.oneof(
    fc.constantFrom('version', 'balance', 'unlockedUpgrades', 'unlockedModels', 'highScore').map(without),
    fc.constantFrom('balance', 'highScore').chain((f) =>
      fc.oneof(
        fc.integer({ min: -100000, max: -1 }),
        fc.double({ min: 0.1, max: 1000, noInteger: true, noNaN: true }),
        fc.constantFrom('10', null, true, [], {}),
      ).map((v) => withValue(f, v)),
    ),
    fc.integer({ min: -5, max: 50 }).filter((v) => v !== 2).map((v) => withValue('version', v)),
    fc.constantFrom('unlockedUpgrades', 'unlockedModels').chain((f) =>
      fc.constantFrom('naoExiste', '', 'x-1').map((id) => withValue(f, [...base[f], id])),
    ),
    fc.constantFrom('unlockedUpgrades', 'unlockedModels').chain((f) =>
      fc.constantFrom('texto', 7, null, {}).map((v) => withValue(f, v)),
    ),
    fc.constant(withValue('unlockedModels', [])),
    fc.constantFrom('achievements', 'shopUnlocked').chain((f) =>
      fc.constantFrom('naoExiste', '', 7, null, 'texto').map((v) => withValue(f, [v])),
    ),
    fc.constantFrom('stats', 'achievements', 'shopUnlocked').chain((f) => fc.constantFrom('x', 3, null, true).map((v) => withValue(f, v))),
    fc.constantFrom(...Object.keys(base.stats)).chain((k) =>
      fc.constantFrom(-1, 1.5, '3', null).map((v) => ({ bad: { ...base, stats: { ...base.stats, [k]: v } }, field: 'stats' })),
    ),
    fc.constantFrom(...Object.keys(base.stats)).map((k) => {
      const s = { ...base.stats }
      delete s[k]
      return { bad: { ...base, stats: s }, field: 'stats' }
    }),
    fc.constant(withValue('achievements', [ACHIEVEMENT_IDS[0], ACHIEVEMENT_IDS[0]])),
    fc.constant(withValue('unlockedUpgrades', [UPGRADE_IDS[0], UPGRADE_IDS[0]])),
  )
})