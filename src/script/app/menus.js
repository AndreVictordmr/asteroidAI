import { GameConfig } from '../core/config.js'
import { nextNodes } from '../core/map.js'
import { rerollCost } from '../core/build.js'

/**
 * Modelo de tela (view-model) das telas que não são o combate. Puro: lê a sessão e devolve
 * título, linhas de texto e opções; cada opção traz a ação que a sessão executa. O desenho
 * (adapters) e a entrada (teclado) só consomem este modelo, então dá para testar sem navegador.
 *
 * @typedef {Object} MenuOption
 * @property {string} label
 * @property {boolean} [disabled]
 * @property {() => unknown} run
 *
 * @typedef {Object} MenuView
 * @property {string} title
 * @property {string[]} lines
 * @property {MenuOption[]} options
 */

const NODE_NAMES = { combat: 'Combate', event: 'Evento', shop: 'Loja', miniBoss: 'Mini chefe', boss: 'Chefe' }

/** @param {import('../core/map.js').MapNode} n */
function nodeLabel(n) {
  const diff = n.kind === 'combat' && n.difficulty ? ` (dificuldade ${n.difficulty})` : ''
  return `${NODE_NAMES[n.kind]}${diff}`
}

/**
 * @param {import('./session.js').Session} s
 * @param {import('../core/config.js').GameConfig} [cfg]
 * @returns {MenuView | null} `null` na arena (combate), que o renderer desenha por conta própria.
 */
export function buildMenu(s, cfg = GameConfig) {
  const catalog = cfg.upgrades.catalog
  const name = (/** @type {string} */ id) => catalog.find((u) => u.id === id)?.name ?? id
  const run = s.run
  const m = s.machine
  const back = { label: 'Voltar', run: () => m.send('back') }
  const buildText = () => (run && run.build.length ? run.build.map((e) => `${name(e.id)} ${e.level}`).join(', ') : 'vazia')

  switch (m.screen) {
    case 'menu':
      return {
        title: 'ASTEROID',
        lines: [`Saldo: ${s.progress.balance}   Recorde: ${s.progress.highScore}`, ...(s.notice ? [s.notice] : [])],
        options: [
          { label: 'Jogar', run: () => m.send('play') },
          { label: 'Loja permanente', run: () => m.send('openShop') },
          { label: 'Configuração', run: () => m.send('openConfig') },
        ],
      }
    case 'modelSelect':
      return {
        title: 'Escolha a nave',
        lines: [],
        options: [
          ...cfg.models.map((md) => {
            const open = s.progress.unlockedModels.includes(md.id)
            return { label: `${md.name}: ${md.description}${open ? '' : ' (bloqueada)'}`, disabled: !open, run: () => s.chooseModel(md.id) }
          }),
          back,
        ],
      }
    case 'permanentShop': {
      const owned = s.progress.unlockedUpgrades
      const items = [
        ...catalog.filter((u) => !owned.includes(u.id)).map((u) => ({ kind: /** @type {const} */ ('upgrade'), id: u.id, label: u.name, price: cfg.permanentShop.priceByRarity[u.rarity] })),
        ...cfg.models.filter((md) => !s.progress.unlockedModels.includes(md.id)).map((md) => ({ kind: /** @type {const} */ ('model'), id: md.id, label: `Nave ${md.name}`, price: md.price })),
      ]
      return {
        title: 'Loja permanente',
        lines: [`Saldo: ${s.progress.balance}`, items.length ? '' : 'Tudo já foi liberado.'],
        options: [
          ...items.map((it) => ({ label: `${it.label} (${it.price})`, disabled: it.price > s.progress.balance, run: () => s.buyPermanent({ kind: it.kind, id: it.id }) })),
          back,
        ],
      }
    }
    case 'cutscene':
      return { title: 'Invasão', lines: ['Asteroides e naves hostis cercam o setor.', 'Abra caminho até o chefe.'], options: [{ label: 'Continuar', run: () => s.finishCutscene() }] }
    case 'reward': {
      const r = s.reward
      const text = !r ? 'Nenhuma recompensa.' : r.kind === 'coins' ? `Você ganhou ${r.amount} moedas.` : `${r.evolved ? 'Melhoria evoluída' : 'Nova melhoria'}: ${name(r.id)}`
      return { title: 'Recompensa', lines: [text], options: [{ label: 'Continuar', run: () => s.acceptReward() }] }
    }
    case 'map': {
      const options = run ? nextNodes(run.map, run.currentNodeId).map((n) => ({ label: nodeLabel(n), run: () => s.enterNode(n.id) })) : []
      return {
        title: 'Mapa',
        lines: [run ? `Moedas: ${run.coins}   Pontos: ${run.score}   Vida: ${run.ship.hp}/${run.ship.maxHp}` : '', `Build: ${buildText()}`, 'Escolha o próximo nó:'],
        options: [...options, { label: 'Info da nave', run: () => m.send('openInfo') }, { label: 'Configuração', run: () => m.send('openConfig') }],
      }
    }
    case 'info': {
      const st = run?.ship.stats
      return {
        title: 'Info da nave',
        lines: run && st ? [`Modelo: ${run.modelId}`, `Vida: ${run.ship.hp}/${run.ship.maxHp}`, `Velocidade máxima: ${st.maxSpeed}`, `Dano do tiro: ${st.projectileDamage}   Alcance: ${st.projectileRange}`, `Build: ${buildText()}`] : [],
        options: [back],
      }
    }
    case 'config':
      return { title: 'Configuração', lines: ['Volume, tela e controles: em breve.'], options: [back] }
    case 'shop': {
      const stock = s.stock
      const coins = run?.coins ?? 0
      return {
        title: 'Loja da partida',
        lines: [`Moedas: ${coins}`],
        options: [
          ...(stock?.items ?? []).map((it) => ({ label: `${name(it.id)} (${it.price})`, disabled: it.price > coins, run: () => s.buy(it.id) })),
          ...(stock ? [{ label: `Renovar (${rerollCost(stock, cfg.shop)})`, disabled: rerollCost(stock, cfg.shop) > coins, run: () => s.reroll() }] : []),
          { label: 'Sair', run: () => s.leaveShop() },
        ],
      }
    }
    case 'event': {
      const ev = s.event
      const firstMod = run?.build.map((e) => e.id).find((id) => catalog.find((u) => u.id === id)?.group === 'modification')
      return {
        title: ev ? ev.title : 'Evento',
        lines: [ev ? ev.description : 'Nada acontece por aqui.'],
        options: ev ? ev.options.map((o, i) => ({ label: o.label, run: () => s.chooseEventOption(i, { removeId: firstMod }) })) : [{ label: 'Continuar', run: () => s.chooseEventOption(-1) }],
      }
    }
    case 'pause':
      return {
        title: 'Pausa',
        lines: [],
        options: [{ label: 'Continuar', run: () => m.send('resume') }, { label: 'Configuração', run: () => m.send('openConfig') }, { label: 'Desistir', run: () => s.giveUp() }],
      }
    case 'summary': {
      const sm = s.summary
      return {
        title: sm?.victory ? 'Vitória!' : 'Fim da partida',
        lines: sm ? [`Nós concluídos: ${sm.nodesCompleted}`, `Pontos: ${sm.score}${sm.newRecord ? '  (novo recorde!)' : ''}`, `Moedas guardadas no saldo: ${sm.coinsLeft}`] : [],
        options: [{ label: 'Voltar ao menu', run: () => s.closeSummary() }],
      }
    }
    default:
      return null
  }
}