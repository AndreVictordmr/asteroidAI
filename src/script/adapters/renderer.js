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
 * @property {import('../app/hud.js').HudData} hud Dados do HUD (vêm de uildHud).
 * @property {string[]} help Linhas de ajuda dos controles.
 */

/**
 * @param {HTMLCanvasElement} canvas
 * @param {import('../core/config.js').GameConfig} cfg
 * @param {{ get: (key: string) => any } | null} [assets] Imagens (ver `adapters/assets.js`); sem elas desenha vetor.
 * @returns {{ burst: (at: Vec2, source: 'asteroid' | 'enemy' | 'boss') => void, render: (view: View) => void, renderMenu: (menu: import('../app/menus.js').MenuView, selected: number) => void }}
 */
export function createRenderer(canvas, cfg, assets = null) {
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

  /**
   * Desenha o sprite `key` centrado em (x, y), com `size` px de lado e girado por `angle`
   * (sprites apontam para a direita). Devolve false se a imagem não existe.
   * @param {string} key @param {number} x @param {number} y @param {number} size @param {number} [angle]
   */
  function sprite(key, x, y, size, angle = 0) {
    const img = assets?.get(key)
    if (!img) return false
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    // Mantém a proporção da imagem: o maior lado vale `size`.
    const k = size / Math.max(img.naturalWidth || 1, img.naturalHeight || 1)
    const w = (img.naturalWidth || size) * k
    const h = (img.naturalHeight || size) * k
    ctx.drawImage(img, -w / 2, -h / 2, w, h)
    ctx.restore()
    return true
  }

  /** @param {View} view */
  function drawShip({ state, input }) {
    const ship = state.ship
    // 4.5: a nave pisca enquanto está invulnerável.
    if (ship.invulnerableFor > 0 && Math.floor(ship.invulnerableFor * 10) % 2 === 0) return
    const r = cfg.ship.radius
    const inDash = (ship.dashTimer ?? 0) > 0
    const color = inDash ? '#6cf' : '#fff'
    // Impulso fantasma: a nave some (fica translúcida) durante o surto.
    ctx.globalAlpha = inDash && ship.stats.dashGhost ? 0.3 : 1

    eachWrapCopy(ship.pos, 3 * r, (x, y) => {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(ship.angle)
      ctx.lineWidth = 2
      // Chama do propulsor (laranja) ou do Impulso (azul, mais longa).
      if (inDash || input.thrust) {
        const fl = assets?.sheet?.('flame')
        if (fl) {
          // Folha de animação da chama (desenhada atrás da nave, trilha para a esquerda).
          const fw = fl.img.naturalWidth / fl.frames
          const frame = Math.floor((performance.now() / 1000) * fl.fps) % fl.frames
          const size = r * (inDash ? 3.2 : 2.2)
          ctx.drawImage(fl.img, frame * fw, 0, fw, fl.img.naturalHeight, -r * 0.8 - size, -size / 2 * (fl.img.naturalHeight / fw), size, size * (fl.img.naturalHeight / fw))
        } else {
          ctx.beginPath()
          ctx.moveTo(-r * 0.8, -r * 0.4)
          ctx.lineTo(-r * (inDash ? 2.6 : 1.6), 0)
          ctx.lineTo(-r * 0.8, r * 0.4)
          ctx.strokeStyle = inDash ? '#6cf' : '#f93'
          ctx.stroke()
        }
      }
      // Corpo: sprite se existir; senão triângulo com a ponta na direção do ângulo.
      const img = assets?.get('ship')
      if (img) {
        const k = (r * 2.6) / Math.max(img.naturalWidth || 1, img.naturalHeight || 1)
        const w = (img.naturalWidth || r * 2.6) * k
        const h = (img.naturalHeight || r * 2.6) * k
        ctx.drawImage(img, -w / 2, -h / 2, w, h)
        ctx.restore()
        return
      }
      ctx.beginPath()
      ctx.moveTo(r, 0)
      ctx.lineTo(-r * 0.8, -r * 0.7)
      ctx.lineTo(-r * 0.8, r * 0.7)
      ctx.closePath()
      ctx.strokeStyle = color
      ctx.stroke()
      ctx.restore()
    })
    ctx.globalAlpha = 1
  }

  /** @param {GameState} state */
  function drawAsteroids(state) {
    ctx.strokeStyle = '#bbb'
    ctx.lineWidth = 2
    for (const a of state.asteroids) {
      eachWrapCopy(a.pos, a.radius, (x, y) => {
        const key = a.size === 'large' ? 'asteroidLarge' : a.size === 'medium' ? 'asteroidMedium' : 'asteroidSmall'
        if (sprite(key, x, y, a.radius * 2.2, a.id * 0.7)) return
        ctx.beginPath()
        ctx.arc(x, y, a.radius, 0, Math.PI * 2)
        ctx.stroke()
      })
    }
  }

  /** Cor e forma de cada tipo de tiro da nave (aparência por modificação). */
  const LOOKS = {
    shot: { color: '#ff3', len: 10, w: 2.5 },
    rapid: { color: '#ff3', len: 0, w: 0 }, // metralhadora: pontos amarelos (desenhado à parte)
    multi: { color: '#ff3', len: 10, w: 2.5 },
    pierce: { color: '#4f4', len: 12, w: 2.5 },
    bounce: { color: '#f33', len: 10, w: 2.5 },
  }

  /** @param {GameState} state */
  function drawProjectiles(state) {
    ctx.lineCap = 'round'
    for (const p of state.projectiles) {
      const { x, y } = p.pos
      if (p.owner === 'enemy') {
        if ((p.fuse ?? 0) > 0) {
          // Bomba: laranja e pulsando até explodir.
          ctx.fillStyle = '#f93'
          ctx.beginPath()
          ctx.arc(x, y, 7 + Math.sin(performance.now() / 80) * 1.5, 0, Math.PI * 2)
          ctx.fill()
          continue
        }
        if ((p.turnRate ?? 0) > 0) {
          // Tiro teleguiado: magenta com anel.
          ctx.fillStyle = '#f4d'
          ctx.beginPath()
          ctx.arc(x, y, 4.5, 0, Math.PI * 2)
          ctx.fill()
          ctx.strokeStyle = 'rgba(255, 68, 221, 0.5)'
          ctx.lineWidth = 1
          ctx.beginPath()
          ctx.arc(x, y, 8, 0, Math.PI * 2)
          ctx.stroke()
          continue
        }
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
        // Esfera: círculo roxo.
        ctx.fillStyle = '#a3f'
        ctx.beginPath()
        ctx.arc(x, y, 7, 0, Math.PI * 2)
        ctx.fill()
        continue
      }
      const look = LOOKS[/** @type {keyof typeof LOOKS} */ (p.look ?? 'shot')] ?? LOOKS.shot
      const speed = Math.hypot(p.vel.x, p.vel.y) || 1
      const dx = (p.vel.x / speed) * look.len
      const dy = (p.vel.y / speed) * look.len
      if (p.look === 'rapid') {
        // Metralhadora: pontos amarelos.
        ctx.fillStyle = look.color
        ctx.beginPath()
        ctx.arc(x, y, 2.2, 0, Math.PI * 2)
        ctx.fill()
        continue
      }
      // Demais tiros: traço na direção do movimento.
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
        if (sprite(e.kind, x, y, r * 2.4, angle)) return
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

  /** Cor do chefe pelo perfil (chefes em tons quentes, mini chefes mais claros). */
  const BOSS_COLOR = { scouterMaster: '#f33', attacker: '#f93', motherShip: '#c4f', eliteHunter: '#fa3', eliteShooter: '#d6f' }

  /**
   * Forma de vetor de cada perfil de chefe, centrada em (x, y) com raio r (a falta de sprite).
   * @param {string} profile @param {number} x @param {number} y @param {number} r @param {number} angle
   */
  function bossShape(profile, x, y, r, angle) {
    ctx.save()
    ctx.translate(x, y)
    ctx.beginPath()
    if (profile === 'scouterMaster') {
      // Hexágono, como no esboço.
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r)
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
      }
      ctx.closePath()
    } else if (profile === 'attacker') {
      // Losango com um cano em cada ponta.
      ctx.moveTo(0, -r)
      ctx.lineTo(r, 0)
      ctx.lineTo(0, r)
      ctx.lineTo(-r, 0)
      ctx.closePath()
      for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
        ctx.moveTo(dx * r, dy * r)
        ctx.lineTo(dx * r * 1.3, dy * r * 1.3)
      }
    } else if (profile === 'motherShip') {
      // Casco largo: semicírculo voltado para o centro da arena.
      ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2)
      ctx.closePath()
      ctx.moveTo(-r * 0.4, -r * 0.5)
      ctx.lineTo(-r * 0.4, r * 0.5)
    } else if (profile === 'eliteHunter') {
      // "V" do batedor, em tamanho de chefe, apontando para onde se move.
      ctx.rotate(angle)
      ctx.moveTo(-r, -r)
      ctx.lineTo(r, 0)
      ctx.lineTo(-r, r)
      ctx.lineTo(-r * 0.3, 0)
      ctx.closePath()
    } else {
      // Atirador elite: triângulo com cano, apontando para onde se move.
      ctx.rotate(angle)
      ctx.moveTo(r, 0)
      ctx.lineTo(-r, -r * 0.8)
      ctx.lineTo(-r, r * 0.8)
      ctx.closePath()
      ctx.moveTo(r, 0)
      ctx.lineTo(r * 1.6, 0)
    }
    ctx.stroke()
    ctx.restore()
  }

  /** @param {GameState} state */
  function drawBoss(state) {
    const b = state.boss
    if (!b) return
    const def = cfg.bosses[b.profile]
    const r = def.radius
    const color = /** @type {Record<string, string>} */ (BOSS_COLOR)[b.profile] ?? '#f33'
    ctx.lineWidth = 3
    ctx.strokeStyle = color
    // Chefe escondido (aparece e some): quase invisível e sem colisão.
    ctx.globalAlpha = b.hidden ? 0.12 : 1
    const angle = Math.atan2(b.vel?.y ?? 0, b.vel?.x ?? 1)
    eachWrapCopy(b.pos, r, (x, y) => {
      if (sprite(b.profile, x, y, r * 2.2, def.tier === 'miniBoss' ? angle : 0)) return
      bossShape(b.profile, x, y, r, angle)
    })
    ctx.globalAlpha = 1
    // 8.3: barra de vida do chefe, com o nome e a etapa.
    const w = width * 0.5
    const x0 = (width - w) / 2
    ctx.fillStyle = '#333'
    ctx.fillRect(x0, height - 24, w, 10)
    ctx.fillStyle = color
    ctx.fillRect(x0, height - 24, w * Math.max(0, b.hp / b.maxHp), 10)
    ctx.font = '12px monospace'
    ctx.textAlign = 'center'
    ctx.fillStyle = '#cde'
    ctx.fillText(`${def.name ?? b.profile}${def.tier === 'boss' ? `  etapa ${b.stage ?? 1}/3` : ''}`, width / 2, height - 30)
  }

  /** @param {View} view */
  function drawHud({ state, hud, help }) {
    ctx.textAlign = 'left'
    ctx.font = '14px monospace'
    // Vida em quadradinhos, pontos, moedas e nó.
    ctx.fillStyle = '#9ab'
    ctx.fillText('VIDA', 12, 22)
    for (let i = 0; i < hud.maxHp; i++) {
      ctx.fillStyle = i < hud.hp ? '#f55' : '#422'
      ctx.fillRect(56 + i * 16, 11, 12, 12)
    }
    ctx.fillStyle = '#9ab'
    ctx.fillText(`PONTOS ${hud.score}   MOEDAS ${hud.coins}`, 12, 42)
    ctx.textAlign = 'right'
    ctx.fillText(hud.node, width - 12, 22)
    if (hud.wave) ctx.fillText(hud.wave, width - 12, 42)

    // Barras de Impulso, calor e escudo no canto inferior esquerdo.
    ctx.textAlign = 'left'
    ctx.font = '12px monospace'
    hud.bars.forEach((b, i) => {
      const y = height - 18 - (hud.bars.length - 1 - i) * 18
      ctx.fillStyle = '#233'
      ctx.fillRect(100, y - 9, 150, 10)
      ctx.fillStyle = b.warning ? '#f33' : b.ready ? '#6df' : '#fb3'
      ctx.fillRect(100, y - 9, 150 * Math.min(1, Math.max(0, b.fill)), 10)
      ctx.fillStyle = '#9ab'
      ctx.fillText(b.label, 12, y)
    })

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
    if (help.length > 0) {
      ctx.fillStyle = '#567'
      ctx.font = '12px monospace'
      ctx.textAlign = 'center'
      help.forEach((t, i) => ctx.fillText(t, width / 2, height - 8 - i * 14))
    }
  }
  /** @param {GameState} state */
  function drawDrones(state) {
    ctx.lineWidth = 2
    for (const d of state.drones ?? []) {
      if (d.kind === 'guard') {
        const spinning = d.phase === 'spin'
        const r = cfg.drones.guard.radius
        if (spinning) {
          // Órbita do giro e o drone aceso: dá dano a quem tocar.
          ctx.strokeStyle = 'rgba(255, 150, 60, 0.25)'
          ctx.lineWidth = 1
          ctx.beginPath()
          ctx.arc(state.ship.pos.x, state.ship.pos.y, cfg.drones.guard.spinRadius, 0, Math.PI * 2)
          ctx.stroke()
          ctx.lineWidth = 2
        }
        if (sprite('droneGuard', d.pos.x, d.pos.y, r * 2.4, (d.spinAngle ?? 0) * 3)) continue
        ctx.strokeStyle = spinning ? '#fa4' : (d.timer ?? 0) > 0 ? '#654' : '#da6'
        ctx.beginPath()
        ctx.moveTo(d.pos.x, d.pos.y - r)
        ctx.lineTo(d.pos.x + r, d.pos.y)
        ctx.lineTo(d.pos.x, d.pos.y + r)
        ctx.lineTo(d.pos.x - r, d.pos.y)
        ctx.closePath()
        ctx.stroke()
        continue
      }
      // Drone de tiro: sprite ou quadrado; apagado enquanto recarrega.
      if (sprite('droneShooter', d.pos.x, d.pos.y, 18)) continue
      ctx.strokeStyle = d.fireCooldown > 0 ? '#375' : '#6f9'
      ctx.beginPath()
      ctx.rect(d.pos.x - 4, d.pos.y - 4, 8, 8)
      ctx.stroke()
    }
  }

  /** @type {Array<{ x: number, y: number, vx: number, vy: number, life: number, max: number, color: string }>} */
  const particles = []
  let lastDraw = 0

  /** @type {Array<{ x: number, y: number, t: number, size: number }>} */
  const blasts = []

  /** Explosão (só visual): folha de animação se existir, senão partículas. @param {Vec2} at @param {'asteroid' | 'enemy' | 'boss'} source */
  function burst(at, source) {
    if (assets?.sheet?.('explosion')) {
      blasts.push({ x: at.x, y: at.y, t: 0, size: source === 'boss' ? 220 : source === 'enemy' ? 80 : 60 })
      return
    }
    const n = source === 'boss' ? 60 : source === 'enemy' ? 22 : 14
    const color = source === 'enemy' ? '#f84' : source === 'boss' ? '#f55' : '#ccd'
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2
      const sp = 40 + Math.random() * (source === 'boss' ? 260 : 150)
      particles.push({ x: at.x, y: at.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.5 + Math.random() * 0.4, max: 0.9, color })
    }
  }

  function drawParticles() {
    const now = performance.now()
    const dt = lastDraw ? Math.min(0.05, (now - lastDraw) / 1000) : 0
    lastDraw = now
    const sheet = assets?.sheet?.('explosion')
    if (sheet) {
      const fw = sheet.img.naturalWidth / sheet.frames
      for (let i = blasts.length - 1; i >= 0; i--) {
        const b = blasts[i]
        b.t += dt
        const frame = Math.floor(b.t * sheet.fps)
        if (frame >= sheet.frames) {
          blasts.splice(i, 1)
          continue
        }
        const h = b.size * (sheet.img.naturalHeight / fw)
        ctx.drawImage(sheet.img, frame * fw, 0, fw, sheet.img.naturalHeight, b.x - b.size / 2, b.y - h / 2, b.size, h)
      }
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]
      p.life -= dt
      if (p.life <= 0) {
        particles.splice(i, 1)
        continue
      }
      p.x += p.vx * dt
      p.y += p.vy * dt
      ctx.globalAlpha = Math.min(1, p.life / p.max)
      ctx.fillStyle = p.color
      ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3)
    }
    ctx.globalAlpha = 1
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

  // ---- Cartões (melhorias e naves) ----
  const CARD_W = 290
  const CARD_H = 132
  const CARDS_PER_ROW = 3
  const GAP = 14
  const RARITY_COLOR = { common: '#aab', uncommon: '#6c6', rare: '#59f', epic: '#c6f', legendary: '#fb3' }
  let firstRow = 0

  /** Quebra o texto em linhas que cabem em `maxW` px. @param {string} text @param {number} maxW */
  function wrap(text, maxW) {
    /** @type {string[]} */
    const lines = []
    let cur = ''
    for (const word of text.split(' ')) {
      const test = cur ? `${cur} ${word}` : word
      if (ctx.measureText(test).width > maxW && cur) {
        lines.push(cur)
        cur = word
      } else cur = test
    }
    if (cur) lines.push(cur)
    return lines
  }

  /**
   * Desenha uma fileira de cartões centrada, a partir de `y`. `selected` é o índice na fileira (-1 = nenhum).
   * @param {import('../app/menus.js').Card[]} cards @param {number} y @param {number} selected
   * @param {boolean} pick Se são selecionáveis. @param {boolean[]} [disabled]
   */
  function drawCardRow(cards, y, selected, pick, disabled = []) {
    const total = cards.length * CARD_W + (cards.length - 1) * GAP
    const x0 = (width - total) / 2
    cards.forEach((c, i) => {
      const x = x0 + i * (CARD_W + GAP)
      const on = pick && i === selected
      const off = disabled[i] === true
      const color = RARITY_COLOR[c.rarity] ?? '#aab'
      ctx.fillStyle = on ? '#1a2540' : '#0e1426'
      ctx.fillRect(x, y, CARD_W, CARD_H)
      ctx.strokeStyle = off ? '#445' : color
      ctx.lineWidth = on ? 3 : 1.5
      ctx.strokeRect(x, y, CARD_W, CARD_H)
      ctx.textAlign = 'left'
      ctx.font = 'bold 16px monospace'
      ctx.fillStyle = off ? '#778' : on ? '#ff6' : '#fff'
      ctx.fillText(c.title, x + 10, y + 22)
      // Ícone opcional (arquivo icon_<id>.png), no canto superior direito do cartão.
      const icon = c.icon ? assets?.get(c.icon) : null
      if (icon) {
        const k = 40 / Math.max(icon.naturalWidth || 1, icon.naturalHeight || 1)
        ctx.drawImage(icon, x + CARD_W - 10 - icon.naturalWidth * k, y + 8, icon.naturalWidth * k, icon.naturalHeight * k)
      }
      ctx.font = '11px monospace'
      ctx.fillStyle = off ? '#667' : color
      ctx.fillText(c.tag, x + 10, y + 40)
      ctx.font = '13px monospace'
      ctx.fillStyle = off ? '#667' : '#bcd'
      wrap(c.description, CARD_W - 20).slice(0, 4).forEach((ln, k) => ctx.fillText(ln, x + 10, y + 62 + k * 16))
      if (c.footer) {
        ctx.font = 'bold 13px monospace'
        ctx.textAlign = 'right'
        ctx.fillStyle = off ? '#a55' : '#fd6'
        ctx.fillText(c.footer, x + CARD_W - 10, y + CARD_H - 10)
      }
    })
    ctx.textAlign = 'center'
  }
  return {
    burst,
    /** Telas que não são o combate: imagem, título, linhas, cartões e opções (a selecionada em destaque). */
    renderMenu(menu, selected) {
      ctx.fillStyle = '#05050f'
      ctx.fillRect(0, 0, width, height)
      ctx.textAlign = 'center'
      let y = 70
      // Imagem da tela (menu, cutscene), se existir: até 300 px de altura, proporção mantida.
      const img = menu.image ? assets?.get(menu.image) : null
      if (img) {
        const k = Math.min(1, 300 / img.naturalHeight, (width - 80) / img.naturalWidth)
        const w = img.naturalWidth * k
        const h = img.naturalHeight * k
        ctx.drawImage(img, (width - w) / 2, 20, w, h)
        y = 20 + h + 40
      }
      ctx.fillStyle = '#fff'
      ctx.font = '34px monospace'
      ctx.fillText(menu.title, width / 2, y)
      y += 30
      ctx.font = '16px monospace'
      ctx.fillStyle = '#9ab'
      for (const line of menu.lines) {
        ctx.fillText(line, width / 2, y)
        y += 22
      }
      y += 10

      // Cartões só para mostrar (recompensa, build).
      if (menu.cards && menu.cards.length > 0) {
        drawCardRow(menu.cards, y, -1, false)
        y += CARD_H + 16
      }

      const cardIdx = []
      const plainIdx = []
      menu.options.forEach((o, i) => (o.card ? cardIdx : plainIdx).push(i))
      const bottom = height - 40

      // Grade de cartões selecionáveis, com rolagem por linha.
      if (cardIdx.length > 0) {
        const plainRoom = Math.min(plainIdx.length, 4) * 26 + 6
        const rowsFit = Math.max(1, Math.floor((bottom - plainRoom - y) / (CARD_H + 12)))
        const totalRows = Math.ceil(cardIdx.length / CARDS_PER_ROW)
        const selPos = cardIdx.indexOf(selected)
        if (selPos >= 0) {
          const selRow = Math.floor(selPos / CARDS_PER_ROW)
          if (selRow < firstRow) firstRow = selRow
          if (selRow >= firstRow + rowsFit) firstRow = selRow - rowsFit + 1
        }
        firstRow = Math.max(0, Math.min(firstRow, Math.max(0, totalRows - rowsFit)))
        for (let r = 0; r < rowsFit; r++) {
          const row = firstRow + r
          const items = cardIdx.slice(row * CARDS_PER_ROW, row * CARDS_PER_ROW + CARDS_PER_ROW)
          if (items.length === 0) break
          drawCardRow(items.map((i) => menu.options[i].card), y, items.indexOf(selected), true, items.map((i) => menu.options[i].disabled === true))
          y += CARD_H + 12
        }
        ctx.fillStyle = '#667'
        ctx.font = '12px monospace'
        ctx.textAlign = 'center'
        if (firstRow > 0) ctx.fillText('▲ mais acima', width / 2, y - CARD_H - 16)
        if (firstRow + rowsFit < totalRows) ctx.fillText('▼ mais abaixo', width / 2, y + 4)
        y += 16
      }

      // Opções simples (Voltar, Renovar, Sair...). Sem cartões, ocupam o resto da tela com rolagem.
      const rows = Math.max(3, Math.floor((bottom - y) / 26))
      const sel = plainIdx.indexOf(selected)
      const first = cardIdx.length > 0 ? 0 : Math.min(Math.max(0, (sel < 0 ? 0 : sel) - Math.floor(rows / 2)), Math.max(0, plainIdx.length - rows))
      ctx.font = '16px monospace'
      ctx.textAlign = 'center'
      plainIdx.slice(first, first + rows).forEach((i, k) => {
        const o = menu.options[i]
        ctx.fillStyle = o.disabled ? '#556' : i === selected ? '#ff6' : '#cde'
        ctx.fillText(`${i === selected ? '> ' : '  '}${o.label}`, width / 2, y + k * 26)
      })
      ctx.fillStyle = '#667'
      ctx.font = '12px monospace'
      if (first > 0) ctx.fillText('▲ mais acima', width / 2, y - 20)
      if (first + rows < plainIdx.length) ctx.fillText(`▼ mais abaixo (${plainIdx.length - first - rows})`, width / 2, y + rows * 26)
      ctx.fillStyle = '#667'
      ctx.fillText('setas: escolher   Enter: confirmar   Esc: voltar', width / 2, height - 14)
    },
    render(view) {
      ctx.fillStyle = '#05050f'
      ctx.fillRect(0, 0, width, height)
      const bg = assets?.get('background')
      if (bg) ctx.drawImage(bg, 0, 0, width, height)
      drawAsteroids(view.state)
      drawEnemies(view.state)
      drawBoss(view.state)
      drawProjectiles(view.state)
      drawDrones(view.state)
      drawShield(view.state)
      drawShip(view)
      drawParticles()
      drawHud(view)
    },
  }
}
