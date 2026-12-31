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
 * @property {{ name: string, wave: number, wavesTotal: number }} node Nó e onda atuais.
 * @property {{ model: string, selected: string, build: string, message: string }} [panel] Painel de teste da prévia.
 * @property {string[]} help Linhas de ajuda dos controles.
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
    for (const p of state.projectiles) {
      const sphere = (p.blastDamage ?? 0) > 0
      ctx.fillStyle = p.owner === 'enemy' ? '#f55' : sphere ? '#f6f' : '#ff6'
      ctx.beginPath()
      ctx.arc(p.pos.x, p.pos.y, p.owner === 'enemy' ? 3.5 : sphere ? 6 : 2.5, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  /** @param {GameState} state */
  function drawEnemies(state) {
    ctx.lineWidth = 2
    for (const e of state.enemies) {
      const r = cfg.enemies[e.kind].radius
      // Aponta para onde se move.
      const angle = Math.atan2(e.vel.y, e.vel.x)
      eachWrapCopy(e.pos, r, (x, y) => {
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(angle)
        ctx.beginPath()
        if (e.kind === 'hunter') {
          // Batedor: "V" aberto, como no esboço.
          ctx.moveTo(-r, -r)
          ctx.lineTo(r, 0)
          ctx.lineTo(-r, r)
          ctx.lineTo(-r * 0.3, 0)
          ctx.closePath()
          ctx.strokeStyle = '#f84'
        } else {
          // Atirador: triângulo com um cano na frente.
          ctx.moveTo(r, 0)
          ctx.lineTo(-r, -r * 0.8)
          ctx.lineTo(-r, r * 0.8)
          ctx.closePath()
          ctx.moveTo(r, 0)
          ctx.lineTo(r * 1.6, 0)
          ctx.strokeStyle = '#c6f'
        }
        ctx.stroke()
        ctx.restore()
      })
    }
  }

  /** @param {GameState} state */
  function drawBoss(state) {
    const b = state.boss
    if (!b) return
    const r = cfg.bosses[b.profile].radius
    ctx.lineWidth = 3
    ctx.strokeStyle = b.profile === 'boss' ? '#f33' : '#fa3'
    eachWrapCopy(b.pos, r, (x, y) => {
      // Hexágono.
      ctx.beginPath()
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2
        const px = x + Math.cos(a) * r
        const py = y + Math.sin(a) * r
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      ctx.closePath()
      ctx.stroke()
    })
    // 8.3: barra de vida do chefe no topo.
    const w = width * 0.5
    const x0 = (width - w) / 2
    ctx.fillStyle = '#333'
    ctx.fillRect(x0, height - 24, w, 10)
    ctx.fillStyle = ctx.strokeStyle
    ctx.fillRect(x0, height - 24, w * Math.max(0, b.hp / b.maxHp), 10)
  }

  /** @param {View} view */
  function drawHud({ state, node, help, panel }) {
    const ship = state.ship
    const speed = Math.hypot(ship.vel.x, ship.vel.y)
    const dashTimer = ship.dashTimer ?? 0
    const dashCooldown = ship.dashCooldown ?? 0
    const fireCooldown = ship.fireCooldown ?? 0
    const shieldTime = ship.stats.shieldRechargeTime ?? 0
    const shieldCooldown = ship.shieldCooldown ?? 0
    const heatCapacity = ship.stats.heatCapacity ?? 0
    const heat = ship.heat ?? 0
    const overheat = ship.overheatTimer ?? 0
    const lines = [
      ...help,
      `vida ${ship.hp} / ${ship.maxHp}   pontos ${state.score}`,
      `nó: ${node.name}   onda ${node.wave} / ${node.wavesTotal}   asteroides ${state.asteroids.length}   inimigos ${state.enemies.length}`,
      `velocidade ${speed.toFixed(0)} / ${ship.stats.maxSpeed} px/s`,
      `tiro: ${overheat > 0 ? 'SUPERAQUECIDO ' + overheat.toFixed(1) + ' s' : fireCooldown > 0 ? 'recarregando ' + fireCooldown.toFixed(2) + ' s' : 'pronto'}`,
      `impulso: ${dashTimer > 0 ? 'em surto' : dashCooldown > 0 ? 'recarregando ' + dashCooldown.toFixed(2) + ' s' : 'pronto'}`,
      ...(shieldTime > 0 ? [`escudo: ${shieldCooldown > 0 ? 'recarregando ' + shieldCooldown.toFixed(1) + ' s' : 'pronto'}`] : []),
    ]
    if (panel) {
      lines.push(
        `modelo: ${panel.model}`,
        `melhoria selecionada: ${panel.selected}`,
        `build: ${panel.build}`,
        ...(panel.message ? [panel.message] : []),
      )
    }
    ctx.fillStyle = '#9ab'
    ctx.font = '13px monospace'
    ctx.textAlign = 'left'
    lines.forEach((t, i) => ctx.fillText(t, 10, 18 + i * 16))

    // 2.9: barra de calor da arma no canto inferior esquerdo; vermelha ao superaquecer.
    if (heatCapacity > 0) {
      const bw = 160
      const x0 = 10
      const y0 = height - 24
      ctx.fillStyle = '#333'
      ctx.fillRect(x0, y0, bw, 10)
      ctx.fillStyle = overheat > 0 ? '#f33' : '#fb3'
      const frac = overheat > 0 ? overheat / (ship.stats.overheatTime || 1) : heat / heatCapacity
      ctx.fillRect(x0, y0, bw * Math.min(1, Math.max(0, frac)), 10)
      ctx.fillStyle = '#9ab'
      ctx.fillText(overheat > 0 ? 'superaquecido' : 'calor', x0 + bw + 8, y0 + 9)
    }

    if (state.phase === 'ended') {
      ctx.fillStyle = '#f66'
      ctx.font = '32px monospace'
      ctx.textAlign = 'center'
      ctx.fillText('NAVE DESTRUÍDA', width / 2, height / 2)
      ctx.font = '16px monospace'
      ctx.fillText('aperte R para reiniciar', width / 2, height / 2 + 30)
    }
  }

  /** @param {GameState} state */
  function drawDrones(state) {
    ctx.strokeStyle = '#6f9'
    ctx.lineWidth = 2
    for (const d of state.drones ?? []) {
      ctx.beginPath()
      ctx.rect(d.pos.x - 4, d.pos.y - 4, 8, 8)
      ctx.stroke()
    }
  }

  /** Anel do escudo de impacto em volta da nave quando ele está pronto. @param {GameState} state */
  function drawShield(state) {
    const ship = state.ship
    if ((ship.stats.shieldRechargeTime ?? 0) <= 0 || (ship.shieldCooldown ?? 0) > 0) return
    ctx.strokeStyle = 'rgba(102, 204, 255, 0.6)'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.arc(ship.pos.x, ship.pos.y, cfg.ship.radius * 1.7, 0, Math.PI * 2)
    ctx.stroke()
  }

  return {
    render(view) {
      ctx.fillStyle = '#05050f'
      ctx.fillRect(0, 0, width, height)
      drawAsteroids(view.state)
      drawEnemies(view.state)
      drawBoss(view.state)
      drawProjectiles(view.state)
      drawDrones(view.state)
      drawShield(view.state)
      drawShip(view)
      drawHud(view)
    },
  }
}
