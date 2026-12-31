import { GameConfig } from './config.js'
import { addOrEvolve, canGrant, removeUpgrade } from './build.js'
import { getModel } from './models.js'
import { refreshShip } from './run.js'

/**
 * Eventos do mapa (20). O catálogo é dado de configuração (`GameConfig.events`): acrescentar um
 * evento não exige mudar a lógica. Catálogo vazio é válido (20.4).
 *
 * @typedef {import('./config.js').EventDef} EventDef
 * @typedef {import('./config.js').EventOption} EventOption
 * @typedef {import('./run.js').RunState} RunState
 * @typedef {import('./config.js').BuildUpgrade} BuildUpgrade
 */

/**
 * Sorteia um evento do catálogo (20.1). Devolve `null` se o catálogo está vazio (20.4).
 * Com un, só sorteia eventos que têm alguma opção útil (cura com vida faltando, troca com Modificação instalada).
 * @param {EventDef[]} catalog
 * @param {import('./rng.js').Rng} rng
 * @param {RunState} [run]
 * @param {BuildUpgrade[]} [upgrades]
 * @returns {EventDef | null}
 */
export function rollEvent(catalog, rng, run, upgrades = GameConfig.upgrades.catalog) {
  if (catalog.length === 0) return null
  // Evento só entra no sorteio se alguma opção pode ter efeito agora (nunca "nada acontece").
  const usable = run ? catalog.filter((ev) => ev.options.some((o) => canUse(run, o, upgrades))) : catalog
  const pool = usable.length > 0 ? usable : catalog
  return pool[Math.min(pool.length - 1, Math.floor(rng.next() * pool.length))]
}

/**
 * Uma opção tem efeito possível agora: cura só com vida faltando, troca e remoção só com Modificação
 * instalada, melhorias sempre. "Nenhum efeito" não conta.
 * @param {RunState} run
 * @param {EventOption} opt
 * @param {BuildUpgrade[]} upgrades
 * @returns {boolean}
 */
function canUse(run, opt, upgrades) {
  const fx = opt.effect
  if (fx.kind === 'none') return false
  if (fx.kind === 'heal') return run.ship.hp < run.ship.maxHp
  if (fx.kind === 'swapMod' || fx.kind === 'remove') {
    return run.build.some((e) => upgrades.find((u) => u.id === e.id)?.group === 'modification')
  }
  return true
}

/**
 * Sorteia até `count` melhorias diferentes para o baú do tesouro: liberadas e que a build aceita
 * (slot livre, requisito cumprido). Menos que `count` só se não houver candidatos suficientes.
 * @param {RunState} run
 * @param {string[]} unlocked
 * @param {BuildUpgrade[]} catalog
 * @param {import('./rng.js').Rng} rng
 * @param {number} [count]
 * @returns {BuildUpgrade[]}
 */
export function rollTreasure(run, unlocked, catalog, rng, count = 3) {
  const model = getModel(run.modelId, GameConfig)
  const pool = catalog.filter((u) => unlocked.includes(u.id) && canGrant(run.build, u, catalog, model))
  const picked = []
  while (picked.length < count && pool.length > 0) {
    picked.push(pool.splice(Math.min(pool.length - 1, Math.floor(rng.next() * pool.length)), 1)[0])
  }
  return picked
}

/**
 * Sorteio uniforme.
 * @template T
 * @param {T[]} list Não vazia.
 * @param {import('./rng.js').Rng} rng
 * @returns {T}
 */
function pickOne(list, rng) {
  return list[Math.min(list.length - 1, Math.floor(rng.next() * list.length))]
}

/**
 * Aplica a opção escolhida sem custo de moeda (20.2). Só `remove` e `swapMod` mudam Modificações
 * instaladas, e só a indicada em `choice.removeId` (20.5, 6.17). Entradas inválidas (id que não é
 * Modificação instalada, sem candidato de troca) deixam o estado igual.
 * - `grant`: uma melhoria liberada da categoria, sorteada entre as que podem ser concedidas.
 * - `grantId`: a melhoria indicada, se puder ser concedida (não exige estar liberada).
 * - `remove`: remove a Modificação e as melhorias que dependiam dela.
 * - `swapMod`: troca a Modificação por outra liberada do mesmo slot (mesmo grupo `exclusive`, ou
 *   mesma categoria se não houver grupo), sorteada.
 * - `coins`, `heal`: somam moeda; curam vida até o máximo.
 * @param {RunState} run
 * @param {EventOption} opt
 * @param {{ removeId?: string }} choice
 * @param {string[]} unlocked
 * @param {BuildUpgrade[]} catalog
 * @param {import('./rng.js').Rng} rng
 * @returns {RunState}
 */
export function applyEventOption(run, opt, choice, unlocked, catalog, rng) {
  const cost = opt.cost ?? 0
  if (cost > run.coins) return run
  const out = applyEffect(run, opt, choice, unlocked, catalog, rng)
  // O preço só é cobrado se a opção mudou alguma coisa.
  return cost > 0 && out !== run ? { ...out, coins: out.coins - cost } : out
}

/** @param {RunState} run @param {EventOption} opt @param {{ removeId?: string }} choice @param {string[]} unlocked @param {BuildUpgrade[]} catalog @param {import('./rng.js').Rng} rng @returns {RunState} */
function applyEffect(run, opt, choice, unlocked, catalog, rng) {
  const model = getModel(run.modelId, GameConfig)
  const fx = opt.effect
  const installedMod = () => {
    const u = catalog.find((c) => c.id === choice.removeId)
    return u && u.group === 'modification' && run.build.some((e) => e.id === u.id) ? u : undefined
  }

  switch (fx.kind) {
    case 'coins': {
      const coins = Math.max(0, run.coins + fx.amount)
      return coins === run.coins ? run : { ...run, coins }
    }
    case 'heal': {
      const hp = Math.min(run.ship.maxHp, run.ship.hp + fx.amount)
      return hp === run.ship.hp ? run : { ...run, ship: { ...run.ship, hp } }
    }
    case 'grantId': {
      const build = addOrEvolve(run.build, fx.id, catalog, model)
      return build === run.build ? run : refreshShip({ ...run, build })
    }
    case 'grant': {
      const pool = catalog.filter(
        (u) => (u.category === fx.category || u.sub === fx.category) && unlocked.includes(u.id) && canGrant(run.build, u, catalog, model),
      )
      if (pool.length === 0) return run
      return refreshShip({ ...run, build: addOrEvolve(run.build, pickOne(pool, rng).id, catalog, model) })
    }
    case 'remove': {
      const u = installedMod()
      return u ? refreshShip({ ...run, build: removeUpgrade(run.build, u.id, catalog) }) : run
    }
    case 'swapMod': {
      const u = installedMod()
      if (!u) return run
      const without = removeUpgrade(run.build, u.id, catalog)
      const pool = catalog.filter(
        (c) =>
          c.id !== u.id &&
          c.group === 'modification' &&
          unlocked.includes(c.id) &&
          (u.exclusive ? c.exclusive === u.exclusive : c.category === u.category) &&
          canGrant(without, c, catalog, model),
      )
      if (pool.length === 0) return run
      return refreshShip({ ...run, build: addOrEvolve(without, pickOne(pool, rng).id, catalog, model) })
    }
    default:
      return run
  }
}
