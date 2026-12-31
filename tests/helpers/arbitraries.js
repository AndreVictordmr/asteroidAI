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
