import { GameConfig } from '../core/config.js'
import { getModel } from '../core/models.js'
import { startRun, enterNode, completeNode } from '../core/run.js'
import { step } from '../core/simulation.js'
import { rollStock, buyFromStock, reroll } from '../core/build.js'
import { rollEvent, applyEventOption } from '../core/events.js'
import { finishRun } from '../core/scoring.js'
import { purchase } from '../core/shop.js'
import { createScreenMachine } from './screens.js'

/**
 * Sessão: liga a máquina de telas ao núcleo (corrida, combate, recompensa, loja, evento, resumo)
 * e ao salvamento. Não desenha e não lê entrada: quem chama (game.js) passa o `ShipInput` e a
 * semente. Toda regra de jogo continua no `core/`; aqui só se escolhe qual função chamar em
 * cada tela.
 *
 * @param {{ cfg?: import('../core/config.js').GameConfig, rng: import('../core/rng.js').Rng,
 *   save: { load: Function, save: Function }, seed?: () => number }} deps
 */
export function createSession({ cfg = GameConfig, rng, save, seed = () => 1 }) {
  const machine = createScreenMachine('menu')
  const loaded = save.load()
  let progress = loaded.data
  /** @type {import('../core/run.js').RunState | null} */
  let run = null
  /** @type {import('../core/build.js').CombatReward | null} */
  let reward = null
  /** @type {import('../core/build.js').Stock | null} */
  let stock = null
  /** @type {import('../core/config.js').EventDef | null} */
  let event = null
  /** @type {import('../core/scoring.js').RunSummary | null} */
  let summary = null
  /** @type {import('../core/simulation.js').step extends (...a: any) => infer R ? R['events'] : never} */
  let lastEvents = []

  const catalog = cfg.upgrades.catalog

  /** Encerra a corrida: soma o saldo, grava o progresso e vai ao resumo. */
  function endRun(victory) {
    if (!run) return
    const out = finishRun(progress, run, victory)
    progress = out.progress
    summary = out.summary
    save.save(progress)
    machine.send('runEnded')
  }

  /** Conclui o nó atual (combate, mini chefe, chefe, loja ou evento). */
  function complete() {
    if (!run) return
    const out = completeNode(run, rng, progress, cfg)
    run = out.run
    reward = out.reward
  }

  return {
    machine,
    get progress() { return progress },
    get run() { return run },
    get reward() { return reward },
    get stock() { return stock },
    get event() { return event },
    get summary() { return summary },
    get events() { return lastEvents },
    get notice() { return loaded.notice },

    /** Menu: escolhe o modelo e abre a cutscene. */
    chooseModel(/** @type {string} */ modelId) {
      if (!machine.can('choose') || !progress.unlockedModels.includes(modelId)) return false
      const model = getModel(modelId, cfg)
      if (!model) return false
      run = startRun(model, seed(), cfg)
      summary = null
      return machine.send('choose')
    },

    /** Fim da cutscene: entra no primeiro nó (combate) e abre a arena. */
    finishCutscene() {
      if (!run || !machine.can('done')) return false
      run = enterNode(run, run.map.startId, rng, cfg)
      return machine.send('done')
    },

    /** Um passo de simulação (só na arena). */
    step(/** @type {import('../core/physics.js').ShipInput} */ input, /** @type {number} */ dt) {
      if (machine.screen !== 'combat' || !run) return
      const out = step(run, input, dt, rng, cfg)
      run = /** @type {typeof run} */ (out.state)
      lastEvents = out.events
      if (run.phase === 'ended') return endRun(false)
      if (run.phase === 'nodeCleared') {
        const boss = run.map.nodes[run.currentNodeId].kind === 'boss'
        complete()
        if (run.victory || boss) return endRun(true)
        machine.send('nodeCleared')
      }
    },

    /** Recompensa vista: volta ao mapa. */
    acceptReward() {
      if (!machine.can('done') || machine.screen !== 'reward') return false
      return machine.send('done')
    },

    /** Mapa: entra em um nó e vai à tela do tipo dele. */
    enterNode(/** @type {number} */ id) {
      if (machine.screen !== 'map' || !run) return false
      const next = enterNode(run, id, rng, cfg)
      if (next === run) return false
      run = next
      const kind = run.map.nodes[id].kind
      if (kind === 'shop') {
        stock = rollStock(run, progress.unlockedUpgrades, catalog, cfg.shop, rng)
        return machine.send('enterShop')
      }
      if (kind === 'event') {
        event = rollEvent(cfg.events, rng)
        return machine.send('enterEvent')
      }
      return machine.send('enterCombat')
    },

    /** Loja da partida. */
    buy(/** @type {string} */ id) {
      if (machine.screen !== 'shop' || !run || !stock) return { error: 'notInStock' }
      const out = buyFromStock(run, stock, id, catalog)
      if ('error' in out) return out
      run = out.run
      stock = out.stock
      return { ok: true }
    },
    reroll() {
      if (machine.screen !== 'shop' || !run || !stock) return { error: 'notInStock' }
      const out = reroll(run, stock, progress.unlockedUpgrades, catalog, cfg.shop, rng)
      if ('error' in out) return out
      run = out.run
      stock = out.stock
      return { ok: true }
    },
    leaveShop() {
      if (machine.screen !== 'shop') return false
      complete()
      stock = null
      return machine.send('leave')
    },

    /** Evento: escolhe a opção (ou nenhuma, se o catálogo for vazio) e volta ao mapa. */
    chooseEventOption(/** @type {number} */ index, /** @type {{ removeId?: string }} */ choice = {}) {
      if (machine.screen !== 'event' || !run) return false
      const opt = event?.options[index]
      if (opt) run = applyEventOption(run, opt, choice, progress.unlockedUpgrades, catalog, rng)
      complete()
      event = null
      return machine.send('done')
    },

    /** Pausa: desiste da corrida e vai ao resumo. */
    giveUp() {
      if (machine.screen !== 'pause') return false
      endRun(false)
      return true
    },

    /** Resumo visto: volta ao menu. */
    closeSummary() {
      if (machine.screen !== 'summary') return false
      run = null
      reward = null
      return machine.send('done')
    },

    /** Loja permanente (menu). */
    buyPermanent(/** @type {{ kind: 'upgrade' | 'model', id: string }} */ item) {
      if (machine.screen !== 'permanentShop') return { ok: false, reason: 'unknownItem' }
      const out = purchase(progress, item, catalog, cfg.models, cfg.permanentShop.priceByRarity)
      if (out.ok) {
        progress = out.progress
        save.save(progress)
      }
      return out
    },
  }
}

/** @typedef {ReturnType<typeof createSession>} Session */
