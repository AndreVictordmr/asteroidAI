import { GameConfig } from './config.js'
import { makeAsteroid } from './asteroids.js'
import { makeBoss, defaultBossProfile } from './enemies.js'
import { wrapDelta } from './vec2.js'

/**
 * @typedef {import('./vec2.js').Vec2} Vec2
 * @typedef {import('./asteroids.js').Asteroid} Asteroid
 * @typedef {import('./enemies.js').Enemy} Enemy
 * @typedef {import('./enemies.js').Boss} Boss
 * @typedef {import('./config.js').DifficultySpec} DifficultySpec
 * @typedef {import('./config.js').GameConfig} GameConfigType
 */

/**
 * Parte do `MapNode` do design usada para gerar ondas.
 * @typedef {Object} WaveNode
 * @property {'combat' | 'event' | 'shop' | 'miniBoss' | 'boss'} kind
 * @property {1 | 2 | 3} [difficulty] Nos de combate; ausente vale 1.
 * @property {string} [profile] Nos de mini chefe e chefe: id do perfil em GameConfig.bosses; ausente usa o primeiro do nivel.
 */

/**
 * Conteudo de uma onda. `nextId` e o proximo id livre depois dos usados aqui.
 * @typedef {Object} WaveSpec
 * @property {Asteroid[]} asteroids
 * @property {Enemy[]} enemies
 * @property {Boss | null} boss
 * @property {number} nextId
 */

/**
 * Especificacao de dificuldade de um nivel (19.1, 19.2). Os valores vem de
 * `cfg.waves.difficulties` e crescem com o nivel. `maxWaves` nunca passa de 5 (5.4).
 * @param {1 | 2 | 3} level
 * @param {GameConfigType} [cfg]
 * @returns {DifficultySpec}
 */
export function difficultySpec(level, cfg = GameConfig) {
  const list = cfg.waves.difficulties
  const spec = list[Math.min(Math.max(level, 1), list.length) - 1]
  return { ...spec, enemyKinds: [...spec.enemyKinds] }
}

/**
 * Sorteia uma posicao na arena a pelo menos `minSpawnDistance` da nave, pelo
 * caminho mais curto (com wrap). Tenta `spawnAttempts` vezes; se nao achar,
 * usa o ponto oposto a nave na arena, que fica a meia diagonal (maior distancia possivel).
 * @param {Vec2} shipPos
 * @param {GameConfigType} cfg
 * @param {import('./rng.js').Rng} rng
 * @returns {Vec2}
 */
function spawnPosition(shipPos, cfg, rng) {
  const { arena } = cfg
  const min = cfg.waves.minSpawnDistance
  for (let i = 0; i < cfg.waves.spawnAttempts; i++) {
    const pos = { x: rng.next() * arena.width, y: rng.next() * arena.height }
    const d = wrapDelta(pos, shipPos, arena)
    if (Math.hypot(d.x, d.y) >= min) return pos
  }
  return {
    x: (shipPos.x + arena.width / 2) % arena.width,
    y: (shipPos.y + arena.height / 2) % arena.height,
  }
}

/**
 * Sorteia uma posicao na borda da arena a pelo menos `minSpawnDistance` da nave (sobrevivencia).
 * Tenta `spawnAttempts` vezes; sem sucesso, usa `spawnPosition`.
 * @param {Vec2} shipPos
 * @param {GameConfigType} cfg
 * @param {import('./rng.js').Rng} rng
 * @returns {Vec2}
 */
function spawnEdgePosition(shipPos, cfg, rng) {
  const { arena } = cfg
  const min = cfg.waves.minSpawnDistance
  for (let i = 0; i < cfg.waves.spawnAttempts; i++) {
    const side = Math.min(3, Math.floor(rng.next() * 4))
    const along = rng.next()
    const pos = [
      { x: along * arena.width, y: 0 },
      { x: along * arena.width, y: arena.height },
      { x: 0, y: along * arena.height },
      { x: arena.width, y: along * arena.height },
    ][side]
    const d = wrapDelta(pos, shipPos, arena)
    if (Math.hypot(d.x, d.y) >= min) return pos
  }
  return spawnPosition(shipPos, cfg, rng)
}

/**
 * Cria um asteroide grande com a velocidade da dificuldade (sorteio: posicao, velocidade, rumo).
 * @param {number} id
 * @param {Vec2} shipPos
 * @param {DifficultySpec} spec
 * @param {GameConfigType} cfg
 * @param {import('./rng.js').Rng} rng
 * @param {boolean} [edge] Nasce na borda da arena (sobrevivencia) em vez de em qualquer ponto.
 * @returns {Asteroid}
 */
export function spawnAsteroid(id, shipPos, spec, cfg, rng, edge = false) {
  const large = cfg.asteroids.large
  const pos = edge ? spawnEdgePosition(shipPos, cfg, rng) : spawnPosition(shipPos, cfg, rng)
  const speed = (large.speedMin + rng.next() * (large.speedMax - large.speedMin)) * spec.speedFactor
  const a = rng.next() * Math.PI * 2
  return makeAsteroid(id, 'large', pos, { x: Math.cos(a) * speed, y: Math.sin(a) * speed }, cfg)
}

/**
 * Cria um inimigo do tipo dado (sorteio: so a posicao).
 * @param {number} id
 * @param {'hunter' | 'shooter'} kind
 * @param {Vec2} shipPos
 * @param {DifficultySpec} spec
 * @param {GameConfigType} cfg
 * @param {import('./rng.js').Rng} rng
 * @param {boolean} [edge] Nasce na borda da arena (sobrevivencia).
 * @returns {Enemy}
 */
export function spawnEnemy(id, kind, shipPos, spec, cfg, rng, edge = false) {
  const c = cfg.enemies[kind]
  const pos = edge ? spawnEdgePosition(shipPos, cfg, rng) : spawnPosition(shipPos, cfg, rng)
  return {
    id,
    kind,
    pos,
    vel: { x: 0, y: 0 },
    hp: c.hp,
    // Atirador comeca com a recarga cheia para nao atirar assim que nasce.
    fireCooldown: kind === 'shooter' ? /** @type {import('./config.js').ShooterConfig} */ (c).fireInterval : 0,
    speedFactor: spec.speedFactor,
  }
}
/**
 * Gera o conteudo de uma onda (5.1 a 5.5, 7.4, 8.1, 19.2). `waveIndex` comeca em 0.
 * - 'combat': asteroides grandes e inimigos. A quantidade base vem da dificuldade e
 *   cresce com `asteroidsPerWave` e `enemiesPerWave` por onda. So entram tipos de
 *   inimigo permitidos pela dificuldade cuja `minWave` ja foi alcancada (onda = waveIndex + 1).
 *   Asteroides e inimigos usam a velocidade da dificuldade (`speedFactor`).
 * - 'miniBoss' e 'boss': exatamente um Chefe do perfil 
ode.profile (id), sem mais nada.
 * - 'event' e 'shop': onda vazia.
 * Toda entidade nasce a `minSpawnDistance` ou mais da nave. Os ids comecam em `firstId`.
 * @param {WaveNode} node
 * @param {number} waveIndex
 * @param {Vec2} shipPos
 * @param {GameConfigType} cfg
 * @param {import('./rng.js').Rng} rng
 * @param {number} [firstId]
 * @returns {WaveSpec}
 */
export function generate(node, waveIndex, shipPos, cfg, rng, firstId = 0) {
  let nextId = firstId

  if (node.kind === 'miniBoss' || node.kind === 'boss') {
    const boss = makeBoss(nextId++, node.profile ?? defaultBossProfile(node.kind, cfg), spawnPosition(shipPos, cfg, rng), cfg)
    return { asteroids: [], enemies: [], boss, nextId }
  }
  if (node.kind !== 'combat') return { asteroids: [], enemies: [], boss: null, nextId }

  const spec = difficultySpec(node.difficulty ?? 1, cfg)
  const wave = waveIndex + 1

  const asteroidCount = Math.floor(spec.asteroidCount + waveIndex * cfg.waves.asteroidsPerWave)
  /** @type {Asteroid[]} */
  const asteroids = []
  for (let i = 0; i < asteroidCount; i++) asteroids.push(spawnAsteroid(nextId++, shipPos, spec, cfg, rng))

  const kinds = spec.enemyKinds.filter((k) => cfg.enemies[k].minWave <= wave)
  const enemyCount = kinds.length === 0 ? 0 : Math.floor(spec.enemyCount + waveIndex * cfg.waves.enemiesPerWave)
  /** @type {Enemy[]} */
  const enemies = []
  for (let i = 0; i < enemyCount; i++) {
    const kind = kinds[Math.min(kinds.length - 1, Math.floor(rng.next() * kinds.length))]
    enemies.push(spawnEnemy(nextId++, kind, shipPos, spec, cfg, rng))
  }
  return { asteroids, enemies, boss: null, nextId }
}
