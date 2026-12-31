/**
 * Dados do HUD de combate (14.2), puros: o renderer só desenha o que sai daqui.
 * Barras vão de 0 (vazia) a 1 (cheia); `ready` indica pronto para usar.
 *
 * @typedef {Object} HudBar
 * @property {string} label
 * @property {number} fill Fração de 0 a 1.
 * @property {boolean} ready
 * @property {boolean} warning Vermelha (superaquecido).
 *
 * @typedef {Object} HudData
 * @property {number} hp
 * @property {number} maxHp
 * @property {number} score
 * @property {number} coins
 * @property {string} node Nome do nó (Fase N, Mini chefe, Chefe).
 * @property {string} wave Texto da onda ("Onda 1 / 3") ou vazio em arena de chefe.
 * @property {HudBar[]} bars
 */

/** @param {number} v */
const clamp01 = (v) => Math.min(1, Math.max(0, v))

/**
 * @param {{ ship: any, score: number, coins?: number }} state Estado de combate (ou RunState).
 * @param {{ name: string, wave: number, wavesTotal: number, boss?: boolean, survivalLeft?: number }} node Com `survivalLeft` (sobrevivência) o HUD mostra o tempo restante no lugar da onda.
 * @returns {HudData}
 */
export function buildHud(state, node) {
  const ship = state.ship
  const st = ship.stats
  /** @type {HudBar[]} */
  const bars = []

  const dashMax = st.dashCooldownTime ?? 0
  const dashLeft = ship.dashCooldown ?? 0
  bars.push({ label: 'Impulso', fill: dashMax > 0 ? 1 - clamp01(dashLeft / dashMax) : 1, ready: dashLeft <= 0, warning: false })

  if ((st.heatCapacity ?? 0) > 0) {
    const over = ship.overheatTimer ?? 0
    const fill = over > 0 ? over / (st.overheatTime || 1) : (ship.heat ?? 0) / st.heatCapacity
    bars.push({ label: over > 0 ? 'Superaquecido' : 'Calor', fill: clamp01(fill), ready: over <= 0, warning: over > 0 })
  }

  const shieldTime = st.shieldRechargeTime ?? 0
  if (shieldTime > 0) {
    const left = ship.shieldCooldown ?? 0
    bars.push({ label: 'Escudo', fill: 1 - clamp01(left / (shieldTime + 0.0001)), ready: left <= 0, warning: false })
  }

  return {
    hp: ship.hp,
    maxHp: ship.maxHp,
    score: state.score,
    coins: state.coins ?? 0,
    node: node.name,
    wave: node.boss ? '' : node.survivalLeft !== undefined ? `Sobreviva: ${Math.ceil(node.survivalLeft)} s` : `Onda ${node.wave} / ${node.wavesTotal}`,
    bars,
  }
}