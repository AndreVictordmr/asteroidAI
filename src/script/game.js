// Ponto de entrada: liga os adaptadores, a sessão e o laço. Não tem lógica de jogo.
// Fluxo de telas (menu, mapa, loja...) vem de app/session.js; as opções de cada tela, de app/menus.js.

import { GameConfig } from './core/config.js'
import { createRng } from './core/rng.js'
import { createGameLoop } from './app/loop.js'
import { createSaveSystem } from './app/save.js'
import { createSession } from './app/session.js'
import { buildHud } from './app/hud.js'
import { buildMenu, phaseNumber, nodeLabel } from './app/menus.js'
import { createKeyboardInput } from './adapters/input.js'
import { createGamepadInput } from './adapters/gamepad.js'
import { createTouchControls } from './adapters/touch.js'
import { detectInput } from './app/settings.js'
import { createRenderer } from './adapters/renderer.js'
import { createLocalStorageAdapter } from './adapters/storage.js'
import { createAssets } from './adapters/assets.js'
import { survivalTimeLeft } from './core/run.js'
import assetManifest from '../assets/conf/assets.json'
import { createAudioPlayer } from './adapters/audio.js'
import { createSettingsStore } from './app/settingsStore.js'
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

const keyboard = createKeyboardInput(window)
const pad = createGamepadInput(navigator, (code) => keyboard.press(code))
// Controles na tela só em aparelho com toque (a escolha manual vem da configuração `input`).
const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0
const kind = settings.input === 'auto' ? detectInput({ hasTouch, gamepads: 0 }) : settings.input
const touch = kind === 'touch' ? createTouchControls(document, (code) => keyboard.press(code)) : null

/** Une teclado, controle e toque: qualquer um pode comandar a nave. */
const input = {
  read() {
    const parts = [keyboard.read(), pad.read(), touch?.read()].filter(Boolean)
    return {
      turn: /** @type {-1 | 0 | 1} */ (Math.max(-1, Math.min(1, parts.reduce((s, p) => s + p.turn, 0)))),
      thrust: parts.some((p) => p.thrust),
      fire: parts.some((p) => p.fire),
      dash: parts.some((p) => p.dash),
    }
  },
  onPress: keyboard.onPress,
}
// Imagens opcionais: os arquivos de src/assets/img/ entram no build; sem eles o jogo desenha vetor.
const imageUrls = /** @type {Record<string, string>} */ (
  import.meta.glob('../assets/img/*.{png,jpg,jpeg,webp,gif,svg}', { eager: true, query: '?url', import: 'default' })
)
const assets = createAssets(assetManifest, imageUrls)
const renderer = createRenderer(canvas, GameConfig, assets)
// Fora do núcleo, a semente pode vir do relógio.
const rng = createRng(Date.now() >>> 0)
const save = createSaveSystem(createLocalStorageAdapter(), () => Date.now(), GameConfig)
const storage = createLocalStorageAdapter()
const settingsStore = createSettingsStore(storage, /** @type {import('./app/settings.js').GameSettings} */ (settings))
const session = createSession({ cfg: GameConfig, rng, save, seed: () => Date.now() >>> 0, settingsStore })
const audio = createAudioPlayer(
  /** @type {Record<string, string>} */ (import.meta.glob('../assets/aud/*.{ogg,mp3,wav}', { eager: true, query: '?url', import: 'default' })),
)
// O navegador só libera o som depois de uma interação: a primeira tecla liga o áudio.
window.addEventListener('keydown', () => audio.resume())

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

// Setas esquerda e direita só navegam nos menus (na arena giram a nave).
input.onPress('ArrowDown', () => move(1))
input.onPress('ArrowUp', () => move(-1))
input.onPress('ArrowRight', () => session.machine.screen !== 'combat' && move(1))
input.onPress('ArrowLeft', () => session.machine.screen !== 'combat' && move(-1))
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
    pad.poll()
    audio.setVolume(session.settings.volume)
    for (const ev of session.drainEvents()) {
      audio.play(ev.type)
      if (ev.type === 'explosion') renderer.burst(ev.at, ev.source)
    }
    const run = session.run
    if (session.machine.screen === 'combat' && run) {
      const node = run.map.nodes[run.currentNodeId]
      const boss = node.kind === 'boss' || node.kind === 'miniBoss'
      const survivalLeft = node.arena === 'survival' ? survivalTimeLeft(run) : undefined
      const info = { name: nodeLabel(node, phaseNumber(run)), wave: run.waveIndex + 1, wavesTotal: run.wavesTotal, boss, survivalLeft }
      renderer.render({ state: run, input: input.read(), hud: buildHud(run, info), help: HELP })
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