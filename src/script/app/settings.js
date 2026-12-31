/**
 * Configuração de jogo (25, 26): funções puras, sem E/S.
 * Os padrões ficam em `src/assets/conf/settings.json`; a gravação no
 * armazenamento local e a leitura de controle/toque ficam em outras tarefas.
 *
 * @typedef {'keyboard' | 'gamepad' | 'touch'} InputKind
 * @typedef {Object} GameSettings
 * @property {1} version
 * @property {{ sfx: number, music: number }} volume Volumes de 0 a 1.
 * @property {{ minScale: number, maxScale: number }} screen Escala do canvas em relação à Arena lógica.
 * @property {'auto' | InputKind} input 'auto' usa a detecção.
 */

/** @type {InputKind[]} */
const INPUT_KINDS = ['keyboard', 'gamepad', 'touch']

/**
 * Detecta o tipo de entrada (25.1). Prioridade: controle > toque > teclado.
 * @param {{ hasTouch: boolean, gamepads: number }} env
 * @returns {InputKind}
 */
export function detectInput(env) {
  if (env.gamepads > 0) return 'gamepad'
  if (env.hasTouch) return 'touch'
  return 'keyboard'
}

/**
 * Escala de exibição da Arena (26.1 a 26.4): cabe na janela mantendo a
 * proporção, limitada entre o mínimo e o máximo. Abaixo do mínimo, usa o mínimo
 * (a página rola ou avisa). A Arena lógica não muda.
 * @param {{ width: number, height: number }} win
 * @param {{ width: number, height: number }} arena
 * @param {{ minScale: number, maxScale: number }} screen
 * @returns {number}
 */
export function fitScale(win, arena, screen) {
  const fit = Math.min(win.width / arena.width, win.height / arena.height)
  const { minScale, maxScale } = screen
  // Medida inválida (NaN, infinito): cai no mínimo, que é sempre seguro.
  if (!Number.isFinite(fit)) return minScale
  return Math.min(maxScale, Math.max(minScale, fit))
}

/** @param {unknown} v @returns {v is number} */
const isUnit = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1

/** @param {unknown} v @returns {v is number} */
const isPositive = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0

/**
 * Lê a configuração do texto JSON. Nunca lança: texto malformado devolve os
 * padrões, e cada campo inválido ou fora do intervalo volta ao padrão (25.5).
 * @param {string} text
 * @param {GameSettings} defaults
 * @returns {GameSettings}
 */
export function parseSettings(text, defaults) {
  /** @type {any} */
  let raw = null
  try {
    raw = JSON.parse(text)
  } catch {
    raw = null
  }
  const obj = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const vol = obj.volume !== null && typeof obj.volume === 'object' ? obj.volume : {}
  const scr = obj.screen !== null && typeof obj.screen === 'object' ? obj.screen : {}

  let minScale = isPositive(scr.minScale) ? scr.minScale : defaults.screen.minScale
  let maxScale = isPositive(scr.maxScale) ? scr.maxScale : defaults.screen.maxScale
  // Mínimo maior que o máximo é incoerente: volta os dois ao padrão.
  if (minScale > maxScale) {
    minScale = defaults.screen.minScale
    maxScale = defaults.screen.maxScale
  }

  const input = obj.input === 'auto' || INPUT_KINDS.includes(obj.input) ? obj.input : defaults.input

  return {
    version: 1,
    volume: {
      sfx: isUnit(vol.sfx) ? vol.sfx : defaults.volume.sfx,
      music: isUnit(vol.music) ? vol.music : defaults.volume.music,
    },
    screen: { minScale, maxScale },
    input,
  }
}
