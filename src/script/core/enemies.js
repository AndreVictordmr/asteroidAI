import { GameConfig } from './config.js'
import { add, scale, wrap, wrapDelta } from './vec2.js'

/**
 * @typedef {import('./vec2.js').Vec2} Vec2
 * @typedef {import('./physics.js').Projectile} Projectile
 * @typedef {import('./config.js').GameConfig} GameConfigType
 */

/**
 * Inimigo (design, Data Models). `speedFactor` vem da dificuldade do no e
 * multiplica a velocidade maxima; ausente vale 1.
 * @typedef {Object} Enemy
 * @property {number} id
 * @property {'hunter' | 'shooter'} kind
 * @property {Vec2} pos
 * @property {Vec2} vel
 * @property {number} hp
 * @property {number} fireCooldown Segundos ate o proximo disparo (o cacador nao atira).
 * @property {number} [speedFactor]
 */

/**
 * Chefe. `id` entra no `hitIds` dos projeteis que atravessam. `pattern` 0 e o
 * leque e 1 e o anel; `patternTimer` e o tempo restante do padrao atual.
 * @typedef {Object} Boss
 * @property {number} id
 * @property {'miniBoss' | 'boss'} profile
 * @property {Vec2} pos
 * @property {Vec2} vel
 * @property {number} hp
 * @property {number} maxHp
 * @property {0 | 1} pattern
 * @property {number} patternTimer
 * @property {number} fireCooldown
 */

/**
 * Aproxima `vel` de `target` mudando no maximo `maxDelta` (px/s) no total.
 * @param {Vec2} vel
 * @param {Vec2} target
 * @param {number} maxDelta
 * @returns {Vec2}
 */
function approach(vel, target, maxDelta) {
  const dx = target.x - vel.x
  const dy = target.y - vel.y
  const d = Math.hypot(dx, dy)
  if (d <= maxDelta) return target
  return { x: vel.x + (dx / d) * maxDelta, y: vel.y + (dy / d) * maxDelta }
}

/**
 * Vetor unitario de `from` para `to` pelo caminho mais curto (com wrap), e a
 * distancia. Se os pontos coincidem, a direcao e (1, 0).
 * @param {Vec2} from
 * @param {Vec2} to
 * @param {{ width: number, height: number }} arena
 * @returns {{ dir: Vec2, dist: number }}
 */
function aim(from, to, arena) {
  const d = wrapDelta(to, from, arena)
  const dist = Math.hypot(d.x, d.y)
  return { dir: dist > 0 ? { x: d.x / dist, y: d.y / dist } : { x: 1, y: 0 }, dist }
}

/**
 * Projetil inimigo saindo de `from` na direcao `dir`.
 * @param {Vec2} from
 * @param {Vec2} dir
 * @param {number} startOffset Distancia da origem, para nascer fora do corpo.
 * @param {{ speed: number, range: number, damage: number }} p
 * @param {{ width: number, height: number }} arena
 * @returns {Projectile}
 */
function enemyShot(from, dir, startOffset, p, arena) {
  return {
    pos: wrap(add(from, scale(dir, startOffset)), arena),
    vel: scale(dir, p.speed),
    damage: p.damage,
    traveled: 0,
    range: p.range,
    piercingLeft: 0,
    bouncesLeft: 0,
    owner: 'enemy',
  }
}

/**
 * Atualiza um inimigo por `dt` (7.1, 7.2). Funcao pura.
 * - Cacador: acelera em direcao a nave (velocidade maxima `speed * speedFactor`) e nao atira.
 * - Atirador: se esta mais longe que `preferredDistance + tolerancia` se aproxima; se esta
 *   mais perto que `preferredDistance - tolerancia` se afasta; no meio, para. Atira na
 *   direcao da nave se ela esta a no maximo `range` e a recarga do inicio do passo
 *   terminou (`fireCooldown <= 0`); com recarga em andamento so a diminui por `dt`.
 * A direcao e a distancia usam o caminho mais curto com wrap.
 * @param {Enemy} e
 * @param {{ pos: Vec2 }} ship
 * @param {GameConfigType} cfg
 * @param {number} dt
 * @returns {{ enemy: Enemy, shots: Projectile[] }}
 */
export function stepEnemy(e, ship, cfg, dt) {
  const c = cfg.enemies[e.kind]
  const { dir, dist } = aim(e.pos, ship.pos, cfg.arena)
  const maxSpeed = c.speed * (e.speedFactor ?? 1)

  let desired = { x: 0, y: 0 }
  if (e.kind === 'hunter') {
    desired = scale(dir, maxSpeed)
  } else {
    const s = /** @type {import('./config.js').ShooterConfig} */ (c)
    if (dist > s.preferredDistance + s.distanceTolerance) desired = scale(dir, maxSpeed)
    else if (dist < s.preferredDistance - s.distanceTolerance) desired = scale(dir, -maxSpeed)
  }

  const vel = approach(e.vel, desired, c.accel * dt)
  const pos = wrap(add(e.pos, scale(vel, dt)), cfg.arena)

  if (e.kind !== 'shooter') return { enemy: { ...e, vel, pos }, shots: [] }

  const s = /** @type {import('./config.js').ShooterConfig} */ (c)
  if (e.fireCooldown > 0 || dist > s.range) {
    return { enemy: { ...e, vel, pos, fireCooldown: Math.max(0, e.fireCooldown - dt) }, shots: [] }
  }
  const shot = enemyShot(
    e.pos,
    dir,
    s.radius,
    { speed: s.projectileSpeed, range: s.projectileRange, damage: cfg.collision.enemyProjectileDamage },
    cfg.arena,
  )
  return { enemy: { ...e, vel, pos, fireCooldown: s.fireInterval }, shots: [shot] }
}

/**
 * Cria um chefe do perfil dado, com hp de `GameConfig` e padrao inicial 0 (leque).
 * @param {number} id
 * @param {'miniBoss' | 'boss'} profile
 * @param {Vec2} pos
 * @param {GameConfigType} [cfg]
 * @returns {Boss}
 */
export function makeBoss(id, profile, pos, cfg = GameConfig) {
  const hp = cfg.bosses[profile].hp
  return {
    id,
    profile,
    pos,
    vel: { x: 0, y: 0 },
    hp,
    maxHp: hp,
    pattern: 0,
    patternTimer: cfg.bosses.patternDuration,
    // Comeca com a recarga do leque para nao atirar no primeiro passo.
    fireCooldown: cfg.bosses.fan.fireInterval,
  }
}

/**
 * Atualiza o chefe por `dt` (8.2). Funcao pura.
 * - Move-se devagar em direcao a nave (`speed` do perfil).
 * - `patternTimer` diminui; ao chegar a zero, alterna leque (0) e anel (1) e reinicia o tempo.
 * - Dispara se `fireCooldown <= 0` no inicio do passo, com o padrao em vigor no inicio do passo:
 *   leque = `fanCount` projeteis abertos em `fan.spread` rad centrados na nave;
 *   anel = `ringCount` projeteis igualmente espacados em 360 graus.
 * @param {Boss} b
 * @param {{ pos: Vec2 }} ship
 * @param {GameConfigType} cfg
 * @param {number} dt
 * @returns {{ boss: Boss, shots: Projectile[] }}
 */
export function stepBoss(b, ship, cfg, dt) {
  const prof = cfg.bosses[b.profile]
  const { dir } = aim(b.pos, ship.pos, cfg.arena)

  const vel = approach(b.vel, scale(dir, prof.speed), prof.accel * dt)
  const pos = wrap(add(b.pos, scale(vel, dt)), cfg.arena)

  let pattern = b.pattern
  let patternTimer = b.patternTimer - dt
  if (patternTimer <= 0) {
    pattern = b.pattern === 0 ? 1 : 0
    patternTimer = cfg.bosses.patternDuration
  }

  if (b.fireCooldown > 0) {
    return { boss: { ...b, vel, pos, pattern, patternTimer, fireCooldown: Math.max(0, b.fireCooldown - dt) }, shots: [] }
  }

  const proj = {
    speed: cfg.bosses.projectileSpeed,
    range: cfg.bosses.projectileRange,
    damage: prof.projectileDamage,
  }
  /** @type {Projectile[]} */
  const shots = []
  let fireCooldown
  if (b.pattern === 0) {
    const n = prof.fanCount
    const base = Math.atan2(dir.y, dir.x)
    for (let i = 0; i < n; i++) {
      const a = base + (n > 1 ? (i / (n - 1) - 0.5) * cfg.bosses.fan.spread : 0)
      shots.push(enemyShot(b.pos, { x: Math.cos(a), y: Math.sin(a) }, prof.radius, proj, cfg.arena))
    }
    fireCooldown = cfg.bosses.fan.fireInterval
  } else {
    const n = prof.ringCount
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2
      shots.push(enemyShot(b.pos, { x: Math.cos(a), y: Math.sin(a) }, prof.radius, proj, cfg.arena))
    }
    fireCooldown = cfg.bosses.ring.fireInterval
  }
  return { boss: { ...b, vel, pos, pattern, patternTimer, fireCooldown }, shots }
}
