/**
 * Laço de jogo com passo fixo e acumulador (16.3). A cada quadro soma o tempo
 * real decorrido (limitado a `maxFrameTime`) e roda `step(dt)` quantas vezes
 * couber. Depois chama `render()` uma vez.
 *
 * `now` e `requestFrame` são injetados para poder testar sem navegador.
 * @param {Object} opts
 * @param {(dt: number) => void} opts.step
 * @param {() => void} opts.render
 * @param {number} opts.fixedStep Segundos por passo (1/120).
 * @param {number} opts.maxFrameTime Segundos máximos somados por quadro.
 * @param {() => number} opts.now Tempo em milissegundos.
 * @param {(cb: (t: number) => void) => void} opts.requestFrame
 * @returns {{ start: () => void, stop: () => void }}
 */
export function createGameLoop({ step, render, fixedStep, maxFrameTime, now, requestFrame }) {
  let running = false
  let last = 0
  let acc = 0

  /** @param {number} t */
  function frame(t) {
    if (!running) return
    acc += Math.min((t - last) / 1000, maxFrameTime)
    last = t
    while (acc >= fixedStep) {
      step(fixedStep)
      acc -= fixedStep
    }
    render()
    requestFrame(frame)
  }

  return {
    start() {
      if (running) return
      running = true
      last = now()
      acc = 0
      requestFrame(frame)
    },
    stop() {
      running = false
    },
  }
}
