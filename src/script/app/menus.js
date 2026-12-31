import { GameConfig } from '../core/config.js'
import { nextNodes } from '../core/map.js'
import { rerollCost } from '../core/build.js'
import { shopListing } from '../core/shop.js'

/**
 * Modelo de tela (view-model) das telas que não são o combate. Puro: lê a sessão e devolve
 * título, linhas de texto e opções; cada opção traz a ação que a sessão executa. O desenho
 * (adapters) e a entrada (teclado) só consomem este modelo, então dá para testar sem navegador.
 *
 * @typedef {Object} Card Cartão de melhoria ou nave (o renderer desenha como cartão).
 * @property {string} title
 * @property {string} tag Raridade, categoria e tipo ("Rara · Tiro · Modificação").
 * @property {'common' | 'uncommon' | 'rare' | 'epic' | 'legendary'} rarity
 * @property {string} description
 * @property {string} [footer] Preço, nível ou outro detalhe curto.
 * @property {string} [icon] Chave do ícone (`icon:<id>`), se houver imagem.
 *
 * @typedef {Object} MenuOption
 * @property {string} label Texto simples (também serve de fallback e de rótulo nos testes).
 * @property {boolean} [disabled]
 * @property {Card} [card] Se existir, a opção é desenhada como cartão.
 * @property {() => unknown} run
 *
 * @typedef {Object} MenuView
 * @property {string} title
 * @property {string[]} lines
 * @property {MenuOption[]} options
 * @property {Card[]} [cards] Cartões só para mostrar (recompensa, build), sem seleção.
 * @property {string} [image] Chave de imagem (ver `assets.json`): 'cutscene' ou 'menu'.
 */

const RARITY_PT = { common: 'Comum', uncommon: 'Incomum', rare: 'Rara', epic: 'Épica', legendary: 'Lendária' }
const CATEGORY_PT = { shot: 'Tiro', acceleration: 'Aceleração', dash: 'Impulso', help: 'Ajuda' }

/**
 * Cartão de uma melhoria de partida.
 * @param {import('../core/config.js').BuildUpgrade} u
 * @param {string} [footer]
 * @returns {Card}
 */
export function upgradeCard(u, footer) {
  const kind = u.group === 'modification' ? 'Modificação' : 'Atributo'
  return { title: u.name, tag: `${RARITY_PT[u.rarity]} · ${CATEGORY_PT[u.category]} · ${kind}`, rarity: u.rarity, description: u.description, footer, icon: `icon:${u.id}` }
}

/**
 * Cartão de um modelo de nave.
 * @param {import('../core/config.js').ShipModel} md
 * @param {string} [footer]
 * @returns {Card}
 */
export function modelCard(md, footer) {
  return { title: `Nave ${md.name}`, tag: `Modelo · ${md.baseHp} de vida`, rarity: 'rare', description: md.description, footer, icon: `icon:model_${md.id}` }
}

/** Próximo volume na sequência 0, 25, 50, 75, 100 %, voltando a 0. @param {number} v */
export function nextVolume(v) {
  return v >= 0.99 ? 0 : Math.round((Math.floor(v * 4 + 0.001) + 1) * 25) / 100
}

const RARITY = { common: 'comum', uncommon: 'incomum', rare: 'rara', epic: 'épica', legendary: 'lendária' }
const NODE_NAMES = { combat: 'Fase', event: 'Evento', shop: 'Loja', miniBoss: 'Mini chefe', boss: 'Chefe' }

/**
 * Número da próxima Fase: fases (combates comuns) concluídas na corrida + 1. Chefe e mini chefe
 * não são fases e não entram na conta.
 * @param {{ map: import('../core/map.js').GameMap, completedNodeIds: number[] }} run
 * @returns {number}
 */
export function phaseNumber(run) {
  return run.completedNodeIds.filter((id) => run.map.nodes[id].kind === 'combat').length + 1
}

/**
 * Nome do nó para o jogador: "Fase N" para combate comum, nome próprio para os demais.
 * @param {import('../core/map.js').MapNode} n
 * @param {number} phase Número da próxima fase.
 */
export function nodeLabel(n, phase) {
  if (n.kind !== 'combat') return NODE_NAMES[n.kind]
  const mode = n.arena === 'survival' ? ` · sobrevivência ${n.duration ?? 0} s` : ''
  return `Fase ${phase}${mode}${n.difficulty ? ` (dificuldade ${n.difficulty})` : ''}`
}

/**
 * @param {import('./session.js').Session} s
 * @param {import('../core/config.js').GameConfig} [cfg]
 * @returns {MenuView | null} `null` na arena (combate), que o renderer desenha por conta própria.
 */
export function buildMenu(s, cfg = GameConfig) {
  const catalog = cfg.upgrades.catalog
  const name = (/** @type {string} */ id) => catalog.find((u) => u.id === id)?.name ?? id
  /** Cartão de uma melhoria pelo id, com rodapé opcional. @param {string} id @param {string} [footer] */
  const cardById = (id, footer) => {
    const u = catalog.find((c) => c.id === id)
    return u ? upgradeCard(u, footer) : { title: id, tag: '', rarity: /** @type {const} */ ('common'), description: '', footer }
  }
  /** Cartão de um item da loja permanente (melhoria ou nave). @param {{ kind: 'upgrade' | 'model', id: string, price: number }} it */
  const cardOf = (it) => {
    const footer = `Preço ${it.price}`
    if (it.kind === 'model') {
      const md = cfg.models.find((m2) => m2.id === it.id)
      if (md) return modelCard(md, footer)
    }
    return cardById(it.id, footer)
  }
  const run = s.run
  const m = s.machine
  const back = { label: 'Voltar', run: () => m.send('back') }
  const buildText = () => (run && run.build.length ? run.build.map((e) => `${name(e.id)} ${e.level}`).join(', ') : 'vazia')

  switch (m.screen) {
    case 'menu':
      return {
        image: 'menu',
        title: 'ASTEROID',
        lines: [`Saldo: ${s.progress.balance}   Recorde: ${s.progress.highScore}`, ...(s.notice ? [s.notice] : [])],
        options: [
          { label: 'Jogar', run: () => m.send('play') },
          { label: 'Loja permanente', run: () => m.send('openShop') },
          { label: 'Conquistas', run: () => m.send('openAchievements') },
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
      // À venda: o que as conquistas liberaram. Comprados saem da lista e vão para "Comprados".
      const { forSale, bought } = shopListing(s.progress, cfg)
      return {
        title: 'Loja permanente',
        lines: [
          `Saldo: ${s.progress.balance}`,
          forSale.length ? 'À venda (liberado por conquistas):' : 'Nada à venda. Cumpra conquistas para liberar itens.',
          ...(bought.length ? [`Já comprados: ${bought.map((b) => b.name).join(', ')}`] : []),
        ],
        options: [
          ...forSale.map((it) => ({
            label: `${it.kind === 'model' ? 'Nave ' : ''}${it.name} (${it.price})`,
            card: cardOf(it),
            disabled: it.price > s.progress.balance,
            run: () => s.buyPermanent({ kind: it.kind, id: it.id }),
          })),
          back,
        ],
      }
    }
    case 'achievements': {
      const got = s.progress.achievements
      const name = (/** @type {string} */ id) => cfg.upgrades.catalog.find((u) => u.id === id)?.name ?? cfg.models.find((md) => md.id === id)?.name ?? id
      return {
        title: 'Conquistas',
        lines: cfg.achievements.map((a) => `${got.includes(a.id) ? '[x]' : '[ ]'} ${a.name}: ${a.description} (libera ${a.unlocks.map(name).join(', ')})`),
        options: [back],
      }
    }    case 'cutscene':
      return {
        title: 'ALERTA DE INVASÃO',
        lines: [
          'Eles vieram sem aviso. Primeiro, os satélites caíram.',
          'Depois, o céu escureceu.',
          '',
          'Agora, a última linha de defesa da humanidade está em suas mãos.',
          'Assuma o controle do caça Aegis-09, desvie do enxame',
          'e impeça que a órbita seja rompida.',
          '',
          'Prepare-se para decolar.',
        ],
        image: 'cutscene',
        options: [{ label: 'Decolar', run: () => s.finishCutscene() }],
      }
    case 'reward': {
      const r = s.reward
      const lines = [`Moedas ganhas: ${s.nodeGain}${r?.kind === 'coins' ? `  (inclui ${r.amount} de bônus)` : ''}`]
      if (r?.kind === 'upgrade') lines.push(`${r.evolved ? 'Melhoria evoluída' : 'Nova melhoria'}: ${name(r.id)}`)
      else if (r) lines.push('Desta vez a recompensa foi só em moedas.')
      if (run) lines.push(`Total: ${run.coins} moedas`)
      const kind = run?.map.nodes[run.currentNodeId]?.kind
      const title = kind === 'miniBoss' ? 'Mini chefe derrotado!' : kind === 'boss' ? 'Chefe derrotado!' : 'Fase concluída!'
      const cards = r?.kind === 'upgrade' ? [cardById(r.id, r.evolved ? 'Evoluída' : 'Nova')] : undefined
      return { title, lines, cards, options: [{ label: 'Continuar', run: () => s.acceptReward() }] }
    }
    case 'map': {
      const options = run ? nextNodes(run.map, run.currentNodeId).map((n) => ({ label: nodeLabel(n, phaseNumber(run)), run: () => s.enterNode(n.id) })) : []
      return {
        title: 'Mapa',
        lines: [run ? `Moedas: ${run.coins}   Pontos: ${run.score}   Vida: ${run.ship.hp}/${run.ship.maxHp}` : '', `Build: ${buildText()}`, 'Escolha o próximo destino:'],
        options: [...options, { label: 'Info da nave', run: () => m.send('openInfo') }, { label: 'Configuração', run: () => m.send('openConfig') }],
      }
    }
    case 'info': {
      const st = run?.ship.stats
      return {
        title: 'Info da nave',
        lines: run && st ? [`Modelo: ${run.modelId}`, `Vida: ${run.ship.hp}/${run.ship.maxHp}`, `Velocidade máxima: ${st.maxSpeed}`, `Dano do tiro: ${st.projectileDamage}   Alcance: ${st.projectileRange}`, `Build: ${buildText()}`] : [],
        cards: run ? run.build.slice(0, 6).map((e) => cardById(e.id, e.level > 1 ? `Nível ${e.level}` : undefined)) : undefined,
        options: [back],
      }
    }
    case 'config':
      return {
        title: 'Configuração',
        lines: [
          'CONTROLES',
          'Girar: A / D ou setas esquerda e direita',
          'Propulsão: W ou seta para cima',
          'Tiro: Espaço',
          'Impulso: Shift',
          'Pausa: Esc',
          'Menus: setas para escolher, Enter confirma, Esc volta',
          'Controle: analógico gira, A atira, B impulso, Start pausa',
          'Toque: botões na tela (aparecem em aparelhos com toque)',
          '',
        ],
        options: [
          { label: `Volume dos efeitos: ${Math.round(s.settings.volume.sfx * 100)}% (Enter muda)`, run: () => s.setVolume('sfx', nextVolume(s.settings.volume.sfx)) },
          { label: `Volume da música: ${Math.round(s.settings.volume.music * 100)}% (Enter muda)`, run: () => s.setVolume('music', nextVolume(s.settings.volume.music)) },
          back,
        ],
      }
    case 'shop': {
      const stock = s.stock
      const coins = run?.coins ?? 0
      return {
        title: 'Loja da partida',
        lines: [`Moedas: ${coins}`],
        options: [
          ...(stock?.items ?? []).map((it) => ({ label: `${name(it.id)} (${it.price})`, card: cardById(it.id, `Preço ${it.price}`), disabled: it.price > coins, run: () => s.buy(it.id) })),
          ...(stock ? [{ label: `Renovar (${rerollCost(stock, cfg.shop)})`, disabled: rerollCost(stock, cfg.shop) > coins, run: () => s.reroll() }] : []),
          { label: 'Sair', run: () => s.leaveShop() },
        ],
      }
    }
    case 'event': {
      const ev = s.event
      const coins = run?.coins ?? 0
      if (s.treasure) {
        return {
          title: 'Tesouro abandonado',
          lines: ['Escolha uma melhoria (só dá para levar uma):'],
          options: s.treasure.map((it, i) => ({ label: `${it.name} [${RARITY[it.rarity] ?? it.rarity}]: ${it.description}`, card: upgradeCard(it), run: () => s.takeTreasure(i) })),
        }
      }
      const mods = run ? run.build.map((e) => e.id).filter((id) => catalog.find((u) => u.id === id)?.group === 'modification') : []
      /** @type {MenuOption[]} */
      const options = []
      ev?.options.forEach((o, i) => {
        const broke = (o.cost ?? 0) > coins
        if (o.effect.kind === 'swapMod') {
          // Uma opção por Modificação instalada: o jogador escolhe qual trocar.
          if (mods.length === 0) options.push({ label: `${o.label} (nenhuma modificação instalada)`, disabled: true, run: () => false })
          for (const id of mods) options.push({ label: `${o.label}: trocar ${name(id)}`, disabled: broke, run: () => s.chooseEventOption(i, { removeId: id }) })
        } else {
          options.push({ label: o.label, disabled: broke, run: () => s.chooseEventOption(i) })
        }
      })
      return { title: ev?.title ?? 'Evento', lines: [ev?.description ?? '', `Moedas: ${coins}`], options }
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
        lines: sm ? [`Etapas concluídas: ${sm.nodesCompleted}`, `Pontos: ${sm.score}${sm.newRecord ? '  (novo recorde!)' : ''}`, `Moedas guardadas no saldo: ${sm.coinsLeft}`, ...s.newAchievements.map((a) => `Conquista: ${a.name}`)] : [],
        options: [{ label: 'Voltar ao menu', run: () => s.closeSummary() }],
      }
    }
    default:
      return null
  }
}