import { GameConfig } from './config.js'
import { computeStats } from './build.js'

/**
 * Modelos de nave (24). Os três modelos ficam em `GameConfig.models`.
 * @typedef {import('./config.js').ShipModel} ShipModel
 * @typedef {import('./build.js').BuildEntry} BuildEntry
 */

/**
 * Nave completa do design (`Ship`): os campos de física, vida, recargas, escudo e efeitos.
 * @typedef {import('./physics.js').Ship & {
 *   hp: number, maxHp: number, invulnerableFor: number, fireCooldown: number,
 *   dashTimer: number, dashCooldown: number, dashDir: import('./vec2.js').Vec2,
 *   shieldCooldown: number, heat: number, overheatTimer: number
 * }} FullShip
 */

/**
 * Procura um modelo pelo id.
 * @param {string} id
 * @param {import('./config.js').GameConfig} [cfg]
 * @returns {ShipModel | undefined}
 */
export function getModel(id, cfg = GameConfig) {
  return cfg.models.find((m) => m.id === id)
}

/**
 * Cria a nave de início de partida a partir do modelo (4.1, 24.2): estatísticas por
 * `computeStats` (respeitam os tetos), `hp = maxHp = baseHp + bonusHp`, todas as
 * recargas zeradas (Impulso, tiro e escudo prontos), parada no centro da arena e
 * apontando para cima.
 * @param {ShipModel} model
 * @param {import('./config.js').GameConfig} [cfg]
 * @param {BuildEntry[]} [build] Build já existente (vazia no início da partida).
 * @returns {FullShip}
 */
export function createShip(model, cfg = GameConfig, build = []) {
  const stats = computeStats(model, build, cfg.upgrades.catalog)
  const hp = model.baseHp + (stats.bonusHp ?? 0)
  return {
    pos: { x: cfg.arena.width / 2, y: cfg.arena.height / 2 },
    vel: { x: 0, y: 0 },
    angle: -Math.PI / 2,
    stats,
    hp,
    maxHp: hp,
    invulnerableFor: 0,
    fireCooldown: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashDir: { x: 0, y: 0 },
    shieldCooldown: 0,
    heat: 0,
    overheatTimer: 0,
  }
}
