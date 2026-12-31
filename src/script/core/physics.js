import { add, scale, length, wrap } from './vec2.js'
import { GameConfig } from './config.js'

/**
 * @typedef {import('./vec2.js').Vec2} Vec2
 * @typedef {import('./config.js').ShipStats} ShipStats
 */

/**
 * Entrada da nave em um passo. `turn` vale -1, 0 ou 1; esquerda e direita
 * juntas chegam como 0 (as duas se anulam).
 * @typedef {Object} ShipInput
 * @property {-1 | 0 | 1} turn
 * @property {boolean} thrust
 * @property {boolean} fire
 * @property {boolean} [dash] Impulso (17). Ausente vale false.
 */

/**
 * Parte da nave usada pela física. O `Ship` completo do design tem mais campos,
 * que `stepShip` devolve intactos.
 * @typedef {Object} Ship
 * @property {Vec2} pos
 * @property {Vec2} vel
 * @property {number} angle Radianos, em [0, 2π).
 * @property {ShipStats} stats
 * @property {number} [dashTimer] Tempo restante do surto (s). Ausente vale 0.
 * @property {number} [dashCooldown] Recarga restante do Impulso (s). Ausente vale 0.
 * @property {Vec2} [dashDir] Direção do surto em andamento.
 * @property {number[]} [dashHitIds] Ids dos alvos já atingidos pelo Impulso com dano neste surto (um dano por alvo). Zerado a cada novo surto.
 * @property {number} [invulnerableFor] Invulnerabilidade restante (s). O Impulso fantasma a preenche ao iniciar o surto.
 * @property {number} [heat] Calor da arma. Ausente vale 0.
 * @property {number} [overheatTimer] Tempo restante do bloqueio por superaquecimento (s). Ausente vale 0.
 */

/**
 * Configuração de `stepShip`: só a arena (o `GameConfig` inteiro também serve).
 * @typedef {Object} ShipConfig
 * @property {{ width: number, height: number }} arena
 * @property {{ ghostCooldownBonus: number }} [dash] Opcional: sem ele vale GameConfig.dash.
 */

const TWO_PI = Math.PI * 2

/**
 * Atualiza a nave por `dt` segundos: rotação, propulsão, atrito, limite de
 * velocidade e posição com wrap. Devolve uma nova nave.
 * @template {Ship} S
 * @param {S} ship
 * @param {ShipInput} input
 * @param {ShipConfig} cfg
 * @param {number} dt
 * @returns {S}
 */
export function stepShip(ship, input, cfg, dt) {
  const { stats } = ship

  // 1.1: giro a velocidade angular constante, mantendo o ângulo em [0, 2π).
  let angle = (ship.angle + input.turn * stats.angularSpeed * dt) % TWO_PI
  if (angle < 0) angle += TWO_PI
  if (angle >= TWO_PI) angle = 0

  // 17: Impulso. Campos ausentes valem 0; sem os stats de impulso ele nunca ocorre.
  const dashDistance = stats.dashDistance ?? 0
  const dashDuration = stats.dashDuration ?? 0
  let dashTimer = ship.dashTimer ?? 0
  let dashCooldown = ship.dashCooldown ?? 0
  let dashDir = ship.dashDir ?? { x: 0, y: 0 }
  let dashStarted = false
  let invulnerableFor = ship.invulnerableFor

  // 17.1 e 17.3: só inicia fora de surto e com a recarga zerada; senão o comando é ignorado.
  if (input.dash && dashTimer <= 0 && dashCooldown <= 0 && dashDistance > 0 && dashDuration > 0) {
    dashTimer = dashDuration
    dashCooldown = stats.dashCooldownTime ?? 0
    dashDir = { x: Math.cos(angle), y: Math.sin(angle) }
    dashStarted = true
    // Impulso que desaparece (22.17): invulnerável durante o surto e recarga maior.
    if ((stats.dashGhost ?? 0) > 0) {
      dashCooldown += (cfg.dash ?? GameConfig.dash).ghostCooldownBonus
      invulnerableFor = Math.max(invulnerableFor ?? 0, dashDuration)
    }
  }
  // A recarga diminui a cada passo, em surto ou não, sem ficar negativa.
  dashCooldown = Math.max(0, dashCooldown - dt)

  let vel = ship.vel
  let moveTime = dt
  // Velocidade usada para mover neste passo (no último passo do surto, ainda a do surto).
  let moveVel = vel

  if (dashTimer > 0) {
    // Surto: velocidade fixa, sem atrito e sem limite de maxSpeed. O último passo
    // usa só o tempo restante, para a distância total ser exatamente dashDistance.
    moveTime = Math.min(dt, dashTimer)
    vel = scale(dashDir, dashDistance / dashDuration)
    moveVel = vel
    dashTimer -= moveTime
    if (dashTimer <= 0) {
      dashTimer = 0
      // 17.2: ao fim do surto, volta ao limite de velocidade normal.
      const s = length(vel)
      if (s > stats.maxSpeed) vel = scale(vel, stats.maxSpeed / s)
    }
  } else {
    if (input.thrust) {
      // 1.2: acelera na direção apontada.
      vel = add(vel, scale({ x: Math.cos(angle), y: Math.sin(angle) }, stats.accel * dt))
    } else {
      // 1.3: sem propulsão, o atrito reduz a velocidade aos poucos.
      vel = scale(vel, Math.max(0, 1 - stats.friction * dt))
    }
    // 1.4: limite do módulo da velocidade.
    const speed = length(vel)
    if (speed > stats.maxSpeed) vel = scale(vel, stats.maxSpeed / speed)
    moveVel = vel
  }

  // 1.5: posição com wrap, velocidade preservada.
  const pos = wrap(add(ship.pos, scale(moveVel, moveTime)), cfg.arena)

  // Só mexe nos campos do Impulso com dano/fantasma quando um surto começa neste passo.
  const started = dashStarted ? { dashHitIds: [], ...(invulnerableFor !== ship.invulnerableFor ? { invulnerableFor } : {}) } : {}
  return { ...ship, angle, vel, pos, dashTimer, dashCooldown, dashDir, ...started }
}

/**
 * Projétil, como no design. `traveled` é a distância já percorrida.
 * @typedef {Object} Projectile
 * @property {Vec2} pos
 * @property {Vec2} vel
 * @property {number} damage
 * @property {number} traveled
 * @property {number} range
 * @property {number} piercingLeft
 * @property {number} bouncesLeft
 * @property {number[]} [hitIds] Ids de alvos ja atingidos ao atravessar (evita acertar o mesmo alvo a cada passo). Ausente vale [].
 * @property {number} [blastDamage] Esfera: dano em area ao acertar um alvo (22.3). Ausente vale 0 (tiro comum).
 * @property {number} [blastRadius] Esfera: raio da explosao (px). Ausente vale 0.
 * @property {number} [turnRate] Tiro inimigo teleguiado: rad/s que a velocidade pode girar rumo a nave (Atirador Elite).
 * @property {number} [fuse] Bomba inimiga: segundos ate explodir em destrocos.
 * @property {{ count: number, speed: number, range: number, damage: number }} [debris] Destrocos da bomba.
 * @property {'ship' | 'enemy' | 'drone'} owner
 * @property {'shot' | 'rapid' | 'sphere' | 'bounce' | 'pierce' | 'multi'} [look] Aparência do tiro da nave (só desenho): ausente vale 'shot'.
 */

/**
 * Dispara a nave (2.1, 2.2). Só dispara se `fireCooldown <= 0` no início do
 * passo; com recarga em andamento o comando é ignorado e a recarga diminui por
 * `dt`. Os projéteis nascem na ponta da nave, na direção do ângulo. Com mais de
 * um projétil, eles se abrem em leque de `cfg.ship.multiShotSpread`.
 * @template {Ship & { fireCooldown?: number }} S
 * @param {S} ship
 * @param {ShipInput} input
 * @param {{ ship: { radius: number, multiShotSpread: number, rapidFireInterval: number } }} cfg
 * @param {number} dt
 * @returns {{ ship: S, projectiles: Projectile[] }}
 */
export function fireShip(ship, input, cfg, dt) {
  const { stats } = ship
  const cooldown = ship.fireCooldown ?? 0
  // Superaquecimento (2.6, 2.7): so existe com `heatCapacity` > 0; senao o calor e ignorado.
  const capacity = stats.heatCapacity ?? 0
  const heating = capacity > 0
  let heat = ship.heat ?? 0
  let overheat = ship.overheatTimer ?? 0
  const blocked = heating && overheat > 0

  if (!input.fire || cooldown > 0 || blocked) {
    const next = { ...ship, fireCooldown: Math.max(0, cooldown - dt) }
    if (!heating) return { ship: next, projectiles: [] }
    if (blocked) {
      // Travada: o bloqueio diminui; ao fim o calor volta a zero.
      overheat = Math.max(0, overheat - dt)
      if (overheat <= 0) heat = 0
    } else if (!input.fire) {
      // O calor se acumula enquanto o gatilho está apertado: só esfria ao soltar (acumulativo).
      heat = Math.max(0, heat - (stats.heatDecay ?? 0) * dt)
    }
    return { ship: { ...next, heat, overheatTimer: overheat }, projectiles: [] }
  }

  const count = stats.projectileCount
  const spread = cfg.ship.multiShotSpread
  const blastDamage = stats.projectileBlastDamage ?? 0
  // Esfera: explode ao acertar, nao atravessa nem rebate.
  const sphere = blastDamage > 0 ? { blastDamage, blastRadius: stats.projectileBlastRadius ?? 0 } : {}
  // Aparência por modificação (só desenho): esfera, metralhadora, rebatedor, perfurante, múltiplo.
  const look =
    blastDamage > 0 ? 'sphere'
    : stats.fireInterval <= cfg.ship.rapidFireInterval ? 'rapid'
    : (stats.projectileBounces ?? 0) > 0 ? 'bounce'
    : stats.piercing > 0 ? 'pierce'
    : count > 1 ? 'multi'
    : 'shot'
  const projectiles = []
  for (let i = 0; i < count; i++) {
    const offset = count > 1 ? (i / (count - 1) - 0.5) * spread : 0
    const a = ship.angle + offset
    const dir = { x: Math.cos(a), y: Math.sin(a) }
    projectiles.push({
      pos: add(ship.pos, scale(dir, cfg.ship.radius)),
      vel: scale(dir, stats.projectileSpeed),
      damage: stats.projectileDamage,
      traveled: 0,
      range: stats.projectileRange,
      piercingLeft: blastDamage > 0 ? 0 : stats.piercing,
      bouncesLeft: blastDamage > 0 ? 0 : (stats.projectileBounces ?? 0),
      owner: /** @type {const} */ ('ship'),
      look,
      ...sphere,
    })
  }
  const fired = { ...ship, fireCooldown: stats.fireInterval }
  if (!heating) return { ship: fired, projectiles }

  // Cada disparo soma calor; ao chegar ao limite a arma trava por `overheatTime`.
  heat += stats.heatPerShot ?? 0
  if (heat >= capacity) {
    const time = stats.overheatTime ?? 0
    if (time > 0) overheat = time
    else heat = 0
  }
  return { ship: { ...fired, heat, overheatTimer: overheat }, projectiles }
}

/**
 * Move o projétil por `dt` com wrap (2.5). Devolve `null` quando ele chega ao
 * alcance máximo (2.4): `traveled >= range`.
 * @param {Projectile} p
 * @param {{ arena: { width: number, height: number } }} cfg
 * @param {number} dt
 * @returns {Projectile | null}
 */
export function stepProjectile(p, cfg, dt) {
  const traveled = p.traveled + length(p.vel) * dt
  if (traveled >= p.range) return null
  return { ...p, traveled, pos: wrap(add(p.pos, scale(p.vel, dt)), cfg.arena) }
}
