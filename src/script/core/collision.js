import { GameConfig } from './config.js'
import { splitAsteroid } from './asteroids.js'
import { pointsFor } from './scoring.js'
import { wrap } from './vec2.js'

/**
 * @typedef {import('./vec2.js').Vec2} Vec2
 * @typedef {import('./asteroids.js').Asteroid} Asteroid
 * @typedef {import('./physics.js').Projectile} Projectile
 * @typedef {import('./config.js').GameConfig} GameConfigType
 */

/**
 * Nave com os campos de vida usados pelas colisoes (alem dos de `physics.js`).
 * @typedef {import('./physics.js').Ship & { hp: number, maxHp: number, invulnerableFor: number }} CombatShip
 */

/**
 * Parte do `RunState` do design usada em combate. `enemies` fica vazio ate a
 * tarefa 6 (as colisoes com inimigos entram junto com eles). `nextId` e o
 * proximo id livre para asteroides criados na divisao.
 * @typedef {Object} GameState
 * @property {CombatShip} ship
 * @property {Asteroid[]} asteroids
 * @property {Array<{ id: number }>} enemies
 * @property {Projectile[]} projectiles
 * @property {number} score
 * @property {'playing' | 'waveCleared' | 'nodeCleared' | 'ended'} phase
 * @property {number} nextId
 */

/**
 * Colisao detectada. Os numeros sao indices nas listas do estado em que a
 * deteccao rodou; `resolveCollisions` deve receber esse mesmo estado.
 * @typedef {{ type: 'projectileAsteroid', projectile: number, asteroid: number }
 *   | { type: 'shipAsteroid', asteroid: number }
 *   | { type: 'shipProjectile', projectile: number }} Collision
 */

/**
 * @typedef {{ type: 'explosion', at: Vec2, source: 'asteroid' | 'enemy' | 'boss' }
 *   | { type: 'shipDamaged' }
 *   | { type: 'runEnded' }} CollisionEvent
 */

/**
 * Diferenca a - b pelo caminho mais curto, considerando o wrap da arena.
 * @param {Vec2} a
 * @param {Vec2} b
 * @param {{ width: number, height: number }} arena
 * @returns {Vec2}
 */
function wrappedDelta(a, b, arena) {
  return { x: axisDelta(a.x - b.x, arena.width), y: axisDelta(a.y - b.y, arena.height) }
}

/**
 * @param {number} d
 * @param {number} size
 * @returns {number}
 */
function axisDelta(d, size) {
  if (d > size / 2) return d - size
  if (d < -size / 2) return d + size
  return d
}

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
  const d = wrappedDelta(pa, pb, arena)
  const r = ra + rb
  return d.x * d.x + d.y * d.y < r * r
}

/**
 * Detecta colisoes circulo contra circulo, com wrap (nao altera o estado):
 * - projetil da nave ou do drone contra asteroide (pula alvos ja atravessados);
 * - nave contra asteroide;
 * - nave contra projetil inimigo.
 * Inimigos ainda nao sao verificados (tarefa 6).
 * @param {GameState} state
 * @param {GameConfigType} [cfg]
 * @returns {Collision[]}
 */
export function detectCollisions(state, cfg = GameConfig) {
  /** @type {Collision[]} */
  const hits = []
  const { arena } = cfg
  const pr = cfg.collision.projectileRadius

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
  })

  state.asteroids.forEach((a, j) => {
    if (overlaps(state.ship.pos, cfg.ship.radius, a.pos, a.radius, arena)) {
      hits.push({ type: 'shipAsteroid', asteroid: j })
    }
  })

  return hits
}

/**
 * Aplica um impacto de perigo na nave (4.2, 4.3, 4.4). Sem efeito se a nave
 * esta invulneravel.
 *
 * PONTO DE ENTRADA DO ESCUDO DE IMPACTO (tarefa 7.4, requisitos 22.7 a 22.10):
 * antes de subtrair o dano, se `shieldRechargeTime > 0` e `shieldCooldown == 0`,
 * absorver o impacto, iniciar a recarga e acionar os adjetivos (refletor e dano).
 * Hoje o escudo da build nao existe, entao o dano passa direto.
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
 * Rebate o projetil na superficie do asteroide: espelha a velocidade pela normal
 * (do centro do alvo para o projetil), so se ele estava entrando, e o coloca
 * logo fora do alvo para nao acertar de novo no passo seguinte.
 * @param {Projectile} p
 * @param {Asteroid} a
 * @param {GameConfigType} cfg
 * @returns {Projectile}
 */
function bounce(p, a, cfg) {
  const speed = Math.hypot(p.vel.x, p.vel.y)
  const d = wrappedDelta(p.pos, a.pos, cfg.arena)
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
  }
}

/**
 * Resolve as colisoes detectadas e devolve o novo estado e os eventos.
 *
 * Projetil contra asteroide (2.3, 3.2, 3.4, 6.15): o alvo perde `damage` de hp.
 * Se o hp chega a zero, o asteroide some, vira fragmentos (`splitAsteroid`), soma
 * os pontos do tamanho e emite 'explosion'. O projetil e tratado assim:
 *   1. `piercingLeft > 0`: atravessa, `piercingLeft` cai 1 e o id do alvo entra em `hitIds`;
 *   2. senao `bouncesLeft > 0`: rebate (ver `bounce`) e `bouncesLeft` cai 1;
 *   3. senao: e removido.
 * Um asteroide ja destruido neste passo nao e atingido de novo (o projetil segue).
 * Nave contra asteroide ou projetil inimigo: ver `applyShipImpact`. O asteroide
 * nao e destruido pelo contato; o projetil inimigo e sempre removido.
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
  /** @type {Array<Projectile | null>} */
  const projectiles = [...state.projectiles]
  /** @type {Omit<Asteroid, 'id'>[]} */
  const fragments = []
  let cur = state

  for (const hit of hits) {
    if (hit.type === 'projectileAsteroid') {
      const p = projectiles[hit.projectile]
      const a = asteroids[hit.asteroid]
      if (!p || !a || p.hitIds?.includes(a.id)) continue

      const hp = a.hp - p.damage
      if (hp <= 0) {
        asteroids[hit.asteroid] = null
        fragments.push(...splitAsteroid(a, rng, cfg))
        cur = { ...cur, score: cur.score + pointsFor(a.size, cfg.score) }
        events.push({ type: 'explosion', at: a.pos, source: 'asteroid' })
      } else {
        asteroids[hit.asteroid] = { ...a, hp }
      }

      if (p.piercingLeft > 0) {
        projectiles[hit.projectile] = {
          ...p,
          piercingLeft: p.piercingLeft - 1,
          hitIds: [...(p.hitIds ?? []), a.id],
        }
      } else if (p.bouncesLeft > 0) {
        projectiles[hit.projectile] = bounce(p, a, cfg)
      } else {
        projectiles[hit.projectile] = null
      }
    } else if (hit.type === 'shipAsteroid') {
      if (!asteroids[hit.asteroid]) continue
      cur = applyShipImpact(cur, cfg.collision.asteroidDamage, cfg, events)
    } else {
      if (!projectiles[hit.projectile]) continue
      projectiles[hit.projectile] = null
      cur = applyShipImpact(cur, cfg.collision.enemyProjectileDamage, cfg, events)
    }
  }

  // Ids novos para os fragmentos, na ordem em que foram gerados.
  let nextId = cur.nextId
  const created = fragments.map((f) => ({ ...f, id: nextId++ }))

  return {
    state: {
      ...cur,
      asteroids: [...asteroids.filter((a) => a !== null), ...created],
      projectiles: projectiles.filter((p) => p !== null),
      nextId,
    },
    events,
  }
}
