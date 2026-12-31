// Ponto de entrada: liga os adaptadores, a sessão e o laço. Não tem lógica de jogo.
// Hoje roda a prévia (nave, tiro, impulso, asteroides e colisões).

import { GameConfig } from './core/config.js'
import { createRng } from './core/rng.js'
import { createGameLoop } from './app/loop.js'
import { createPreviewSession } from './app/preview.js'
import { createKeyboardInput } from './adapters/input.js'
import { createRenderer } from './adapters/renderer.js'

const HELP = 'girar A/D ou setas, propulsão W ou seta para cima, tiro Espaço, impulso Shift, reiniciar R'

const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('game'))
const input = createKeyboardInput(window)
const renderer = createRenderer(canvas, GameConfig)
// Fora do núcleo, a semente pode vir do relógio.
const session = createPreviewSession(GameConfig, createRng(Date.now() >>> 0))

input.onPress('KeyR', () => session.reset())

const loop = createGameLoop({
  step: (dt) => session.step(input.read(), dt),
  render: () => renderer.render({ state: session.state, input: input.read(), wave: session.wave, help: HELP }),
  fixedStep: GameConfig.time.fixedStep,
  maxFrameTime: GameConfig.time.maxFrameTime,
  now: () => performance.now(),
  requestFrame: (cb) => requestAnimationFrame(cb),
})

loop.start()
// Fecha o laço ao sair da página.
window.addEventListener('pagehide', () => loop.stop())
