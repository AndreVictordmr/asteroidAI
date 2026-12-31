/**
 * Teclado. Converte as teclas pressionadas no comando da nave (`ShipInput`).
 * Controle (Gamepad API) e toque entram na tarefa 14.6, com o mesmo `read()`.
 *
 * Teclas: girar A/D ou setas, propulsão W ou seta para cima, tiro Espaço,
 * Impulso Shift. Esquerda e direita juntas se anulam.
 */

const GAME_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', 'Escape', 'KeyA', 'KeyD', 'KeyW', 'Space', 'ShiftLeft', 'ShiftRight']

/**
 * @param {Window} target Onde escutar os eventos de teclado.
 * @returns {{ read: () => import('../core/physics.js').ShipInput, onPress: (code: string, fn: () => void) => void, press: (code: string) => void }}
 */
export function createKeyboardInput(target) {
  /** @type {Set<string>} */
  const keys = new Set()
  /** @type {Map<string, () => void>} */
  const actions = new Map()

  target.addEventListener('keydown', (e) => {
    keys.add(e.code)
    if (GAME_KEYS.includes(e.code)) e.preventDefault()
    if (!e.repeat) actions.get(e.code)?.()
  })
  target.addEventListener('keyup', (e) => keys.delete(e.code))
  // Ao perder o foco, solta tudo para a nave não ficar acelerando sozinha.
  target.addEventListener('blur', () => keys.clear())

  return {
    read() {
      const left = keys.has('ArrowLeft') || keys.has('KeyA')
      const right = keys.has('ArrowRight') || keys.has('KeyD')
      return {
        turn: /** @type {-1 | 0 | 1} */ ((right ? 1 : 0) - (left ? 1 : 0)),
        thrust: keys.has('ArrowUp') || keys.has('KeyW'),
        fire: keys.has('Space'),
        dash: keys.has('ShiftLeft') || keys.has('ShiftRight'),
      }
    },
    /** Ação de uma tecla fora do comando da nave (ex.: reiniciar). */
    onPress(code, fn) {
      actions.set(code, fn)
    },
    /** Dispara a ação de uma tecla por outra entrada (controle, toque). */
    press(code) {
      actions.get(code)?.()
    },
  }
}
