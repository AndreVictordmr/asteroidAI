// Geradores e auxiliares para as propriedades dos chefes e mini chefes (64 a 73).
import fc from 'fast-check'
import { GameConfig } from '../../src/script/core/config.js'
import { makeBoss, stepBoss } from '../../src/script/core/enemies.js'
import { createRng } from '../../src/script/core/rng.js'

export const cfg = GameConfig
export const W = cfg.arena.width
export const H = cfg.arena.height

/** Todos os ids de perfil, chefes primeiro. */
export const BOSS_IDS = cfg.bosses.tiers.boss
export const MINI_IDS = cfg.bosses.tiers.miniBoss
export const ALL_IDS = [...BOSS_IDS, ...MINI_IDS]

export const arbProfile = fc.constantFrom(...ALL_IDS)
export const arbBossProfile = fc.constantFrom(...BOSS_IDS)
export const arbMiniProfile = fc.constantFrom(...MINI_IDS)

/** Fração de vida (0 a 1), com os extremos incluídos. */
export const arbFrac = fc.double({ min: 0, max: 1, noNaN: true })

/** Posição qualquer dentro da arena. */
export const arbArenaPos = fc.record({
  x: fc.double({ min: 0, max: W, noNaN: true }),
  y: fc.double({ min: 0, max: H, noNaN: true }),
})

/** Passo de tempo da especificação das propriedades: 0,001 a 0,2 s. */
export const arbDt = fc.double({ min: 0.001, max: 0.2, noNaN: true })

export const arbSeed = fc.integer({ min: 1, max: 1_000_000 })

/**
 * Avança o chefe `n` passos de `dt` com um rng novo da semente dada. Devolve o chefe final e
 * a lista dos resultados de cada passo (tiros, spawns, pull). Não altera a entrada.
 * @param {any} boss
 * @param {{ pos: { x: number, y: number } }} ship
 * @param {number} n
 * @param {number} dt
 * @param {number} seed
 * @param {{ hunters?: number, projectiles?: any[], afterStep?: (r: any) => number }} [ctx]
 */
export function advance(boss, ship, n, dt, seed, ctx = {}) {
  const rng = createRng(seed)
  let b = boss
  let hunters = ctx.hunters ?? 0
  /** @type {any[]} */
  const results = []
  for (let i = 0; i < n; i++) {
    const r = stepBoss(b, ship, cfg, dt, { rng, hunters, projectiles: ctx.projectiles ?? [] })
    results.push(r)
    b = r.boss
    // Quem chama decide quantos caçadores vivos sobram depois do passo.
    hunters = ctx.afterStep ? ctx.afterStep({ hunters, spawns: r.spawns.length }) : hunters + r.spawns.length
  }
  return { boss: b, results, hunters }
}

/**
 * Estado de chefe variado: perfil, fração de vida, posição e um número de passos já dados
 * (de 0 a 150, passo de 0,05 s, ou seja, até 7,5 s) para cair em fases diferentes do padrão.
 */
export const arbBossState = fc
  .record({
    profile: arbProfile,
    frac: arbFrac,
    pos: arbArenaPos,
    ship: arbArenaPos,
    warm: fc.integer({ min: 0, max: 150 }),
    seed: arbSeed,
  })
  .map(({ profile, frac, pos, ship, warm, seed }) => {
    const base = makeBoss(7, profile, pos, cfg)
    const start = { ...base, hp: base.maxHp * frac }
    const { boss } = advance(start, { pos: ship }, warm, 0.05, seed)
    return { boss, ship: { pos: ship }, seed }
  })
