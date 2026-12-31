import { GameConfig } from './config.js'
import { add, scale, wrap, wrapDelta } from './vec2.js'
import { stepProjectile } from './physics.js'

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
 * Chefe ou mini chefe. `profile` e o id em `GameConfig.bosses` (`scouterMaster`, `attacker`,
 * `motherShip`, `eliteHunter`, `eliteShooter`). `id` entra no `hitIds` dos projeteis que atravessam.
 * Estado dos padroes: `stage` (1 a 3, pela faixa de vida; mini chefes ficam na 1), `phase` (subestado
 * do padrao), `timer` (s restantes da fase), `angle` (rad: giro dos tiros ou rumo da investida),
 * `spin` (+1 horario, -1 anti-horario), `side` (-1 esquerda, +1 direita; Nave Mae), `count`
 * (contador: tiros, canto atual, ponto de aparicao), `hidden` (escondido: invulneravel e sem colisao).
 * @typedef {Object} Boss
 * @property {number} id
 * @property {string} profile
 * @property {Vec2} pos
 * @property {Vec2} vel
 * @property {number} hp
 * @property {number} maxHp
 * @property {1 | 2 | 3} stage
 * @property {string} phase
 * @property {number} timer
 * @property {number} angle
 * @property {1 | -1} spin
 * @property {-1 | 1} side
 * @property {number} count
 * @property {boolean} hidden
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

/** Direcao unitaria de um angulo. @param {number} a @returns {Vec2} */
const dirOf = (a) => ({ x: Math.cos(a), y: Math.sin(a) })

/**
 * Id de perfil padrao de um nivel (`'boss'` ou `'miniBoss'`): o primeiro de `cfg.bosses.tiers`.
 * Usado quando o no do mapa nao traz `profile`.
 * @param {'boss' | 'miniBoss'} tier
 * @param {GameConfigType} [cfg]
 * @returns {string}
 */
export function defaultBossProfile(tier, cfg = GameConfig) {
  return cfg.bosses.tiers[tier][0]
}

/**
 * Nivel ('boss' ou 'miniBoss') de um chefe, lido do perfil em `GameConfig`.
 * @param {{ profile: string }} b
 * @param {GameConfigType} [cfg]
 * @returns {'boss' | 'miniBoss'}
 */
export function bossTier(b, cfg = GameConfig) {
  return cfg.bosses[b.profile].tier
}

/**
 * Etapa do chefe (1 a 3) pela faixa de vida: acima de `stageThresholds[0]` e a 1, acima de
 * `stageThresholds[1]` a 2, abaixo a 3. Mini chefes tem sempre etapa 1.
 * @param {{ profile: string, hp: number, maxHp: number }} b
 * @param {GameConfigType} [cfg]
 * @returns {1 | 2 | 3}
 */
export function bossStage(b, cfg = GameConfig) {
  if (bossTier(b, cfg) !== 'boss') return 1
  const f = b.hp / b.maxHp
  const [t1, t2] = cfg.bosses.stageThresholds
  return f > t1 ? 1 : f > t2 ? 2 : 3
}

/**
 * Campos de estado que valem ao entrar numa etapa (recarga cheia para nao atirar de imediato).
 * @param {string} profile
 * @param {1 | 2 | 3} stage
 * @param {GameConfigType} cfg
 * @returns {Pick<Boss, 'stage' | 'phase' | 'timer' | 'hidden' | 'fireCooldown' | 'count' | 'spin'>}
 */
function stageFields(profile, stage, cfg) {
  const p = cfg.bosses[profile]
  const base = { stage, phase: 'idle', timer: 0, hidden: false, fireCooldown: 0, count: 0, spin: 1 }
  switch (profile) {
    case 'scouterMaster':
      if (stage === 1) return { ...base, phase: 'visible', timer: p.spiral.visibleTime, fireCooldown: p.spiral.fireInterval }
      if (stage === 2) return { ...base, fireCooldown: p.corners.fireInterval }
      return { ...base, phase: 'cw', timer: p.spin.phaseTime, fireCooldown: p.spin.fireInterval }
    case 'attacker':
      if (stage === 1) return { ...base, fireCooldown: p.diagonals.fireInterval }
      if (stage === 2) return { ...base, fireCooldown: p.bombs.fireInterval }
      return { ...base, fireCooldown: p.bounce.fireInterval }
    case 'motherShip':
      if (stage === 1) return { ...base, fireCooldown: p.fans.fireInterval }
      if (stage === 2) return { ...base, fireCooldown: p.summon.fanInterval, timer: p.summon.interval / 2 }
      return { ...base, phase: 'visible', timer: p.phasing.visibleTime, fireCooldown: p.phasing.fireInterval }
    case 'eliteHunter':
      return { ...base, phase: 'chase', timer: p.chaseTime }
    default:
      return { ...base, fireCooldown: p.fireInterval }
  }
}

/**
 * Cria um chefe ou mini chefe do perfil `profile` (id de `GameConfig.bosses`, ex. `'scouterMaster'`).
 * Aceita tambem `'boss'` e `'miniBoss'` e usa o primeiro perfil do nivel (`defaultBossProfile`).
 * @param {number} id
 * @param {string} profile
 * @param {Vec2} pos
 * @param {GameConfigType} [cfg]
 * @returns {Boss}
 */
export function makeBoss(id, profile, pos, cfg = GameConfig) {
  const pid = cfg.bosses[profile]?.tier ? profile : defaultBossProfile(/** @type {any} */ (profile), cfg)
  const hp = cfg.bosses[pid].hp
  return {
    id,
    profile: pid,
    pos,
    vel: { x: 0, y: 0 },
    hp,
    maxHp: hp,
    angle: 0,
    side: pos.x < cfg.arena.width / 2 ? -1 : 1,
    ...stageFields(pid, 1, cfg),
  }
}

/**
 * Anda em direcao a `target` (caminho mais curto com wrap) na velocidade `speed`; para dentro de 4 px.
 * @param {Boss} b
 * @param {Vec2} target
 * @param {number} speed
 * @param {number} accel
 * @param {GameConfigType} cfg
 * @param {number} dt
 * @returns {{ vel: Vec2, pos: Vec2 }}
 */
function moveToward(b, target, speed, accel, cfg, dt) {
  const { dir, dist } = aim(b.pos, target, cfg.arena)
  const desired = dist < 4 ? { x: 0, y: 0 } : scale(dir, Math.min(speed, dist / dt))
  const vel = approach(b.vel, desired, accel * dt)
  return { vel, pos: wrap(add(b.pos, scale(vel, dt)), cfg.arena) }
}

/**
 * Tiros em leque de `n` projeteis abertos em `spread` rad, centrados em `base`.
 * @param {Vec2} from @param {number} base @param {number} n @param {number} spread
 * @param {number} offset @param {{ speed: number, range: number, damage: number }} proj
 * @param {GameConfigType} cfg
 * @returns {Projectile[]}
 */
function fan(from, base, n, spread, offset, proj, cfg) {
  /** @type {Projectile[]} */
  const out = []
  for (let i = 0; i < n; i++) {
    const a = base + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0)
    out.push(enemyShot(from, dirOf(a), offset, proj, cfg.arena))
  }
  return out
}

/**
 * Tiros em anel: `n` projeteis igualmente espacados, a partir de `start` rad.
 * @param {Vec2} from @param {number} start @param {number} n
 * @param {number} offset @param {{ speed: number, range: number, damage: number }} proj
 * @param {GameConfigType} cfg
 * @returns {Projectile[]}
 */
function ring(from, start, n, offset, proj, cfg) {
  /** @type {Projectile[]} */
  const out = []
  for (let i = 0; i < n; i++) out.push(enemyShot(from, dirOf(start + (i / n) * Math.PI * 2), offset, proj, cfg.arena))
  return out
}

/**
 * Escolhe um indice diferente de `current`: sorteia com `rng` se houver, senao avanca ciclicamente.
 * @param {number} length @param {number} current @param {number} count
 * @param {import('./rng.js').Rng | undefined} rng
 * @returns {number}
 */
function pickIndex(length, current, count, rng) {
  if (length <= 1) return 0
  if (!rng) return (count + 1) % length
  const k = Math.min(length - 2, Math.floor(rng.next() * (length - 1)))
  return k >= current ? k + 1 : k
}

/**
 * Contexto opcional de `stepBoss`: `rng` (sorteios), `hunters` (cacadores vivos, para o teto da
 * Nave Mae) e `projectiles` (para o Atirador Elite desviar dos tiros da nave).
 * @typedef {{ rng?: import('./rng.js').Rng, hunters?: number, projectiles?: Projectile[] }} BossContext
 * @typedef {{ boss: Boss, shots: Projectile[], spawns: Array<{ kind: 'hunter', pos: Vec2 }>, pull: Vec2 | null }} BossStep
 */

/**
 * Atualiza o chefe por `dt` (8.2). Funcao pura. A etapa (1 a 3) vem da faixa de vida; ao mudar,
 * o estado do padrao reinicia. Devolve os tiros (`owner: 'enemy'`), `spawns` (inimigos a criar,
 * quem chama da o id) e `pull` (variacao de velocidade a somar na nave neste passo, ou null).
 * Perfis: `scouterMaster`, `attacker`, `motherShip` (chefes, 3 etapas) e `eliteHunter`,
 * `eliteShooter` (mini chefes). Com `hidden` o chefe esta invulneravel e sem colisao.
 * @param {Boss} b
 * @param {{ pos: Vec2 }} ship
 * @param {GameConfigType} cfg
 * @param {number} dt
 * @param {BossContext} [ctx]
 * @returns {BossStep}
 */
export function stepBoss(b, ship, cfg, dt, ctx = {}) {
  const stage = bossStage(b, cfg)
  const cur = stage !== (b.stage ?? 1) ? { ...b, ...stageFields(b.profile, stage, cfg) } : b
  /** @type {BossStep} */
  const out = { boss: cur, shots: [], spawns: [], pull: null }
  switch (b.profile) {
    case 'scouterMaster': return stepScouter(cur, ship, cfg, dt, ctx, out)
    case 'attacker': return stepAttacker(cur, ship, cfg, dt, out)
    case 'motherShip': return stepMotherShip(cur, ship, cfg, dt, ctx, out)
    case 'eliteHunter': return stepEliteHunter(cur, ship, cfg, dt, out)
    case 'eliteShooter': return stepEliteShooter(cur, ship, cfg, dt, ctx, out)
    default: throw new Error('perfil de chefe desconhecido: ' + b.profile)
  }
}

/** @param {Boss} b @param {GameConfigType} cfg */
const proj = (b, cfg) => {
  const p = cfg.bosses[b.profile]
  return { speed: p.projectileSpeed, range: p.projectileRange, damage: p.projectileDamage }
}

/** Centro da arena. @param {GameConfigType} cfg @returns {Vec2} */
const center = (cfg) => ({ x: cfg.arena.width / 2, y: cfg.arena.height / 2 })

/** @type {(b: Boss, ship: { pos: Vec2 }, cfg: GameConfigType, dt: number, ctx: BossContext, out: BossStep) => BossStep} */
function stepScouter(b, ship, cfg, dt, ctx, out) {
  const p = cfg.bosses.scouterMaster
  const pr = proj(b, cfg)
  const ready = b.fireCooldown <= 0
  let cooldown = Math.max(0, b.fireCooldown - dt)

  if (b.stage === 1) {
    // Aparece e some: escondido = invulneravel e sem colisao; reaparece em outro ponto.
    let { phase, timer, hidden, pos, angle, count } = b
    let shots = /** @type {Projectile[]} */ ([])
    timer -= dt
    if (phase === 'visible') {
      if (ready) {
        shots = ring(pos, angle, p.spiral.arms, p.radius, pr, cfg)
        angle += p.spiral.turnStep
        cooldown = p.spiral.fireInterval
      }
      if (timer <= 0) {
        phase = 'hidden'
        hidden = true
        timer = p.spiral.hiddenTime
      }
    } else if (timer <= 0) {
      const i = pickIndex(p.appearPoints.length, count % p.appearPoints.length, count, ctx.rng)
      const pt = p.appearPoints[i]
      pos = { x: pt.x * cfg.arena.width, y: pt.y * cfg.arena.height }
      count = i
      phase = 'visible'
      hidden = false
      timer = p.spiral.visibleTime
      cooldown = p.spiral.fireInterval
    }
    return { ...out, boss: { ...b, vel: { x: 0, y: 0 }, pos, phase, timer, hidden, angle, count, fireCooldown: cooldown }, shots }
  }

  const m = moveToward(b, center(cfg), p.speed, p.accel, cfg, dt)
  if (b.stage === 2) {
    let { count } = b
    let shots = /** @type {Projectile[]} */ ([])
    if (ready) {
      const { width: w, height: h } = cfg.arena
      // Cantos recuados (inset): com o wrap, os quatro cantos da borda sao o mesmo ponto.
      const i = p.corners.inset
      const corner = [{ x: i, y: i }, { x: w - i, y: i }, { x: w - i, y: h - i }, { x: i, y: h - i }][count % 4]
      const { dir } = aim(corner, ship.pos, cfg.arena)
      shots = fan(corner, Math.atan2(dir.y, dir.x), p.corners.fanCount, p.corners.spread, 0, pr, cfg)
      count++
      cooldown = p.corners.fireInterval
    }
    return { ...out, boss: { ...b, ...m, count, fireCooldown: cooldown }, shots }
  }

  // Etapa 3: no meio, atira girando; horario (spin 1) e depois anti-horario (spin -1).
  let { angle, spin, timer } = b
  let shots = /** @type {Projectile[]} */ ([])
  if (ready) {
    shots = ring(b.pos, angle, p.spin.arms, p.radius, pr, cfg)
    angle += spin * p.spin.turnStep
    cooldown = p.spin.fireInterval
  }
  timer -= dt
  if (timer <= 0) {
    spin = -spin
    timer = p.spin.phaseTime
  }
  return { ...out, boss: { ...b, ...m, angle, spin, timer, phase: spin > 0 ? 'cw' : 'ccw', fireCooldown: cooldown }, shots }
}

/** @type {(b: Boss, ship: { pos: Vec2 }, cfg: GameConfigType, dt: number, out: BossStep) => BossStep} */
function stepAttacker(b, ship, cfg, dt, out) {
  const p = cfg.bosses.attacker
  const pr = proj(b, cfg)
  const ready = b.fireCooldown <= 0
  let cooldown = Math.max(0, b.fireCooldown - dt)
  /** @type {Projectile[]} */
  let shots = []

  if (b.stage === 1) {
    // Parado no meio, atirando pelas quinas (as quatro diagonais).
    const m = moveToward(b, center(cfg), p.speed, p.accel, cfg, dt)
    if (ready) {
      for (let k = 0; k < 4; k++) {
        const base = Math.PI / 4 + (k * Math.PI) / 2
        shots.push(...fan(b.pos, base, p.diagonals.perCorner, p.diagonals.spread, p.radius, pr, cfg))
      }
      cooldown = p.diagonals.fireInterval
    }
    return { ...out, boss: { ...b, ...m, fireCooldown: cooldown }, shots }
  }

  if (b.stage === 2) {
    // Bombas na direcao da nave: explodem em destrocos quando o pavio acaba (ver `stepEnemyProjectile`).
    const m = moveToward(b, ship.pos, p.speed, p.accel, cfg, dt)
    if (ready) {
      const { dir } = aim(b.pos, ship.pos, cfg.arena)
      const bomb = enemyShot(b.pos, dir, p.radius, { speed: p.bombs.bombSpeed, range: p.bombs.bombSpeed * p.bombs.fuse * 4, damage: p.projectileDamage }, cfg.arena)
      shots = [{ ...bomb, fuse: p.bombs.fuse, debris: { count: p.bombs.debrisCount, speed: p.bombs.debrisSpeed, range: p.bombs.debrisRange, damage: p.projectileDamage } }]
      cooldown = p.bombs.fireInterval
    }
    return { ...out, boss: { ...b, ...m, fireCooldown: cooldown }, shots }
  }

  // Etapa 3: quica pelas bordas (sem wrap) e atira girando.
  let vel = b.vel
  const sp = Math.hypot(vel.x, vel.y)
  vel = sp < 1 ? scale(dirOf(Math.PI / 4), p.bounce.speed) : scale(vel, p.bounce.speed / sp)
  let x = b.pos.x + vel.x * dt
  let y = b.pos.y + vel.y * dt
  const { width: w, height: h } = cfg.arena
  if (x < p.radius) { x = p.radius; vel = { x: Math.abs(vel.x), y: vel.y } }
  else if (x > w - p.radius) { x = w - p.radius; vel = { x: -Math.abs(vel.x), y: vel.y } }
  if (y < p.radius) { y = p.radius; vel = { x: vel.x, y: Math.abs(vel.y) } }
  else if (y > h - p.radius) { y = h - p.radius; vel = { x: vel.x, y: -Math.abs(vel.y) } }
  let { angle } = b
  if (ready) {
    shots = ring(b.pos, angle, p.bounce.arms, p.radius, pr, cfg)
    angle += p.bounce.turnStep
    cooldown = p.bounce.fireInterval
  }
  return { ...out, boss: { ...b, vel, pos: { x, y }, angle, fireCooldown: cooldown }, shots }
}

/** @type {(b: Boss, ship: { pos: Vec2 }, cfg: GameConfigType, dt: number, ctx: BossContext, out: BossStep) => BossStep} */
function stepMotherShip(b, ship, cfg, dt, ctx, out) {
  const p = cfg.bosses.motherShip
  const pr = proj(b, cfg)
  const { width: w, height: h } = cfg.arena
  const edgeX = (/** @type {number} */ side) => (side < 0 ? p.edgeMargin : w - p.edgeMargin)
  const ready = b.fireCooldown <= 0
  let cooldown = Math.max(0, b.fireCooldown - dt)
  /** @type {Projectile[]} */
  let shots = []
  const toShip = () => {
    const { dir } = aim(b.pos, ship.pos, cfg.arena)
    return Math.atan2(dir.y, dir.x)
  }

  if (b.stage === 3) {
    // Some e reaparece nos lados (esquerdo e direito, alternando).
    let { phase, timer, hidden, side, pos } = b
    timer -= dt
    if (phase === 'visible') {
      if (ready) {
        shots = fan(b.pos, toShip(), p.phasing.fanCount, p.phasing.spread, p.radius, pr, cfg)
        cooldown = p.phasing.fireInterval
      }
      if (timer <= 0) { phase = 'hidden'; hidden = true; timer = p.phasing.hiddenTime }
    } else if (timer <= 0) {
      side = -side
      pos = { x: edgeX(side), y: h / 2 }
      phase = 'visible'
      hidden = false
      timer = p.phasing.visibleTime
      cooldown = p.phasing.fireInterval
    }
    return { ...out, boss: { ...b, vel: { x: 0, y: 0 }, pos, phase, timer, hidden, side, fireCooldown: cooldown }, shots }
  }

  // Etapas 1 e 2: encostada num lado, acompanha a altura da nave e solta leques.
  const m = moveToward(b, { x: edgeX(b.side), y: ship.pos.y }, p.speed, p.accel, cfg, dt)
  if (ready) {
    shots = fan(b.pos, toShip(), p.fans.fanCount, p.fans.spread, p.radius, pr, cfg)
    cooldown = b.stage === 2 ? p.summon.fanInterval : p.fans.fireInterval
  }
  let timer = b.timer
  /** @type {Array<{ kind: 'hunter', pos: Vec2 }>} */
  const spawns = []
  if (b.stage === 2) {
    timer -= dt
    if (timer <= 0) {
      const room = Math.max(0, p.summon.maxAlive - (ctx.hunters ?? 0))
      const n = Math.min(p.summon.count, room)
      for (let k = 0; k < n; k++) {
        const dy = (k - (n - 1) / 2) * 60
        spawns.push({ kind: 'hunter', pos: wrap({ x: b.pos.x - b.side * (p.radius + 24), y: b.pos.y + dy }, cfg.arena) })
      }
      timer = p.summon.interval
    }
  }
  return { ...out, boss: { ...b, ...m, timer, fireCooldown: cooldown }, shots, spawns }
}

/** @type {(b: Boss, ship: { pos: Vec2 }, cfg: GameConfigType, dt: number, out: BossStep) => BossStep} */
function stepEliteHunter(b, ship, cfg, dt, out) {
  const p = cfg.bosses.eliteHunter
  const { dir, dist } = aim(b.pos, ship.pos, cfg.arena)
  // Atracao: puxa a nave para o batedor, mais forte quanto mais perto (variacao de velocidade neste passo).
  const pull = dist < p.pull.radius ? scale(scale(dir, -1), p.pull.accel * (1 - dist / p.pull.radius) * dt) : null
  /** @type {Projectile[]} */
  let shots = []
  let { phase, timer, angle } = b
  let vel = b.vel
  let pos = b.pos
  timer -= dt

  if (phase === 'chase') {
    const m = moveToward(b, ship.pos, p.speed, p.accel, cfg, dt)
    vel = m.vel
    pos = m.pos
    if (timer <= 0) { phase = 'telegraph'; timer = p.telegraphTime }
  } else if (phase === 'telegraph') {
    // Aviso: para e mira (a direcao trava ao fim do aviso).
    angle = Math.atan2(dir.y, dir.x)
    vel = approach(b.vel, { x: 0, y: 0 }, p.accel * 3 * dt)
    pos = wrap(add(b.pos, scale(vel, dt)), cfg.arena)
    if (timer <= 0) { phase = 'charge'; timer = p.chargeTime }
  } else if (phase === 'charge') {
    vel = scale(dirOf(angle), p.chargeSpeed)
    pos = wrap(add(b.pos, scale(vel, dt)), cfg.arena)
    if (timer <= 0) {
      // Fim da investida: onda de projeteis lentos.
      shots = ring(pos, 0, p.wave.count, p.radius, proj(b, cfg), cfg)
      phase = 'recover'
      timer = p.recoverTime
      vel = { x: 0, y: 0 }
    }
  } else {
    vel = approach(b.vel, { x: 0, y: 0 }, p.accel * 3 * dt)
    pos = wrap(add(b.pos, scale(vel, dt)), cfg.arena)
    if (timer <= 0) { phase = 'chase'; timer = p.chaseTime }
  }
  return { ...out, boss: { ...b, vel, pos, phase, timer, angle }, shots, pull }
}

/** @type {(b: Boss, ship: { pos: Vec2 }, cfg: GameConfigType, dt: number, ctx: BossContext, out: BossStep) => BossStep} */
function stepEliteShooter(b, ship, cfg, dt, ctx, out) {
  const p = cfg.bosses.eliteShooter
  const { dir, dist } = aim(b.pos, ship.pos, cfg.arena)

  // Desvio: o tiro da nave mais proximo que vem na direcao do chefe empurra-o de lado.
  let desired = { x: 0, y: 0 }
  if (dist > p.preferredDistance + p.distanceTolerance) desired = scale(dir, p.speed)
  else if (dist < p.preferredDistance - p.distanceTolerance) desired = scale(dir, -p.speed)
  let best = Infinity
  for (const s of ctx.projectiles ?? []) {
    if (s.owner === 'enemy') continue
    const d = wrapDelta(b.pos, s.pos, cfg.arena)
    const r = Math.hypot(d.x, d.y)
    const sp = Math.hypot(s.vel.x, s.vel.y)
    if (r >= p.dodgeRadius || r >= best || sp === 0 || d.x * s.vel.x + d.y * s.vel.y <= 0) continue
    best = r
    const perp = { x: -s.vel.y / sp, y: s.vel.x / sp }
    const sign = perp.x * d.x + perp.y * d.y >= 0 ? 1 : -1
    desired = scale(perp, sign * p.dodgeSpeed)
  }
  const vel = approach(b.vel, desired, p.accel * dt)
  const pos = wrap(add(b.pos, scale(vel, dt)), cfg.arena)

  if (b.fireCooldown > 0) return { ...out, boss: { ...b, vel, pos, fireCooldown: Math.max(0, b.fireCooldown - dt) } }
  // A cada `guidedEvery` tiros, um e meio teleguiado; nenhum some por alcance curto.
  const guided = (b.count + 1) % p.guidedEvery === 0
  const base = enemyShot(b.pos, dir, p.radius, { speed: guided ? p.guidedSpeed : p.projectileSpeed, range: p.projectileRange, damage: p.projectileDamage }, cfg.arena)
  const shot = guided ? { ...base, turnRate: p.turnRate } : base
  return { ...out, boss: { ...b, vel, pos, count: b.count + 1, fireCooldown: p.fireInterval }, shots: [shot] }
}

/**
 * Passo de um projetil inimigo especial (tiro teleguiado `turnRate` ou bomba `fuse`). Teleguiado:
 * gira a velocidade ate `turnRate` rad/s rumo a nave, mantendo o modulo. Bomba: o pavio diminui e,
 * ao acabar, o projetil some e solta `debris.count` destrocos em anel (projeteis `enemy`).
 * Devolve a lista de projeteis que ficam (0, 1 ou os destrocos).
 * @param {Projectile} p
 * @param {{ pos: Vec2 }} ship
 * @param {GameConfigType} cfg
 * @param {number} dt
 * @returns {Projectile[]}
 */
export function stepEnemyProjectile(p, ship, cfg, dt) {
  let cur = p
  if ((p.turnRate ?? 0) > 0) {
    const sp = Math.hypot(p.vel.x, p.vel.y)
    const d = wrapDelta(ship.pos, p.pos, cfg.arena)
    if (sp > 0 && (d.x !== 0 || d.y !== 0)) {
      let diff = Math.atan2(d.y, d.x) - Math.atan2(p.vel.y, p.vel.x)
      diff = Math.atan2(Math.sin(diff), Math.cos(diff))
      const turn = Math.max(-p.turnRate * dt, Math.min(p.turnRate * dt, diff))
      const a = Math.atan2(p.vel.y, p.vel.x) + turn
      cur = { ...p, vel: scale(dirOf(a), sp) }
    }
  }
  const moved = stepProjectile(cur, cfg, dt)
  if (!moved) return []
  if (moved.fuse === undefined) return [moved]
  const fuse = moved.fuse - dt
  if (fuse > 0) return [{ ...moved, fuse }]
  const d = moved.debris
  if (!d) return []
  return ring(moved.pos, 0, d.count, 0, { speed: d.speed, range: d.range, damage: d.damage }, cfg)
}