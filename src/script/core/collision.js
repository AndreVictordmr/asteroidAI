import { GameConfig } from './config.js'
import { splitAsteroid } from './asteroids.js'
import { pointsFor } from './scoring.js'
import { scale, wrap, wrapDelta } from './vec2.js'

/**
 * @typedef {import('./vec2.js').Vec2} Vec2
 * @typedef {import('./asteroids.js').Asteroid} Asteroid
 * @typedef {import('./enemies.js').Enemy} Enemy
 * @typedef {import('./enemies.js').Boss} Boss
 * @typedef {import('./physics.js').Projectile} Projectile
 * @typedef {import('./config.js').GameConfig} GameConfigType
 */

/**
 * Nave com os campos de vida usados pelas colisoes (alem dos de `physics.js`).
 * @typedef {import('./physics.js').Ship & { hp: number, maxHp: number, invulnerableFor: number, shieldCooldown?: number }} CombatShip
 */

/**
 * Parte do `RunState` do design usada em combate. `boss` e null fora dos nos de
 * chefe (ausente tambem vale null). `nextId` e o proximo id livre; ids de
 * asteroides, inimigos e chefe nunca se repetem (o `nextId` serve aos fragmentos
 * de asteroide criados na divisao).
 * @typedef {Object} GameState
 * @property {CombatShip} ship
 * @property {Asteroid[]} asteroids
 * @property {Enemy[]} enemies
 * @property {Boss | null} [boss]
 * @property {Projectile[]} projectiles
 * @property {import('./drones.js').Drone[]} [drones] Drones da nave. Ausente vale [].
 * @property {number} score
 * @property {number} [coins] Moeda da corrida (10.1). Ausente vale 0; só `step` a soma.
 * @property {'playing' | 'waveCleared' | 'nodeCleared' | 'ended'} phase
 * @property {number} nextId
 */

/**
 * Colisao detectada. Os numeros sao indices nas listas do estado em que a
 * deteccao rodou; `resolveCollisions` deve receber esse mesmo estado.
 * @typedef {{ type: 'projectileAsteroid', projectile: number, asteroid: number }
 *   | { type: 'projectileEnemy', projectile: number, enemy: number }
 *   | { type: 'projectileBoss', projectile: number }
 *   | { type: 'shipAsteroid', asteroid: number }
 *   | { type: 'shipEnemy', enemy: number }
 *   | { type: 'shipBoss' }
 *   | { type: 'shipProjectile', projectile: number }
 *   | { type: 'guardHit', drone: number, target: 'asteroid' | 'enemy' | 'boss', index: number }
 *   | { type: 'dashHit', target: 'asteroid' | 'enemy' | 'boss', index: number }} Collision
 */

/**
 * @typedef {{ type: 'explosion', at: Vec2, source: 'asteroid' | 'enemy' | 'boss' }
 *   | { type: 'shipDamaged' }
 *   | { type: 'shieldAbsorbed' }
 *   | { type: 'bossDefeated', profile: string, tier: 'miniBoss' | 'boss' }
 *   | { type: 'runEnded' }} CollisionEvent
 */

/**
 * Dois circulos se tocam quando a distancia (com wrap) e menor que a soma dos raios.
 * @param {Vec2} pa
 * @param {number} ra
 * @param {Vec2} pb
 * @param {number} rb
 * @param {{ width: number, height: number }} arena
 * @returns {boolean}
 */
function overlaps(pa, ra, pb, rb, arena) {
  const d = wrapDelta(pa, pb, arena)
  const r = ra + rb
  return d.x * d.x + d.y * d.y < r * r
}

/**
 * Detecta colisoes circulo contra circulo, com wrap (nao altera o estado):
 * - projetil da nave ou do drone contra asteroide, inimigo e chefe (pula alvos ja atravessados);
 * - nave contra asteroide, inimigo e chefe;
 * - nave contra projetil inimigo.
 * @param {GameState} state
 * @param {GameConfigType} [cfg]
 * @returns {Collision[]}
 */
export function detectCollisions(state, cfg = GameConfig) {
  /** @type {Collision[]} */
  const hits = []
  const { arena } = cfg
  const pr = cfg.collision.projectileRadius
  const boss = state.boss && !state.boss.hidden ? state.boss : null

  state.projectiles.forEach((p, i) => {
    if (p.owner === 'enemy') {
      if (overlaps(p.pos, pr, state.ship.pos, cfg.ship.radius, arena)) {
        hits.push({ type: 'shipProjectile', projectile: i })
      }
      return
    }
    state.asteroids.forEach((a, j) => {
      if (p.hitIds?.includes(a.id)) return
      if (overlaps(p.pos, pr, a.pos, a.radius, arena)) {
        hits.push({ type: 'projectileAsteroid', projectile: i, asteroid: j })
      }
    })
    state.enemies.forEach((e, j) => {
      if (p.hitIds?.includes(e.id)) return
      if (overlaps(p.pos, pr, e.pos, cfg.enemies[e.kind].radius, arena)) {
        hits.push({ type: 'projectileEnemy', projectile: i, enemy: j })
      }
    })
    if (boss && !p.hitIds?.includes(boss.id)) {
      if (overlaps(p.pos, pr, boss.pos, cfg.bosses[boss.profile].radius, arena)) {
        hits.push({ type: 'projectileBoss', projectile: i })
      }
    }
  })

  state.asteroids.forEach((a, j) => {
    if (overlaps(state.ship.pos, cfg.ship.radius, a.pos, a.radius, arena)) {
      hits.push({ type: 'shipAsteroid', asteroid: j })
    }
  })

  state.enemies.forEach((e, j) => {
    if (overlaps(state.ship.pos, cfg.ship.radius, e.pos, cfg.enemies[e.kind].radius, arena)) {
      hits.push({ type: 'shipEnemy', enemy: j })
    }
  })

  if (boss && overlaps(state.ship.pos, cfg.ship.radius, boss.pos, cfg.bosses[boss.profile].radius, arena)) {
    hits.push({ type: 'shipBoss' })
  }

  // Drone de protecao girando: toca asteroide, inimigo e chefe ainda nao atingidos neste giro.
  const gr = cfg.drones.guard.radius
  ;(state.drones ?? []).forEach((d, i) => {
    if (d.kind !== 'guard' || d.phase !== 'spin') return
    const seen = d.hitIds ?? []
    state.asteroids.forEach((a, j) => {
      if (!seen.includes(a.id) && overlaps(d.pos, gr, a.pos, a.radius, arena)) hits.push({ type: 'guardHit', drone: i, target: 'asteroid', index: j })
    })
    state.enemies.forEach((e, j) => {
      if (!seen.includes(e.id) && overlaps(d.pos, gr, e.pos, cfg.enemies[e.kind].radius, arena)) hits.push({ type: 'guardHit', drone: i, target: 'enemy', index: j })
    })
    if (boss && !seen.includes(boss.id) && overlaps(d.pos, gr, boss.pos, cfg.bosses[boss.profile].radius, arena)) {
      hits.push({ type: 'guardHit', drone: i, target: 'boss', index: 0 })
    }
  })

  // Impulso com dano (22.17): durante o surto, a nave fere asteroide, inimigo e chefe tocados,
  // uma vez por alvo por surto (`ship.dashHitIds`).
  const ship = state.ship
  if ((ship.dashTimer ?? 0) > 0 && (ship.stats.dashContactDamage ?? 0) > 0) {
    const seen = ship.dashHitIds ?? []
    const sr = cfg.ship.radius
    state.asteroids.forEach((a, j) => {
      if (!seen.includes(a.id) && overlaps(ship.pos, sr, a.pos, a.radius, arena)) hits.push({ type: 'dashHit', target: 'asteroid', index: j })
    })
    state.enemies.forEach((e, j) => {
      if (!seen.includes(e.id) && overlaps(ship.pos, sr, e.pos, cfg.enemies[e.kind].radius, arena)) hits.push({ type: 'dashHit', target: 'enemy', index: j })
    })
    if (boss && !seen.includes(boss.id) && overlaps(ship.pos, sr, boss.pos, cfg.bosses[boss.profile].radius, arena)) {
      hits.push({ type: 'dashHit', target: 'boss', index: 0 })
    }
  }

  return hits
}

/**
 * Aplica um impacto de perigo na nave (4.2, 4.3, 4.4). Sem efeito se a nave
 * esta invulneravel.
 *
 * Aplica o dano ja sem escudo: o escudo de impacto (22.7 a 22.10) e tratado antes,
 * na funcao `impact` dentro de `resolveCollisions`.
 * @param {GameState} state
 * @param {number} damage
 * @param {GameConfigType} cfg
 * @param {CollisionEvent[]} events Recebe os eventos gerados.
 * @returns {GameState}
 */
function applyShipImpact(state, damage, cfg, events) {
  if (state.ship.invulnerableFor > 0) return state

  const hp = Math.max(0, state.ship.hp - damage)
  const ship = { ...state.ship, hp, invulnerableFor: cfg.ship.invulnerableDuration }
  events.push({ type: 'shipDamaged' })
  if (hp > 0) return { ...state, ship }

  events.push({ type: 'runEnded' })
  return { ...state, ship, phase: 'ended' }
}

/**
 * Rebate o projetil na superficie do alvo: espelha a velocidade pela normal
 * (do centro do alvo para o projetil), so se ele estava entrando, e o coloca
 * logo fora do alvo para nao acertar de novo no passo seguinte.
 * @param {Projectile} p
 * @param {{ pos: Vec2, radius: number }} a Alvo (asteroide, inimigo ou chefe).
 * @param {GameConfigType} cfg
 * @returns {Projectile}
 */
function bounce(p, a, cfg) {
  const speed = Math.hypot(p.vel.x, p.vel.y)
  const d = wrapDelta(p.pos, a.pos, cfg.arena)
  const dist = Math.hypot(d.x, d.y)
  // Normal; se os centros coincidem, usa o sentido contrario ao do movimento.
  const n =
    dist > 0
      ? { x: d.x / dist, y: d.y / dist }
      : speed > 0
        ? { x: -p.vel.x / speed, y: -p.vel.y / speed }
        : { x: 1, y: 0 }
  const dot = p.vel.x * n.x + p.vel.y * n.y
  const vel = dot < 0 ? { x: p.vel.x - 2 * dot * n.x, y: p.vel.y - 2 * dot * n.y } : p.vel
  const gap = (a.radius + cfg.collision.projectileRadius) * 1.001
  return {
    ...p,
    vel,
    pos: wrap({ x: a.pos.x + n.x * gap, y: a.pos.y + n.y * gap }, cfg.arena),
    bouncesLeft: p.bouncesLeft - 1,
    // O alcance renova a cada rebatida, para o tiro nao sumir logo depois de rebater.
    traveled: 0,
  }
}

/**
 * O que acontece com o projetil depois de acertar um alvo (vale para asteroide,
 * inimigo e chefe): atravessa, rebate ou some (`null`).
 * @param {Projectile} p
 * @param {{ id: number, pos: Vec2, radius: number }} target
 * @param {GameConfigType} cfg
 * @returns {Projectile | null}
 */
function afterHit(p, target, cfg) {
  if (p.piercingLeft > 0) {
    return { ...p, piercingLeft: p.piercingLeft - 1, hitIds: [...(p.hitIds ?? []), target.id] }
  }
  if (p.bouncesLeft > 0) return bounce(p, target, cfg)
  return null
}

/**
 * Resolve as colisoes detectadas e devolve o novo estado e os eventos.
 *
 * Projetil contra asteroide, inimigo ou chefe (2.3, 3.2, 3.4, 6.15, 7.3, 8.4): o alvo
 * perde `damage` de hp. Se o hp chega a zero o alvo some, soma os pontos do tamanho,
 * tipo ou perfil (`pointsFor`) e emite 'explosion' (source 'asteroid', 'enemy' ou
 * 'boss'). O asteroide ainda vira fragmentos (`splitAsteroid`) e o chefe emite
 * tambem 'bossDefeated'. O projetil e tratado assim:
 *   1. `piercingLeft > 0`: atravessa, `piercingLeft` cai 1 e o id do alvo entra em `hitIds`;
 *   2. senao `bouncesLeft > 0`: rebate (ver `bounce`) e `bouncesLeft` cai 1;
 *   3. senao: e removido.
 * Um alvo ja destruido neste passo nao e atingido de novo (o projetil segue).
 * Nave contra asteroide, inimigo, chefe ou projetil inimigo: ver `applyShipImpact`.
 * Dano: asteroide `collision.asteroidDamage`, inimigo `collision.enemyContactDamage`,
 * chefe `contactDamage` do perfil, projetil inimigo o `damage` dele. Nenhum alvo e
 * destruido pelo contato; o projetil inimigo e sempre removido.
 * Com a partida encerrada, nada muda. A invulnerabilidade so e ativada aqui; quem
 * a reduz com o tempo e o `step` da simulacao.
 * @param {GameState} state
 * @param {Collision[]} hits Resultado de `detectCollisions(state)`.
 * @param {import('./rng.js').Rng} rng
 * @param {GameConfigType} [cfg]
 * @returns {{ state: GameState, events: CollisionEvent[] }}
 */
export function resolveCollisions(state, hits, rng, cfg = GameConfig) {
  if (state.phase === 'ended') return { state, events: [] }

  /** @type {CollisionEvent[]} */
  const events = []
  /** @type {Array<Asteroid | null>} */
  const asteroids = [...state.asteroids]
  /** @type {Array<Enemy | null>} */
  const enemies = [...state.enemies]
  /** @type {Boss | null} */
  let boss = state.boss ?? null
  /** @type {Array<Projectile | null>} */
  const projectiles = [...state.projectiles]
  const drones = [...(state.drones ?? [])]
  /** @type {Omit<Asteroid, 'id'>[]} */
  const fragments = []
  let cur = state

  // Dano a um asteroide, inimigo ou chefe (projetil ou explosao do escudo). Ao zerar o
  // hp o alvo some, soma pontos e emite 'explosion' (asteroide ainda gera fragmentos).
  /** @param {number} j @param {number} damage */
  const damageAsteroid = (j, damage) => {
    const a = asteroids[j]
    if (!a) return
    const hp = a.hp - damage
    if (hp <= 0) {
      asteroids[j] = null
      fragments.push(...splitAsteroid(a, rng, cfg))
      cur = { ...cur, score: cur.score + pointsFor(a.size, cfg.score) }
      events.push({ type: 'explosion', at: a.pos, source: 'asteroid' })
    } else {
      asteroids[j] = { ...a, hp }
    }
  }
  /** @param {number} j @param {number} damage */
  const damageEnemy = (j, damage) => {
    const e = enemies[j]
    if (!e) return
    const hp = e.hp - damage
    if (hp <= 0) {
      enemies[j] = null
      cur = { ...cur, score: cur.score + pointsFor(e.kind, cfg.score) }
      events.push({ type: 'explosion', at: e.pos, source: 'enemy' })
    } else {
      enemies[j] = { ...e, hp }
    }
  }
  /** @param {number} damage */
  const damageBoss = (damage) => {
    if (!boss || boss.hidden) return
    const hp = boss.hp - damage
    if (hp <= 0) {
      cur = { ...cur, score: cur.score + pointsFor(cfg.bosses[boss.profile].tier, cfg.score) }
      events.push({ type: 'explosion', at: boss.pos, source: 'boss' })
      events.push({ type: 'bossDefeated', profile: boss.profile, tier: cfg.bosses[boss.profile].tier })
      boss = null
    } else {
      boss = { ...boss, hp }
    }
  }

  // Impacto de perigo na nave, com escudo de impacto (22.7, 22.8). Escudo pronto
  // (`shieldRechargeTime > 0` e `shieldCooldown == 0`): absorve o dano, inicia a recarga,
  // da a invulnerabilidade normal (sem ela o mesmo contato estouraria o escudo e causaria
  // dano no passo seguinte) e aciona os adjetivos. Em recarga, o dano e normal.
  // `projIndex` e `p` so existem quando o perigo e um projetil inimigo.
  /** @param {number} damage @param {number} [projIndex] @param {Projectile} [p] */
  const impact = (damage, projIndex = -1, p) => {
    const ship = cur.ship
    if (ship.invulnerableFor > 0) return
    const stats = ship.stats
    // Impulso fantasma (22.17): sem dano durante o surto.
    if ((stats.dashGhost ?? 0) > 0 && (ship.dashTimer ?? 0) > 0) return
    const recharge = stats.shieldRechargeTime ?? 0
    if (recharge <= 0 || (ship.shieldCooldown ?? 0) > 0) {
      cur = applyShipImpact(cur, damage, cfg, events)
      return
    }
    // Dimensão (22.16): a nave pisca sem levar dano por `shieldPhaseTime` s (via `invulnerableFor`)
    // e a recarga do escudo ganha `shield.phaseRechargeBonus`.
    const phase = stats.shieldPhaseTime ?? 0
    const bonus = (cfg.shield ?? GameConfig.shield).phaseRechargeBonus
    cur = {
      ...cur,
      ship: {
        ...ship,
        shieldCooldown: phase > 0 ? recharge + bonus : recharge,
        invulnerableFor: phase > 0 ? phase : cfg.ship.invulnerableDuration,
      },
    }
    events.push({ type: 'shieldAbsorbed' })

    // Refletor (22.9): o projetil inimigo volta como projetil da nave, direcao invertida.
    if (p && (stats.shieldReflect ?? 0) > 0) {
      projectiles[projIndex] = { ...p, vel: scale(p.vel, -1), traveled: 0, piercingLeft: 0, bouncesLeft: 0, owner: 'ship' }
    }
    // De dano (22.9): todo alvo dentro do raio do escudo perde `shieldBlastDamage`.
    const blast = stats.shieldBlastDamage ?? 0
    if (blast > 0) {
      const radius = stats.shieldBlastRadius ?? 0
      const at = ship.pos
      asteroids.forEach((a, j) => {
        if (a && overlaps(at, radius, a.pos, a.radius, cfg.arena)) damageAsteroid(j, blast)
      })
      enemies.forEach((e, j) => {
        if (e && overlaps(at, radius, e.pos, cfg.enemies[e.kind].radius, cfg.arena)) damageEnemy(j, blast)
      })
      if (boss && overlaps(at, radius, boss.pos, cfg.bosses[boss.profile].radius, cfg.arena)) damageBoss(blast)
    }
  }

  // Esfera (22.3): explode na area ao acertar. Atinge asteroides, inimigos e chefe cujo circulo
  // toca o raio em torno do ponto de impacto; nunca a nave. O dano direto `damage` nao se aplica:
  // todos, inclusive o alvo atingido, perdem `blastDamage`.
  /** @param {Projectile} p */
  const detonate = (p) => {
    const at = p.pos
    const radius = p.blastRadius ?? 0
    const dmg = p.blastDamage ?? 0
    asteroids.forEach((a, j) => {
      if (a && overlaps(at, radius, a.pos, a.radius, cfg.arena)) damageAsteroid(j, dmg)
    })
    enemies.forEach((e, j) => {
      if (e && overlaps(at, radius, e.pos, cfg.enemies[e.kind].radius, cfg.arena)) damageEnemy(j, dmg)
    })
    if (boss && overlaps(at, radius, boss.pos, cfg.bosses[boss.profile].radius, cfg.arena)) damageBoss(dmg)
  }

  for (const hit of hits) {
    if (hit.type === 'projectileAsteroid') {
      const p = projectiles[hit.projectile]
      const a = asteroids[hit.asteroid]
      if (!p || !a || p.hitIds?.includes(a.id)) continue

      if ((p.blastDamage ?? 0) > 0) {
        projectiles[hit.projectile] = null
        detonate(p)
        continue
      }
      damageAsteroid(hit.asteroid, p.damage)
      projectiles[hit.projectile] = afterHit(p, a, cfg)
    } else if (hit.type === 'projectileEnemy') {
      const p = projectiles[hit.projectile]
      const e = enemies[hit.enemy]
      if (!p || !e || p.hitIds?.includes(e.id)) continue

      if ((p.blastDamage ?? 0) > 0) {
        projectiles[hit.projectile] = null
        detonate(p)
        continue
      }
      damageEnemy(hit.enemy, p.damage)
      projectiles[hit.projectile] = afterHit(p, { id: e.id, pos: e.pos, radius: cfg.enemies[e.kind].radius }, cfg)
    } else if (hit.type === 'projectileBoss') {
      const p = projectiles[hit.projectile]
      if (!p || !boss || p.hitIds?.includes(boss.id)) continue

      if ((p.blastDamage ?? 0) > 0) {
        projectiles[hit.projectile] = null
        detonate(p)
        continue
      }
      const target = { id: boss.id, pos: boss.pos, radius: cfg.bosses[boss.profile].radius }
      damageBoss(p.damage)
      projectiles[hit.projectile] = afterHit(p, target, cfg)
    } else if (hit.type === 'guardHit') {
      const d = drones[hit.drone]
      if (!d) continue
      const g = cfg.drones.guard.damage
      let id
      if (hit.target === 'asteroid') {
        const a = asteroids[hit.index]
        if (!a) continue
        id = a.id
        damageAsteroid(hit.index, g)
      } else if (hit.target === 'enemy') {
        const e = enemies[hit.index]
        if (!e) continue
        id = e.id
        damageEnemy(hit.index, g)
      } else {
        if (!boss) continue
        id = boss.id
        damageBoss(g)
      }
      drones[hit.drone] = { ...d, hitIds: [...(d.hitIds ?? []), id] }
    } else if (hit.type === 'dashHit') {
      const dmg = cur.ship.stats.dashContactDamage ?? 0
      let id
      if (hit.target === 'asteroid') {
        const a = asteroids[hit.index]
        if (!a) continue
        id = a.id
        damageAsteroid(hit.index, dmg)
      } else if (hit.target === 'enemy') {
        const e = enemies[hit.index]
        if (!e) continue
        id = e.id
        damageEnemy(hit.index, dmg)
      } else {
        if (!boss) continue
        id = boss.id
        damageBoss(dmg)
      }
      cur = { ...cur, ship: { ...cur.ship, dashHitIds: [...(cur.ship.dashHitIds ?? []), id] } }
    } else if (hit.type === 'shipAsteroid') {
      if (!asteroids[hit.asteroid]) continue
      impact(cfg.collision.asteroidDamage)
    } else if (hit.type === 'shipEnemy') {
      if (!enemies[hit.enemy]) continue
      impact(cfg.collision.enemyContactDamage)
    } else if (hit.type === 'shipBoss') {
      if (!boss || boss.hidden) continue
      impact(cfg.bosses[boss.profile].contactDamage)
    } else {
      const p = projectiles[hit.projectile]
      if (!p) continue
      projectiles[hit.projectile] = null
      impact(p.damage, hit.projectile, p)
    }
  }

  // Ids novos para os fragmentos, na ordem em que foram gerados.
  let nextId = cur.nextId
  const created = fragments.map((f) => ({ ...f, id: nextId++ }))

  return {
    state: {
      ...cur,
      asteroids: [...asteroids.filter((a) => a !== null), ...created],
      enemies: enemies.filter((e) => e !== null),
      boss,
      projectiles: projectiles.filter((p) => p !== null),
      drones,
      nextId,
    },
    events,
  }
}
