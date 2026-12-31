/**
 * Máquina de telas (tarefas 12.2 e 14.8), conforme `docs/referencias/telas.png`.
 * Não desenha nada e não conhece a simulação: recebe ações e devolve a tela seguinte.
 * Quem liga as partes (game.js) executa o efeito de cada ação (iniciar corrida, entrar no nó).
 *
 * Fluxo: menu -> escolha de modelo -> cutscene -> arena (combate) -> recompensa -> mapa.
 * Do mapa: info da nave, configuração, loja, evento ou nova arena (combate, mini chefe, chefe).
 * Game over e fim da corrida vão ao resumo e, dele, ao menu. O Boss é uma arena de combate.
 *
 * @typedef {'menu' | 'modelSelect' | 'permanentShop' | 'achievements' | 'cutscene' | 'combat' | 'pause' | 'reward'
 *   | 'map' | 'info' | 'config' | 'shop' | 'event' | 'summary'} Screen
 *
 * @typedef {'play' | 'openShop' | 'openAchievements' | 'openConfig' | 'back' | 'choose' | 'done' | 'pause' | 'resume'
 *   | 'nodeCleared' | 'runEnded' | 'enterCombat' | 'enterShop' | 'enterEvent' | 'openInfo' | 'leave'} Action
 */

/**
 * Tabela de transições: tela -> ação -> próxima tela. `'$return'` volta à tela de onde veio
 * (info, configuração e pausa podem ser abertas de mais de um lugar).
 * @type {Record<Screen, Partial<Record<Action, Screen | '$return'>>>}
 */
export const TRANSITIONS = {
  menu: { play: 'modelSelect', openShop: 'permanentShop', openAchievements: 'achievements', openConfig: 'config' },
  modelSelect: { choose: 'cutscene', back: 'menu' },
  permanentShop: { back: 'menu' },
  achievements: { back: 'menu' },
  cutscene: { done: 'combat' },
  combat: { pause: 'pause', nodeCleared: 'reward', runEnded: 'summary' },
  pause: { resume: '$return', openConfig: 'config', runEnded: 'summary' },
  reward: { done: 'map', runEnded: 'summary' },
  map: { enterCombat: 'combat', enterShop: 'shop', enterEvent: 'event', openInfo: 'info', openConfig: 'config' },
  info: { back: '$return' },
  config: { back: '$return' },
  shop: { leave: 'map' },
  event: { done: 'map' },
  summary: { done: 'menu' },
}

/**
 * @param {Screen} [initial]
 * @returns {{ readonly screen: Screen, send: (action: Action) => boolean, can: (action: Action) => boolean }}
 */
export function createScreenMachine(initial = 'menu') {
  /** @type {Screen} */
  let screen = initial
  /** @type {Screen[]} */
  const stack = []

  /** @param {Action} action */
  const target = (action) => TRANSITIONS[screen][action]

  return {
    get screen() {
      return screen
    },
    /** @param {Action} action */
    can: (action) => target(action) !== undefined && (target(action) !== '$return' || stack.length > 0),
    /**
     * Aplica a ação. Devolve `false` (e não muda nada) se a ação não vale na tela atual.
     * @param {Action} action
     */
    send(action) {
      const next = target(action)
      if (next === undefined) return false
      if (next === '$return') {
        const back = stack.pop()
        if (!back) return false
        screen = back
        return true
      }
      // Telas que abrem por cima de outra lembram de onde vieram.
      if (next === 'info' || next === 'config' || next === 'pause') stack.push(screen)
      else if (screen === 'pause' || screen === 'info' || screen === 'config') stack.length = 0
      screen = next
      return true
    },
  }
}