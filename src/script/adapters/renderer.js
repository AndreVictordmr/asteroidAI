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
 * @returns {{ render: (view: View) => void, renderMenu: (menu: import('../app/menus.js').MenuView, selected: number) => void }}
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

  /** Cor e forma de cada tipo de tiro da nave (aparência por modificação). */
  const LOOKS = {
    shot: { color: '#ff6', len: 9, w: 2.5 },
    rapid: { color: '#fc4', len: 5, w: 1.5 },
    multi: { color: '#f94', len: 8, w: 2.5 },
    pierce: { color: '#9f6', len: 14, w: 2 },
    bounce: { color: '#6cf', len: 8, w: 3 },
  }

  /** @param {GameState} state */
  function drawProjectiles(state) {
    ctx.lineCap = 'round'
    for (const p of state.projectiles) {
      const { x, y } = p.pos
      if (p.owner === 'enemy') {
        ctx.fillStyle = '#f55'
        ctx.beginPath()
        ctx.arc(x, y, 3.5, 0, Math.PI * 2)
        ctx.fill()
        continue
      }
      if (p.owner === 'drone') {
        ctx.fillStyle = '#6f9'
        ctx.beginPath()
        ctx.arc(x, y, 3, 0, Math.PI * 2)
        ctx.fill()
        continue
      }
      if ((p.blastDamage ?? 0) > 0) {
        // Esfera: miolo cheio com anel do raio da explosão.
        ctx.fillStyle = '#f6f'
        ctx.beginPath()
        ctx.arc(x, y, 6, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = 'rgba(255, 102, 255, 0.4)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.arc(x, y, 11, 0, Math.PI * 2)
        ctx.stroke()
        continue
      }
      // Demais tiros: traço na direção do movimento.
      const look = LOOKS[/** @type {keyof typeof LOOKS} */ (p.look ?? 'shot')] ?? LOOKS.shot
      const speed = Math.hypot(p.vel.x, p.vel.y) || 1
      const dx = (p.vel.x / speed) * look.len
      const dy = (p.vel.y / speed) * look.len
      ctx.strokeStyle = look.color
      ctx.lineWidth = look.w
      ctx.beginPath()
      ctx.moveTo(x - dx, y - dy)
      ctx.lineTo(x, y)
      ctx.stroke()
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
      `${node.name}   onda ${node.wave} / ${node.wavesTotal}   asteroides ${state.asteroids.length}   inimigos ${state.enemies.length}`,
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

    // Aviso entre ondas: mostra a contagem para a próxima onda nascer.
    const timer = /** @type {{ waveTimer?: number }} */ (state).waveTimer ?? 0
    if (state.phase === 'waveCleared') {
      ctx.fillStyle = '#9fd'
      ctx.font = '28px monospace'
      ctx.textAlign = 'center'
      ctx.fillText('Onda concluída', width / 2, height / 2 - 10)
      ctx.font = '18px monospace'
      ctx.fillText(`próxima onda em ${Math.ceil(timer)}`, width / 2, height / 2 + 20)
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
    /** Telas que não são o combate: título, linhas e opções, com a selecionada destacada. */
    renderMenu(menu, selected) {
      ctx.fillStyle = '#05050f'
      ctx.fillRect(0, 0, width, height)
      ctx.textAlign = 'center'
      ctx.fillStyle = '#fff'
      ctx.font = '36px monospace'
      ctx.fillText(menu.title, width / 2, 90)
      ctx.font = '16px monospace'
      ctx.fillStyle = '#9ab'
      menu.lines.forEach((t, i) => ctx.fillText(t, width / 2, 140 + i * 24))
      const top = 140 + menu.lines.length * 24 + 30
      // Rolagem: mostra só uma janela de opções que acompanha a selecionada.
      const rows = Math.max(3, Math.floor((height - 60 - top) / 28))
      const first = Math.min(Math.max(0, selected - Math.floor(rows / 2)), Math.max(0, menu.options.length - rows))
      const shown = menu.options.slice(first, first + rows)
      shown.forEach((o, k) => {
        const i = first + k
        ctx.fillStyle = o.disabled ? '#556' : i === selected ? '#ff6' : '#cde'
        ctx.fillText(`${i === selected ? '> ' : '  '}${o.label}`, width / 2, top + k * 28)
      })
      ctx.fillStyle = '#667'
      if (first > 0) ctx.fillText('▲ mais acima', width / 2, top - 22)
      if (first + rows < menu.options.length) ctx.fillText(`▼ mais abaixo (${menu.options.length - first - rows})`, width / 2, top + rows * 28)
      ctx.fillStyle = '#667'
      ctx.font = '13px monospace'
      ctx.fillText('setas: escolher   Enter: confirmar   Esc: voltar', width / 2, height - 20)
    },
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
