// Ponto de entrada: liga os adaptadores, a sessão e o laço. Não tem lógica de jogo.
// Fluxo de telas (menu, mapa, loja...) vem de app/session.js; as opções de cada tela, de app/menus.js.

import { GameConfig } from './core/config.js'
import { createRng } from './core/rng.js'
import { createGameLoop } from './app/loop.js'
import { createSaveSystem } from './app/save.js'
import { createSession } from './app/session.js'
import { buildMenu, phaseNumber, nodeLabel } from './app/menus.js'
import { createKeyboardInput } from './adapters/input.js'
import { createRenderer } from './adapters/renderer.js'
import { createLocalStorageAdapter } from './adapters/storage.js'
import { fitScale } from './app/settings.js'
import settings from '../assets/conf/settings.json'

const HELP = ['girar A/D ou setas, propulsão W, tiro Espaço, impulso Shift, pausa Esc']

const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('game'))
// Escala: a arena cabe na janela (26.1), sem rolagem da página.
function fit() {
  const s = fitScale({ width: window.innerWidth, height: window.innerHeight }, GameConfig.arena, settings.screen)
  canvas.style.width = `${GameConfig.arena.width * s}px`
  canvas.style.height = `${GameConfig.arena.height * s}px`
}
window.addEventListener('resize', fit)
fit()

const input = createKeyboardInput(window)
const renderer = createRenderer(canvas, GameConfig)
// Fora do núcleo, a semente pode vir do relógio.
const rng = createRng(Date.now() >>> 0)
const save = createSaveSystem(createLocalStorageAdapter(), () => Date.now(), GameConfig)
const session = createSession({ cfg: GameConfig, rng, save, seed: () => Date.now() >>> 0 })

// Seleção do menu: volta ao topo quando a tela muda.
let selected = 0
let lastScreen = session.machine.screen
function menu() {
  const screen = session.machine.screen
  if (screen !== lastScreen) {
    lastScreen = screen
    selected = 0
  }
  return buildMenu(session, GameConfig)
}

/** Move a seleção pulando opções desabilitadas. @param {number} dir */
function move(dir) {
  const m = menu()
  if (!m || m.options.length === 0) return
  for (let i = 1; i <= m.options.length; i++) {
    const next = (selected + dir * i + m.options.length * i) % m.options.length
    if (!m.options[next].disabled) {
      selected = next
      return
    }
  }
}

input.onPress('ArrowDown', () => move(1))
input.onPress('ArrowUp', () => move(-1))
input.onPress('Enter', () => {
  const o = menu()?.options[selected]
  if (o && !o.disabled) o.run()
})
input.onPress('Escape', () => {
  const screen = session.machine.screen
  if (screen === 'combat') return void session.machine.send('pause')
  if (screen === 'pause') return void session.machine.send('resume')
  const back = menu()?.options.find((o) => o.label === 'Voltar')
  back?.run()
})

const loop = createGameLoop({
  step: (dt) => session.step(input.read(), dt),
  render: () => {
    const run = session.run
    if (session.machine.screen === 'combat' && run) {
      const node = run.map.nodes[run.currentNodeId]
      renderer.render({
        state: run,
        input: input.read(),
        node: { name: nodeLabel(node, phaseNumber(run)), wave: run.waveIndex + 1, wavesTotal: run.wavesTotal },
        help: HELP,
      })
      return
    }
    const m = menu()
    if (m) renderer.renderMenu(m, Math.min(selected, m.options.length - 1))
  },
  fixedStep: GameConfig.time.fixedStep,
  maxFrameTime: GameConfig.time.maxFrameTime,
  now: () => performance.now(),
  requestFrame: (cb) => requestAnimationFrame(cb),
})

loop.start()
// Fecha o laço ao sair da página.
window.addEventListener('pagehide', () => loop.stop())