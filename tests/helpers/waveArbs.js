import fc from 'fast-check'
import { GameConfig } from '../../src/script/core/config.js'

/*
 * Arbitraries de ondas e inimigos: nos, posicoes da nave dentro da arena
 * e configuracoes com distancia minima de spawn variada.
 */

const { arena } = GameConfig

/** Nivel de dificuldade de um no de combate. */
export const levelArb = fc.constantFrom(1, 2, 3)

/** Tipos de no do mapa. */
export const nodeKindArb = fc.constantFrom('combat', 'event', 'shop', 'miniBoss', 'boss')

/** No de combate com dificuldade 1 a 3. */
export const combatNodeArb = levelArb.map((difficulty) => ({ kind: 'combat', difficulty }))

/** Qualquer no (combate com dificuldade; os demais sem). */
export const anyNodeArb = fc.oneof(
  combatNodeArb,
  fc.constantFrom('event', 'shop', 'miniBoss', 'boss').map((kind) => ({ kind })),
)

/** Posicao qualquer dentro da arena. */
export const posInArenaArb = fc.record({
  x: fc.double({ min: 0, max: arena.width, noNaN: true, maxExcluded: true }),
  y: fc.double({ min: 0, max: arena.height, noNaN: true, maxExcluded: true }),
})

/**
 * GameConfig com `minSpawnDistance` e `spawnAttempts` variados. O maximo da
 * distancia (600) e a meia diagonal da arena, a maior distancia possivel pelo
 * caminho mais curto; `spawnAttempts` 0 forca o ponto de reserva.
 */
export const spawnCfgArb = fc
  .record({
    // Meia diagonal da arena e a maior distancia possivel com wrap (600 em 960x720): pedir exatamente\n    // isso e impossivel por arredondamento (599.9999999999999). Limita a 99% dela.\n    minSpawnDistance: fc.double({\n      min: 0,\n      max: 0.99 * (Math.hypot(GameConfig.arena.width, GameConfig.arena.height) / 2),\n      noNaN: true,\n    }),
    spawnAttempts: fc.integer({ min: 0, max: 20 }),
  })
  .map((w) => ({ ...GameConfig, waves: { ...GameConfig.waves, ...w } }))

/** Indice de onda (0 a 4: no maximo cinco ondas). */
export const waveIndexArb = fc.integer({ min: 0, max: 4 })

/** Primeiro id livre. */
export const firstIdArb = fc.integer({ min: 0, max: 100000 })

/**
 * Atirador com recarga dada; o resto e fixo. A nave fica a `dist` do inimigo
 * em um angulo qualquer (o wrap cuida de sair da arena).
 * @param {import('fast-check').Arbitrary<number>} cooldownArb
 * @param {import('fast-check').Arbitrary<number>} distArb
 */
export function shooterScenarioArb(cooldownArb, distArb) {
  return fc
    .record({
      pos: posInArenaArb,
      vel: fc.record({
        x: fc.double({ min: -70, max: 70, noNaN: true }),
        y: fc.double({ min: -70, max: 70, noNaN: true }),
      }),
      fireCooldown: cooldownArb,
      dist: distArb,
      ang: fc.double({ min: 0, max: Math.PI * 2, noNaN: true }),
      dt: fc.double({ min: 0.001, max: 0.25, noNaN: true }),
    })
    .map(({ pos, vel, fireCooldown, dist, ang, dt }) => ({
      enemy: { id: 1, kind: 'shooter', pos, vel, hp: 2, fireCooldown },
      shipPos: {
        x: (((pos.x + Math.cos(ang) * dist) % arena.width) + arena.width) % arena.width,
        y: (((pos.y + Math.sin(ang) * dist) % arena.height) + arena.height) % arena.height,
      },
      dt,
    }))
}
