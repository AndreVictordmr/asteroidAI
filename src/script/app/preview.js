import { generate, difficultySpec } from '../core/waves.js'
import { stepCombat } from '../core/simulation.js'
import { getModel, createShip } from '../core/models.js'
import { addOrEvolve, computeStats } from '../core/build.js'

/**
 * Sessão da prévia: cria a nave pelo modelo e percorre uma sequência fixa de nós
 * (combate 1, 2 e 3, mini chefe, chefe), com as ondas do WaveGenerator. Tem um
 * painel de teste para adicionar melhorias da build à vontade.
 * É TEMPORÁRIA:
 * - O mapa e a corrida vêm na tarefa 9; as telas, na 12.
 * - As melhorias de verdade vêm da recompensa de combate, da loja e dos eventos (tarefa 9).
 */

/** @type {import('../core/waves.js').WaveNode[]} */
const PREVIEW_NODES = [
  { kind: 'combat', difficulty: 1 },
  { kind: 'combat', difficulty: 2 },
  { kind: 'combat', difficulty: 3 },
  { kind: 'miniBoss' },
  { kind: 'boss' },
]

/**
 * @typedef {import('../core/collision.js').GameState} GameState
 * @typedef {{ name: string, wave: number, wavesTotal: number }} NodeInfo
 */

/**
 * @param {import('../core/config.js').GameConfig} cfg
 * @param {import('../core/rng.js').Rng} rng
 */
export function createPreviewSession(cfg, rng) {
  let nodeIndex = 0
  let waveIndex = 0
  let wavesTotal = 1
  let modelIndex = 0
  let selected = 0
  /** @type {import('../core/build.js').BuildEntry[]} */
  let build = []
  let message = ''
  /** @type {GameState} */
  let state = newState()

  function model() {
    return /** @type {import('../core/config.js').ShipModel} */ (getModel(cfg.models[modelIndex].id, cfg))
  }

  /** @returns {GameState} */
  function newState() {
    return {
      ship: createShip(model(), cfg, build),
      asteroids: [],
      enemies: [],
      boss: null,
      drones: [],
      projectiles: [],
      score: 0,
      phase: 'playing',
      nextId: 1,
    }
  }

  function node() {
    return PREVIEW_NODES[nodeIndex % PREVIEW_NODES.length]
  }

  /** Entra no nó atual e sorteia quantas ondas ele tem. */
  function enterNode() {
    const n = node()
    waveIndex = 0
    if (n.kind === 'combat') {
      const spec = difficultySpec(n.difficulty ?? 1, cfg)
      wavesTotal = spec.minWaves + Math.floor(rng.next() * (spec.maxWaves - spec.minWaves + 1))
    } else {
      wavesTotal = 1
    }
    spawnWave()
  }

  function spawnWave() {
    const w = generate(node(), waveIndex, state.ship.pos, cfg, rng, state.nextId)
    // Projéteis inimigos da onda anterior somem ao começar a próxima.
    state = {
      ...state,
      asteroids: w.asteroids,
      enemies: w.enemies,
      boss: w.boss,
      nextId: w.nextId,
      projectiles: state.projectiles.filter((p) => p.owner !== 'enemy'),
    }
  }

  function cleared() {
    return state.asteroids.length === 0 && state.enemies.length === 0 && !state.boss
  }

  function reset() {
    nodeIndex = 0
    build = []
    message = ''
    state = newState()
    enterNode()
  }

  /** Aplica a build à nave em jogo, mantendo o dano já sofrido. */
  function applyBuild() {
    const stats = computeStats(model(), build, cfg.upgrades.catalog)
    const maxHp = model().baseHp + (stats.bonusHp ?? 0)
    const ship = state.ship
    const hp = Math.max(1, Math.min(maxHp, ship.hp + (maxHp - ship.maxHp)))
    state = { ...state, ship: { ...ship, stats, maxHp, hp } }
  }

  reset()

  return {
    reset,
    /** Troca o modelo de nave e reinicia (1, 2, 3). @param {number} i */
    selectModel(i) {
      if (i < 0 || i >= cfg.models.length) return
      modelIndex = i
      reset()
    },
    /** Muda o item selecionado no painel de teste. @param {number} delta */
    cycle(delta) {
      const n = cfg.upgrades.catalog.length
      selected = (selected + delta + n) % n
    },
    /** Adiciona ou evolui o item selecionado, pelas regras da build. */
    grantSelected() {
      const u = cfg.upgrades.catalog[selected]
      const next = addOrEvolve(build, u.id, cfg.upgrades.catalog, model())
      if (next === build) {
        message = `${u.name}: recusado (modificação já instalada, nível máximo, teto ou requisito)`
        return
      }
      build = next
      message = `${u.name}: aplicado`
      applyBuild()
    },
    /**
     * @param {import('../core/physics.js').ShipInput} input
     * @param {number} dt
     */
    step(input, dt) {
      state = stepCombat(state, input, dt, rng, cfg).state
      if (state.phase === 'ended' || !cleared()) return
      waveIndex++
      if (waveIndex < wavesTotal) {
        spawnWave()
      } else {
        nodeIndex++
        enterNode()
      }
    },
    get state() {
      return state
    },
    /** @returns {NodeInfo} */
    get node() {
      const n = node()
      const name = n.kind === 'combat' ? `combate nível ${n.difficulty}` : n.kind === 'miniBoss' ? 'mini chefe' : 'chefe'
      return { name, wave: waveIndex + 1, wavesTotal }
    },
    /** Dados do painel de teste para o HUD. */
    get panel() {
      const catalog = cfg.upgrades.catalog
      const u = catalog[selected]
      const byId = new Map(catalog.map((c) => [c.id, c]))
      return {
        model: model().name,
        selected: `${u.name} [${u.category}${u.sub ? '/' + u.sub : ''}, ${u.group === 'modification' ? 'modificação' : 'atributo'}]`,
        build: build.map((e) => `${byId.get(e.id)?.name ?? e.id} ${e.level}`).join(', ') || '(vazia)',
        message,
      }
    },
  }
}
