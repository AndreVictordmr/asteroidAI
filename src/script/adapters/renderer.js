/**
 * Desenho em Canvas 2D com formas básicas: nave (triângulo), asteroides
 * (círculos), projéteis (pontos) e HUD em texto. Só lê o estado, nunca altera.
 * A arte e os efeitos (partículas) entram na tarefa 14.1.
 */

/**
 * @typedef {import('../core/collision.js').GameState} GameState
 * @typedef {import('../core/vec2.js').Vec2} Vec2
 */

/**
 * O que o renderer precisa para desenhar um quadro.
 * @typedef {Object} View
 * @property {GameState} state
 * @property {import('../core/physics.js').ShipInput} input Para desenhar a chama da propulsão.
 * @property {number} wave
 * @property {string} help Linha de ajuda dos controles.
 */

/**
 * @param {HTMLCanvasElement} canvas
 * @param {import('../core/config.js').GameConfig} cfg
 * @returns {{ render: (view: View) => void }}
 */
export function createRenderer(canvas, cfg) {
  const ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'))
  const { width, height } = cfg.arena
  canvas.width = width
  canvas.height = height

  /**
   * Chama `draw` na posição e nas cópias do wrap perto das bordas, para a
   * entidade não "sumir" ao cruzar.
   * @param {Vec2} pos
   * @param {number} r
   * @param {(x: number, y: number) => void} draw
   */
  function eachWrapCopy(pos, r, draw) {
    for (const ox of [-width, 0, width]) {
      for (const oy of [-height, 0, height]) {
        const x = pos.x + ox
        const y = pos.y + oy
        if (x < -r || x > width + r || y < -r || y > height + r) continue
        draw(x, y)
      }
    }
  }

  /** @param {View} view */
  function drawShip({ state, input }) {
    const ship = state.ship
    // 4.5: a nave pisca enquanto está invulnerável.
    if (ship.invulnerableFor > 0 && Math.floor(ship.invulnerableFor * 10) % 2 === 0) return
    const r = cfg.ship.radius
    const inDash = (ship.dashTimer ?? 0) > 0
    const color = inDash ? '#6cf' : '#fff'

    eachWrapCopy(ship.pos, 3 * r, (x, y) => {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(ship.angle)
      ctx.lineWidth = 2
      // Chama do propulsor (laranja) ou do Impulso (azul, mais longa).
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
      ctx.strokeStyle = color
      ctx.stroke()
      ctx.restore()
    })
  }

  /** @param {GameState} state */
  function drawAsteroids(state) {
    ctx.strokeStyle = '#bbb'
    ctx.lineWidth = 2
    for (const a of state.asteroids) {
      eachWrapCopy(a.pos, a.radius, (x, y) => {
        ctx.beginPath()
        ctx.arc(x, y, a.radius, 0, Math.PI * 2)
        ctx.stroke()
      })
    }
  }

  /** @param {GameState} state */
  function drawProjectiles(state) {
    ctx.fillStyle = '#ff6'
    for (const p of state.projectiles) {
      ctx.beginPath()
      ctx.arc(p.pos.x, p.pos.y, 2.5, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  /** @param {View} view */
  function drawHud({ state, wave, help }) {
    const ship = state.ship
    const speed = Math.hypot(ship.vel.x, ship.vel.y)
    const dashTimer = ship.dashTimer ?? 0
    const dashCooldown = ship.dashCooldown ?? 0
    const fireCooldown = ship.fireCooldown ?? 0
    const lines = [
      help,
      `vida ${ship.hp} / ${ship.maxHp}   pontos ${state.score}   onda ${wave}   asteroides ${state.asteroids.length}`,
      `velocidade ${speed.toFixed(0)} / ${ship.stats.maxSpeed} px/s`,
      `tiro: ${fireCooldown > 0 ? 'recarregando ' + fireCooldown.toFixed(2) + ' s' : 'pronto'}`,
      `impulso: ${dashTimer > 0 ? 'em surto' : dashCooldown > 0 ? 'recarregando ' + dashCooldown.toFixed(2) + ' s' : 'pronto'}`,
    ]
    ctx.fillStyle = '#9ab'
    ctx.font = '14px monospace'
    ctx.textAlign = 'left'
    lines.forEach((t, i) => ctx.fillText(t, 10, 20 + i * 18))

    if (state.phase === 'ended') {
      ctx.fillStyle = '#f66'
      ctx.font = '32px monospace'
      ctx.textAlign = 'center'
      ctx.fillText('NAVE DESTRUÍDA', width / 2, height / 2)
      ctx.font = '16px monospace'
      ctx.fillText('aperte R para reiniciar', width / 2, height / 2 + 30)
    }
  }

  return {
    render(view) {
      ctx.fillStyle = '#05050f'
      ctx.fillRect(0, 0, width, height)
      drawAsteroids(view.state)
      drawProjectiles(view.state)
      drawShip(view)
      drawHud(view)
    },
  }
}
