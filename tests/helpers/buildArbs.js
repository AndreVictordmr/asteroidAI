import fc from 'fast-check'
import { GameConfig } from '../../src/script/core/config.js'

/*
 * Arbitraries de modelos de nave e de build (melhorias de partida).
 */

export const CATALOG = GameConfig.upgrades.catalog
export const MODELS = GameConfig.models

/** Um dos modelos do catalogo (padrao, interceptor, bulwark). */
export const modelArb = fc.constantFrom(...MODELS)

/** Id de uma melhoria do catalogo. */
export const upgradeIdArb = fc.constantFrom(...CATALOG.map((u) => u.id))

/**
 * Build arbitraria: ids sem repeticao, nivel de 1 ate o maxLevel da melhoria
 * (Modificacoes tem nivel 1). Pode incluir melhorias cujo `requires` nao esta
 * instalado, para testar que elas sao ignoradas.
 */
export const buildArb = fc
  .uniqueArray(fc.constantFrom(...CATALOG), { selector: (u) => u.id, maxLength: CATALOG.length })
  .chain((ups) =>
    fc.tuple(...ups.map((u) => fc.integer({ min: 1, max: u.maxLevel }).map((level) => ({ id: u.id, level })))),
  )

/**
 * Build coerente: toda melhoria com `requires` vem depois da Modificacao exigida
 * (o que acontece no jogo, onde `addOrEvolve` recusa o contrario).
 */
export const validBuildArb = buildArb.map((build) => {
  const ids = new Set(build.map((e) => e.id))
  return build.filter((e) => {
    const req = CATALOG.find((u) => u.id === e.id)?.requires
    return !req || ids.has(req)
  })
})

/** Sequencia de ids a aplicar com `addOrEvolve`, na ordem sorteada. */
export const upgradeSequenceArb = fc.array(upgradeIdArb, { minLength: 0, maxLength: 40 })
