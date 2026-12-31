// Prévia do estado atual do jogo, com formas básicas.
// Usa só o que o núcleo já tem: stepShip (giro, propulsão, atrito, Impulso),
// fireShip, stepProjectile, asteroides e colisões (dano, invulnerabilidade,
// divisão, pontuação). O laço definitivo (GameLoop, telas, Renderer e
// InputAdapter) vem nas tarefas 12 e 14 e substitui este arquivo.

import { GameConfig } from './core/config.js'
import { stepShip, fireShip, stepProjectile } from './core/physics.js'
import { makeAsteroid } from './core/asteroids.js'
import { detectCollisions, resolveCollisions } from './core/collision.js'
import { createRng } from './core/rng.js'
import { add, scale, wrap } from './core/vec2.js'

// Valores só da prévia. A geração de ondas de verdade é a tarefa 6.
const PREVIEW = { asteroidCount: 4, spawnMinDistance: 220 }

const cfg = GameConfig
const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('game'))
const ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'))
canvas.width = cfg.arena.width
canvas.height = cfg.arena.height

// --- Entrada (teclado) ---------------------------------------------------
/** @type {Set<string>} */
const keys = new Set()
const GAME_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'KeyA', 'KeyD', 'KeyW', 'Space', 'ShiftLeft', 'ShiftRight']
window.addEventListener('keydown', (e) => {
  keys.add(e.code)
  if (GAME_KEYS.includes(e.code)) e.preventDefault()
  if (e.code === 'KeyR') reset()
})
window.addEventListener('keyup', (e) => keys.delete(e.code))
window.addEventListener('blur', () => keys.clear())

/** @returns {import('./core/physics.js').ShipInput} */
function readInput() {
  const left = keys.has('ArrowLeft') || keys.has('KeyA')
  const right = keys.has('ArrowRight') || keys.has('KeyD')
  return {
    turn: /** @type {-1 | 0 | 1} */ ((right ? 1 : 0) - (left ? 1 : 0)),
    thrust: keys.has('ArrowUp') || keys.has('KeyW'),
    fire: keys.has('Space'),
    dash: keys.has('ShiftLeft') || keys.has('ShiftRight'),
  }
}

// --- Estado --------------------------------------------------------------
const rng = createRng(Date.now() >>> 0) // fora do núcleo, a semente pode vir do relógio
let wave = 0

/** @returns {import('./core/collision.js').GameState} */
function newState() {
  return {
    ship: {
      pos: { x: cfg.arena.width / 2, y: cfg.arena.height / 2 },
      vel: { x: 0, y: 0 },
      angle: -Math.PI / 2, // apontando para cima
      stats: cfg.ship.stats,
      hp: cfg.ship.startHp,
      maxHp: cfg.ship.startHp,
      invulnerableFor: 0,
      fireCooldown: 0,
      dashTimer: 0,
      dashCooldown: 0,
      dashDir: { x: 0, y: 0 },
    },
    asteroids: [],
    enemies: [],
    projectiles: [],
    score: 0,
    phase: 'playing',
    nextId: 1,
  }
}

/** Gera asteroides grandes longe da nave (versão simples da onda). */
function spawnWave() {
  wave++
  const list = []
  for (let i = 0; i < PREVIEW.asteroidCount + wave - 1; i++) {
    let pos
    do {
      pos = { x: rng.next() * cfg.arena.width, y: rng.next() * cfg.arena.height }
    } while (Math.hypot(pos.x - state.ship.pos.x, pos.y - state.ship.pos.y) < PREVIEW.spawnMinDistance)
    const c = cfg.asteroids.large
    const speed = c.speedMin + rng.next() * (c.speedMax - c.speedMin)
    const a = rng.next() * Math.PI * 2
    list.push(makeAsteroid(state.nextId++, 'large', pos, { x: Math.cos(a) * speed, y: Math.sin(a) * speed }))
  }
  state = { ...state, asteroids: list }
}

let state = newState()
function reset() {
  wave = 0
  state = newState()
  spawnWave()
}
reset()

// --- Simulação com passo fixo (1/120 s) e acumulador ---------------------
/** @param {import('./core/physics.js').ShipInput} input @param {number} dt */
function step(input, dt) {
  if (state.phase === 'ended') return
  let ship = stepShip(state.ship, input, cfg, dt)
  const fired = fireShip(ship, input, cfg, dt)
  ship = { ...fired.ship, invulnerableFor: Math.max(0, fired.ship.invulnerableFor - dt) }

  /** @type {import('./core/physics.js').Projectile[]} */
  const projectiles = []
  for (const p of state.projectiles) {
    const moved = stepProjectile(p, cfg, dt)
    if (moved) projectiles.push(moved)
  }
  const asteroids = state.asteroids.map((a) => ({ ...a, pos: wrap(add(a.pos, scale(a.vel, dt)), cfg.arena) }))

  state = { ...state, ship, asteroids, projectiles: projectiles.concat(fired.projectiles) }
  state = resolveCollisions(state, detectCollisions(state), rng).state
  if (state.phase !== 'ended' && state.asteroids.length === 0) spawnWave()
}

// --- Desenho -------------------------------------------------------------
/** Desenha a nave nas posições do wrap perto das bordas, para não "sumir" ao cruzar. */
function drawShip() {
  const ship = state.ship
  // 4.5: a nave pisca enquanto está invulnerável.
  if (ship.invulnerableFor > 0 && Math.floor(ship.invulnerableFor * 10) % 2 === 0) return
  const r = cfg.ship.radius
  const inDash = ship.dashTimer > 0
  for (const ox of [-cfg.arena.width, 0, cfg.arena.width]) {
    for (const oy of [-cfg.arena.height, 0, cfg.arena.height]) {
      const x = ship.pos.x + ox
      const y = ship.pos.y + oy
      if (x < -2 * r || x > cfg.arena.width + 2 * r || y < -2 * r || y > cfg.arena.height + 2 * r) continue
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(ship.angle)
      // Chama do propulsor ou do Impulso.
      const input = readInput()
      if (inDash || input.thrust) {
        ctx.beginPath()
        ctx.moveTo(-r * 0.8, -r * 0.4)
        ctx.lineTo(-r * (inDash ? 2.6 : 1.6), 0)
        ctx.lineTo(-r * 0.8, r * 0.4)
        ctx.strokeStyle = inDash ? '#6cf' : '#f93'
        ctx.stroke()
      }
      // Corpo: triângulo com a ponta na direção do ângulo.
      ctx.beginPath()
      ctx.moveTo(r, 0)
      ctx.lineTo(-r * 0.8, -r * 0.7)
      ctx.lineTo(-r * 0.8, r * 0.7)
      ctx.closePath()
      ctx.strokeStyle = inDash ? '#6cf' : '#fff'
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.restore()
    }
  }
}

function drawProjectiles() {
  ctx.fillStyle = '#ff6'
  for (const p of state.projectiles) {
    ctx.beginPath()
    ctx.arc(p.pos.x, p.pos.y, 2.5, 0, Math.PI * 2)
    ctx.fill()
  }
}

function drawAsteroids() {
  ctx.strokeStyle = '#bbb'
  ctx.lineWidth = 2
  for (const a of state.asteroids) {
    // Desenha também as cópias do wrap perto das bordas.
    for (const ox of [-cfg.arena.width, 0, cfg.arena.width]) {
      for (const oy of [-cfg.arena.height, 0, cfg.arena.height]) {
        const x = a.pos.x + ox
        const y = a.pos.y + oy
        if (x < -a.radius || x > cfg.arena.width + a.radius || y < -a.radius || y > cfg.arena.height + a.radius) continue
        ctx.beginPath()
        ctx.arc(x, y, a.radius, 0, Math.PI * 2)
        ctx.stroke()
      }
    }
  }
}

function drawHud() {
  const ship = state.ship
  const s = cfg.ship.stats
  const speed = Math.hypot(ship.vel.x, ship.vel.y)
  const lines = [
    'PRÉVIA: girar A/D ou setas, propulsão W ou seta para cima, tiro Espaço, impulso Shift, reiniciar R',
    `vida ${ship.hp} / ${ship.maxHp}   pontos ${state.score}   onda ${wave}   asteroides ${state.asteroids.length}`,
    `velocidade ${speed.toFixed(0)} / ${s.maxSpeed} px/s`,
    `tiro: ${ship.fireCooldown > 0 ? 'recarregando ' + ship.fireCooldown.toFixed(2) + ' s' : 'pronto'}`,
    `impulso: ${ship.dashTimer > 0 ? 'em surto' : ship.dashCooldown > 0 ? 'recarregando ' + ship.dashCooldown.toFixed(2) + ' s' : 'pronto'}`,
  ]
  ctx.fillStyle = '#9ab'
  ctx.font = '14px monospace'
  ctx.textAlign = 'left'
  lines.forEach((t, i) => ctx.fillText(t, 10, 20 + i * 18))

  if (state.phase === 'ended') {
    ctx.fillStyle = '#f66'
    ctx.font = '32px monospace'
    ctx.textAlign = 'center'
    ctx.fillText('NAVE DESTRUÍDA', cfg.arena.width / 2, cfg.arena.height / 2)
    ctx.font = '16px monospace'
    ctx.fillText('aperte R para reiniciar', cfg.arena.width / 2, cfg.arena.height / 2 + 30)
  }
}

function draw() {
  ctx.fillStyle = '#05050f'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  drawAsteroids()
  drawProjectiles()
  drawShip()
  drawHud()
}

// --- Laço ---------------------------------------------------------------
let last = performance.now()
let acc = 0
/** @param {number} now */
function frame(now) {
  acc += Math.min((now - last) / 1000, cfg.time.maxFrameTime)
  last = now
  const input = readInput()
  while (acc >= cfg.time.fixedStep) {
    step(input, cfg.time.fixedStep)
    acc -= cfg.time.fixedStep
  }
  draw()
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
