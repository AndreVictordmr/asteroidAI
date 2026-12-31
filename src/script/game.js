// Ponto de entrada: liga os adaptadores, a sessão e o laço. Não tem lógica de jogo.
// Hoje roda a prévia (nave, tiro, impulso, asteroides, inimigos, chefes e colisões).

import { GameConfig } from './core/config.js'
import { createRng } from './core/rng.js'
import { createGameLoop } from './app/loop.js'
import { createPreviewSession } from './app/preview.js'
import { createKeyboardInput } from './adapters/input.js'
import { createRenderer } from './adapters/renderer.js'

const HELP = 'girar A/D ou setas, propulsão W, tiro Espaço, impulso Shift, reiniciar R'
const HELP_TEST = 'teste: modelo 1/2/3, escolher melhoria Q/E, aplicar F'

const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('game'))
const input = createKeyboardInput(window)
const renderer = createRenderer(canvas, GameConfig)
// Fora do núcleo, a semente pode vir do relógio.
const session = createPreviewSession(GameConfig, createRng(Date.now() >>> 0))

input.onPress('KeyR', () => session.reset())
input.onPress('Digit1', () => session.selectModel(0))
input.onPress('Digit2', () => session.selectModel(1))
input.onPress('Digit3', () => session.selectModel(2))
input.onPress('KeyQ', () => session.cycle(-1))
input.onPress('KeyE', () => session.cycle(1))
input.onPress('KeyF', () => session.grantSelected())

const loop = createGameLoop({
  step: (dt) => session.step(input.read(), dt),
  render: () =>
    renderer.render({ state: session.state, input: input.read(), node: session.node, panel: session.panel, help: [HELP, HELP_TEST] }),
  fixedStep: GameConfig.time.fixedStep,
  maxFrameTime: GameConfig.time.maxFrameTime,
  now: () => performance.now(),
  requestFrame: (cb) => requestAnimationFrame(cb),
})

loop.start()
// Fecha o laço ao sair da página.
window.addEventListener('pagehide', () => loop.stop())
