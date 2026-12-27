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
