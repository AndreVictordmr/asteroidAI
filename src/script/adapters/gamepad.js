/**
 * Entrada por controle (Gamepad API, 14.6). `read()` devolve o mesmo `ShipInput` do teclado e
 * `poll()` (uma vez por quadro) dispara as ações de menu na borda de subida do botão.
 *
 * Mapa (controle padrão): analógico esquerdo ou direcional gira; A ou gatilho direito atira;
 * direcional para cima, analógico para cima ou X propulsiona; B, LB ou RB faz o Impulso;
 * Start pausa e B volta nos menus; direcional e analógico escolhem; A confirma.
 */

const DEAD = 0.35

/** Converte o estado do controle em comandos. @param {{ axes: readonly number[], buttons: ReadonlyArray<{ pressed: boolean }> }} pad */
export function padToInput(pad) {
  const b = (/** @type {number} */ i) => pad.buttons[i]?.pressed === true
  const x = pad.axes[0] ?? 0
  const y = pad.axes[1] ?? 0
  const left = b(14) || x < -DEAD
  const right = b(15) || x > DEAD
  return {
    turn: /** @type {-1 | 0 | 1} */ ((right ? 1 : 0) - (left ? 1 : 0)),
    thrust: b(12) || y < -DEAD || b(2),
    fire: b(0) || b(7),
    dash: b(1) || b(4) || b(5),
  }
}

/** Ações de menu em cada botão, como códigos de tecla (os mesmos do teclado). @param {{ axes: readonly number[], buttons: ReadonlyArray<{ pressed: boolean }> }} pad */
export function padMenuKeys(pad) {
  const b = (/** @type {number} */ i) => pad.buttons[i]?.pressed === true
  const y = pad.axes[1] ?? 0
  /** @type {string[]} */
  const keys = []
  if (b(13) || y > 0.6) keys.push('ArrowDown')
  if (b(12) || y < -0.6) keys.push('ArrowUp')
  if (b(0)) keys.push('Enter')
  if (b(9) || b(1)) keys.push('Escape')
  return keys
}

/**
 * @param {{ getGamepads: () => ArrayLike<any> }} nav
 * @param {(code: string) => void} press Chamado na borda de subida de uma ação de menu.
 */
export function createGamepadInput(nav, press) {
  /** @type {Set<string>} */
  let held = new Set()
  const first = () => Array.from(nav.getGamepads?.() ?? []).find((g) => g && g.connected)
  return {
    connected: () => first() !== undefined,
    read() {
      const pad = first()
      return pad ? padToInput(pad) : { turn: /** @type {-1 | 0 | 1} */ (0), thrust: false, fire: false, dash: false }
    },
    poll() {
      const pad = first()
      const now = new Set(pad ? padMenuKeys(pad) : [])
      for (const k of now) if (!held.has(k)) press(k)
      held = now
    },
  }
}