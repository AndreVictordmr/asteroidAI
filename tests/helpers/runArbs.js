import fc from 'fast-check'
import { GameConfig } from '../../src/script/core/config.js'
import { createRng } from '../../src/script/core/rng.js'
import { addOrEvolve } from '../../src/script/core/build.js'
import { startRun, enterNode, completeNode, refreshShip } from '../../src/script/core/run.js'
import { nextNodes } from '../../src/script/core/map.js'
import { modelArb, upgradeSequenceArb, CATALOG } from './buildArbs.js'

/*
 * Arbitraries e auxiliares para mapa, corrida, recompensa, loja da partida e eventos
 * (propriedades 15 e 34 a 38). Tudo aqui é determinístico: o `rng` vem de uma semente
 * que faz parte do contraexemplo, então uma falha pode ser reproduzida.
 */

export const ALL_IDS = CATALOG.map((u) => u.id)

/** Semente inteira de 32 bits sem sinal de problema para `createRng`. */
export const seedArb = fc.integer({ min: 0, max: 2 ** 31 - 1 })

/** Melhorias liberadas: todas, ou um subconjunto qualquer. */
export const unlockedArb = fc.oneof(fc.constant(ALL_IDS), fc.subarray(ALL_IDS))

/** Categorias que o efeito `grant` de evento aceita (base e subcategorias de Ajuda). */
export const CATEGORIES = ['shot', 'acceleration', 'dash', 'drones', 'sustain', 'shield']

/**
 * Cria uma build coerente aplicando ids com `addOrEvolve` (como o jogo faz): respeita
 * requisitos, slots e níveis máximos.
 * @param {import('../../src/script/core/config.js').ShipModel} model
 * @param {string[]} ids
 */
export function buildFromIds(model, ids) {
  return ids.reduce((b, id) => addOrEvolve(b, id, CATALOG, model), /** @type {any[]} */ ([]))
}

/** Modelo e build coerente (sequência de ids aplicada com `addOrEvolve`). */
export const modelBuildArb = fc.tuple(modelArb, upgradeSequenceArb).map(([model, ids]) => ({
  model,
  build: buildFromIds(model, ids),
}))

/**
 * Corrida no mapa com a build dada: nave recriada com as estatísticas da build.
 * @param {any} model
 * @param {number} seed
 * @param {any[]} build
 * @param {number} coins
 */
export function makeRun(model, seed, build, coins) {
  return refreshShip({ ...startRun(model, seed, GameConfig), build, coins })
}

/** Corrida com build coerente e moeda. */
export const runArb = fc
  .tuple(modelBuildArb, seedArb, fc.integer({ min: 0, max: 200 }))
  .map(([{ model, build }, seed, coins]) => makeRun(model, seed, build, coins))

/** Ids das Modificações instaladas. */
export function installedMods(build) {
  return build.filter((e) => CATALOG.find((u) => u.id === e.id)?.group === 'modification').map((e) => e.id)
}

/**
 * Ids que saem junto com `id` (ele mesmo e quem o exige, recursivamente). Implementação
 * independente da do jogo, para o teste não repetir o código testado.
 * @param {string} id
 */
export function dependentsClosure(id) {
  const out = new Set([id])
  let grew = true
  while (grew) {
    grew = false
    for (const u of CATALOG) {
      if (u.requires && out.has(u.requires) && !out.has(u.id)) {
        out.add(u.id)
        grew = true
      }
    }
  }
  return out
}

/**
 * Invariantes de slot e requisito de uma build (22.13, 6.17). Devolve a lista de violações
 * (vazia = build válida): no máximo uma Modificação por grupo `exclusive` (Tiro e Ajuda),
 * no máximo 1 Modificação de Impulso e 2 de Aceleração, `requires` instalado, níveis dentro do máximo.
 * @param {Array<{ id: string, level: number }>} build
 * @returns {string[]}
 */
export function slotViolations(build) {
  /** @type {string[]} */
  const bad = []
  const ids = new Set(build.map((e) => e.id))
  if (ids.size !== build.length) bad.push('id repetido')
  /** @type {Record<string, number>} */
  const groups = {}
  let dash = 0
  let accel = 0
  for (const e of build) {
    const u = CATALOG.find((c) => c.id === e.id)
    if (!u) {
      bad.push(`id desconhecido ${e.id}`)
      continue
    }
    if (e.level < 1 || e.level > u.maxLevel) bad.push(`nível fora do intervalo em ${e.id}`)
    if (u.requires && !ids.has(u.requires)) bad.push(`${e.id} sem o requisito ${u.requires}`)
    if (u.group !== 'modification') continue
    if (u.exclusive) groups[u.exclusive] = (groups[u.exclusive] ?? 0) + 1
    if (u.category === 'dash') dash++
    if (u.category === 'acceleration') accel++
  }
  for (const [g, n] of Object.entries(groups)) if (n > 1) bad.push(`slot ${g} com ${n} modificações`)
  if (dash > 1) bad.push('slot de Impulso com mais de 1 modificação')
  if (accel > 2) bad.push('slots de Aceleração com mais de 2 modificações')
  return bad
}

/**
 * Anda pelo mapa: a cada passo escolhe um nó entre os permitidos (`choices[i] % opções`), entra e
 * conclui (sem simular o combate). Para ao chegar ao fim da corrida. Devolve a corrida na tela do mapa
 * (ou `ended`).
 * @param {any} model
 * @param {number} seed
 * @param {number[]} choices
 * @param {string[]} unlocked
 */
export function walkRun(model, seed, choices, unlocked) {
  const rng = createRng(seed + 1)
  const progress = { unlockedUpgrades: unlocked }
  let run = startRun(model, seed, GameConfig)
  for (const c of choices) {
    if (run.screen !== 'map') break
    const options = run.completedNodeIds.length === 0 ? [run.map.nodes[run.map.startId]] : nextNodes(run.map, run.currentNodeId)
    if (options.length === 0) break
    run = enterNode(run, options[c % options.length].id, rng, GameConfig)
    run = completeNode(run, rng, progress, GameConfig).run
  }
  return run
}

/** Escolhas de um passeio pelo mapa. */
export const choicesArb = fc.array(fc.nat({ max: 50 }), { minLength: 0, maxLength: 12 })

/** Efeito de evento qualquer. */
export const eventEffectArb = fc.oneof(
  fc.constantFrom(...CATEGORIES).map((category) => ({ kind: 'grant', category })),
  fc.constantFrom(...ALL_IDS).map((id) => ({ kind: 'grantId', id })),
  fc.constant({ kind: 'remove' }),
  fc.constant({ kind: 'swapMod' }),
  fc.integer({ min: 0, max: 50 }).map((amount) => ({ kind: 'coins', amount })),
  fc.integer({ min: 1, max: 5 }).map((amount) => ({ kind: 'heal', amount })),
)

/** Opção de evento. */
export const eventOptionArb = fc.record({ label: fc.string({ maxLength: 12 }), effect: eventEffectArb })

/** Evento com duas ou três opções (20.1). */
export const eventDefArb = fc.record({
  id: fc.string({ minLength: 1, maxLength: 8 }),
  title: fc.string({ maxLength: 12 }),
  description: fc.string({ maxLength: 30 }),
  options: fc.array(eventOptionArb, { minLength: 2, maxLength: 3 }),
})

/** Catálogo de eventos, inclusive vazio (20.4). */
export const eventCatalogArb = fc.array(eventDefArb, { minLength: 0, maxLength: 5 })

/**
 * Configuração com mapa de formato arbitrário: camadas de 1 a 4 nós entre o início e o chefe,
 * com as camadas de loja e de mini chefe distintas e intermediárias.
 */
export const mapConfigArb = fc
  .array(fc.integer({ min: 1, max: 4 }), { minLength: 2, maxLength: 5 })
  .chain((mid) =>
    fc
      .uniqueArray(fc.integer({ min: 1, max: mid.length }), { minLength: 2, maxLength: 2 })
      .map(([shopLayer, miniBossLayer]) => ({
        ...GameConfig,
        map: {
          ...GameConfig.map,
          layerWidths: [1, ...mid, 1],
          shopLayer,
          miniBossLayer,
          difficultyByLayer: [1, ...mid.map((_, i) => /** @type {1 | 2 | 3} */ (Math.min(3, 1 + Math.floor(i / 2)))), 3],
        },
      })),
  )
