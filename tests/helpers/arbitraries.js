import fc from 'fast-check'

/*
 * Arbitraries são os geradores de dados aleatórios do fast-check. Os testes de
 * propriedade os usam para fabricar entradas. Aqui fica só o esqueleto; cada tarefa
 * acrescenta os seus (Ship, Asteroid, RunState, ProgressData, ...).
 */

/** Semente inteira para o `createRng`. */
export const seedArb = fc.integer({ min: 0, max: 0x7fffffff })

/**
 * Vetor 2D com coordenadas finitas, sem NaN nem infinito.
 * @param {number} [limit] Valor absoluto máximo de cada coordenada.
 */
export function vec2Arb(limit = 10000) {
  return fc.record({
    x: fc.double({ min: -limit, max: limit, noNaN: true }),
    y: fc.double({ min: -limit, max: limit, noNaN: true }),
  })
}

/** Arena com largura e altura positivas. */
export const arenaArb = fc.record({
  width: fc.double({ min: 1, max: 2000, noNaN: true }),
  height: fc.double({ min: 1, max: 2000, noNaN: true }),
})

/** Estatisticas da nave em faixas plausiveis (so as usadas pela fisica). */
export const shipStatsArb = fc.record({
  maxSpeed: fc.double({ min: 10, max: 600, noNaN: true }),
  accel: fc.double({ min: 1, max: 1000, noNaN: true }),
  angularSpeed: fc.double({ min: 0.1, max: 10, noNaN: true }),
  friction: fc.double({ min: 0, max: 5, noNaN: true }),
})

/**
 * Nave para a fisica, dentro da arena dada, com velocidade de modulo <= maxSpeed.
 * @param {{ width: number, height: number }} arena
 */
export function shipArb(arena) {
  return fc
    .record({
      stats: shipStatsArb,
      px: fc.double({ min: 0, max: 1, noNaN: true, maxExcluded: true }),
      py: fc.double({ min: 0, max: 1, noNaN: true, maxExcluded: true }),
      angle: fc.double({ min: 0, max: Math.PI * 2, noNaN: true, maxExcluded: true }),
      speedFrac: fc.double({ min: 0, max: 1, noNaN: true }),
      velAngle: fc.double({ min: 0, max: Math.PI * 2, noNaN: true }),
    })
    .map(({ stats, px, py, angle, speedFrac, velAngle }) => {
      const speed = speedFrac * stats.maxSpeed
      return {
        pos: { x: px * arena.width, y: py * arena.height },
        vel: { x: Math.cos(velAngle) * speed, y: Math.sin(velAngle) * speed },
        angle,
        stats,
      }
    })
}

/** Passo de tempo positivo, de 1 ms a 0,25 s (o teto do quadro em GameConfig). */
export const dtArb = fc.double({ min: 0.001, max: 0.25, noNaN: true })

/** Estatisticas de disparo da nave (so as usadas por fireShip). */
export const fireStatsArb = fc.record({
  fireInterval: fc.double({ min: 0.05, max: 2, noNaN: true }),
  projectileCount: fc.integer({ min: 1, max: 7 }),
  piercing: fc.integer({ min: 0, max: 5 }),
  projectileSpeed: fc.double({ min: 50, max: 1000, noNaN: true }),
  projectileRange: fc.double({ min: 20, max: 1500, noNaN: true }),
  projectileDamage: fc.double({ min: 0.5, max: 50, noNaN: true }),
})

/** Config de disparo: raio da nave e abertura do leque. */
export const fireCfgArb = fc.record({
  ship: fc.record({
    radius: fc.double({ min: 1, max: 40, noNaN: true }),
    multiShotSpread: fc.double({ min: 0, max: 1.5, noNaN: true }),
  }),
})

/**
 * Nave pronta para `fireShip`, com `fireCooldown` dado por `cooldownArb`.
 * @param {{ width: number, height: number }} arena
 * @param {import('fast-check').Arbitrary<number>} cooldownArb
 */
export function firingShipArb(arena, cooldownArb) {
  return fc
    .record({
      stats: fireStatsArb,
      px: fc.double({ min: 0, max: 1, noNaN: true, maxExcluded: true }),
      py: fc.double({ min: 0, max: 1, noNaN: true, maxExcluded: true }),
      angle: fc.double({ min: 0, max: Math.PI * 2, noNaN: true, maxExcluded: true }),
      fireCooldown: cooldownArb,
    })
    .map(({ stats, px, py, angle, fireCooldown }) => ({
      pos: { x: px * arena.width, y: py * arena.height },
      vel: { x: 0, y: 0 },
      angle,
      fireCooldown,
      stats,
    }))
}

/**
 * Projetil novo (traveled = 0), dentro da arena, com velocidade > 0.
 * @param {{ width: number, height: number }} arena
 */
export function projectileArb(arena) {
  return fc
    .record({
      px: fc.double({ min: 0, max: 1, noNaN: true, maxExcluded: true }),
      py: fc.double({ min: 0, max: 1, noNaN: true, maxExcluded: true }),
      dir: fc.double({ min: 0, max: Math.PI * 2, noNaN: true }),
      speed: fc.double({ min: 50, max: 1000, noNaN: true }),
      range: fc.double({ min: 20, max: 1500, noNaN: true }),
    })
    .map(({ px, py, dir, speed, range }) => ({
      pos: { x: px * arena.width, y: py * arena.height },
      vel: { x: Math.cos(dir) * speed, y: Math.sin(dir) * speed },
      damage: 1,
      traveled: 0,
      range,
      piercingLeft: 0,
      bouncesLeft: 0,
      owner: /** @type {const} */ ('ship'),
    }))
}

/** Arena enorme: o wrap nao interfere na medida da distancia do surto. */
export const hugeArena = { width: 1e7, height: 1e7 }

/**
 * Nave com estatisticas de impulso, no centro de uma arena enorme, sem surto
 * em andamento. A velocidade previa tem modulo <= maxSpeed.
 */
export const dashShipArb = fc
  .record({
    stats: fc.record({
      maxSpeed: fc.double({ min: 10, max: 600, noNaN: true }),
      accel: fc.double({ min: 1, max: 1000, noNaN: true }),
      angularSpeed: fc.double({ min: 0.1, max: 10, noNaN: true }),
      friction: fc.double({ min: 0, max: 5, noNaN: true }),
      dashDistance: fc.double({ min: 10, max: 500, noNaN: true }),
      dashDuration: fc.double({ min: 0.05, max: 1, noNaN: true }),
      dashCooldownTime: fc.double({ min: 0.1, max: 5, noNaN: true }),
    }),
    angle: fc.double({ min: 0, max: Math.PI * 2, noNaN: true, maxExcluded: true }),
    speedFrac: fc.double({ min: 0, max: 1, noNaN: true }),
    velAngle: fc.double({ min: 0, max: Math.PI * 2, noNaN: true }),
  })
  .map(({ stats, angle, speedFrac, velAngle }) => {
    const speed = speedFrac * stats.maxSpeed
    return {
      pos: { x: 5e6, y: 5e6 },
      vel: { x: Math.cos(velAngle) * speed, y: Math.sin(velAngle) * speed },
      angle,
      stats,
    }
  })
