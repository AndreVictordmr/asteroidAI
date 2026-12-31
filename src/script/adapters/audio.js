/**
 * Áudio com Web Audio, sem arquivos: os sons são sintetizados (osciladores e ruído). O contexto só
 * é criado na primeira interação do jogador (política de reprodução automática dos navegadores).
 * Efeitos e música têm volumes separados (0 a 1).
 */

/**
 * Receita de cada evento do jogo: forma de onda, frequência inicial e final (Hz), duração (s),
 * ganho relativo e se usa ruído (explosões).
 * @type {Record<string, { wave: OscillatorType, from: number, to: number, time: number, gain: number, noise?: boolean }>}
 */
export const SOUNDS = {
  shot: { wave: 'square', from: 880, to: 440, time: 0.06, gain: 0.12 },
  explosion: { wave: 'sawtooth', from: 160, to: 40, time: 0.35, gain: 0.3, noise: true },
  shipDamaged: { wave: 'sawtooth', from: 220, to: 70, time: 0.4, gain: 0.35 },
  shieldAbsorbed: { wave: 'sine', from: 500, to: 1200, time: 0.25, gain: 0.3 },
  dash: { wave: 'triangle', from: 300, to: 900, time: 0.18, gain: 0.25 },
  waveCleared: { wave: 'sine', from: 520, to: 780, time: 0.5, gain: 0.25 },
  bossDefeated: { wave: 'sawtooth', from: 200, to: 600, time: 0.9, gain: 0.35, noise: true },
  runEnded: { wave: 'sawtooth', from: 300, to: 50, time: 1.2, gain: 0.35 },
}

/**
 * @returns {{ resume: () => void, play: (type: string) => void, setVolume: (v: { sfx: number, music: number }) => void }}
 */
export function createAudioPlayer(files = {}) {
  /** Nome do arquivo (sem extensão) -> caminho. Ex.: `shot`, `explosion`, `music`. */
  const fileUrls = Object.fromEntries(Object.entries(files).map(([path, url]) => [(path.split('/').pop() ?? '').replace(/\.[^.]+$/, ''), url]))
  const hasMusicFile = 'music' in fileUrls
  /** @type {Map<string, AudioBuffer>} */
  const buffers = new Map()
  /** @type {AudioContext | null} */
  let ctx = null
  /** @type {GainNode | null} */
  let sfxGain = null
  /** @type {GainNode | null} */
  let musicGain = null
  let volume = { sfx: 0.8, music: 0.5 }
  let musicStarted = false

  function ensure() {
    if (ctx) return ctx
    const Ctx = globalThis.AudioContext ?? /** @type {any} */ (globalThis).webkitAudioContext
    if (!Ctx) return null
    ctx = new Ctx()
    sfxGain = ctx.createGain()
    musicGain = ctx.createGain()
    sfxGain.connect(ctx.destination)
    musicGain.connect(ctx.destination)
    apply()
    // Arquivos de som (opcionais): carregados em segundo plano; enquanto não chegam, vale o som sintetizado.
    for (const [name, url] of Object.entries(fileUrls)) {
      fetch(url)
        .then((r) => r.arrayBuffer())
        .then((data) => ctx?.decodeAudioData(data))
        .then((buf) => {
          if (!buf) return
          buffers.set(name, buf)
          if (name === 'music') playMusicFile(buf)
        })
        .catch(() => {})
    }
    return ctx
  }

  /** Música de arquivo em repetição. @param {AudioBuffer} buf */
  function playMusicFile(buf) {
    if (!ctx || !musicGain || musicStarted) return
    musicStarted = true
    const src = ctx.createBufferSource()
    src.buffer = buf
    src.loop = true
    src.connect(musicGain)
    src.start()
  }

  function apply() {
    if (sfxGain) sfxGain.gain.value = volume.sfx
    if (musicGain) musicGain.gain.value = volume.music * 0.35
  }

  /** Música em repetição: um acorde grave que respira devagar (dois osciladores e um LFO). */
  function startMusic() {
    if (!ctx || !musicGain || musicStarted || hasMusicFile) return
    musicStarted = true
    const lfo = ctx.createOscillator()
    const lfoGain = ctx.createGain()
    lfo.frequency.value = 0.12
    lfoGain.gain.value = 0.4
    const pad = ctx.createGain()
    pad.gain.value = 0.6
    lfo.connect(lfoGain)
    lfoGain.connect(pad.gain)
    pad.connect(musicGain)
    for (const f of [55, 82.4, 110]) {
      const o = ctx.createOscillator()
      o.type = 'sine'
      o.frequency.value = f
      o.connect(pad)
      o.start()
    }
    lfo.start()
  }

  return {
    /** Chame em uma tecla do jogador: cria o contexto, liga a música e retoma se estava suspenso. */
    resume() {
      const c = ensure()
      if (!c) return
      if (c.state === 'suspended') void c.resume()
      startMusic()
    },
    play(type) {
      if (!ctx || !sfxGain || volume.sfx <= 0) return
      const file = buffers.get(type)
      if (file) {
        const src = ctx.createBufferSource()
        src.buffer = file
        src.connect(sfxGain)
        src.start()
        return
      }
      const recipe = SOUNDS[type]
      if (!recipe) return
      const t0 = ctx.currentTime
      const out = ctx.createGain()
      out.gain.setValueAtTime(recipe.gain, t0)
      out.gain.exponentialRampToValueAtTime(0.001, t0 + recipe.time)
      out.connect(sfxGain)
      const osc = ctx.createOscillator()
      osc.type = recipe.wave
      osc.frequency.setValueAtTime(recipe.from, t0)
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, recipe.to), t0 + recipe.time)
      osc.connect(out)
      osc.start(t0)
      osc.stop(t0 + recipe.time)
      if (recipe.noise) {
        const len = Math.floor(ctx.sampleRate * recipe.time)
        const buf = ctx.createBuffer(1, len, ctx.sampleRate)
        const data = buf.getChannelData(0)
        for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len)
        const src = ctx.createBufferSource()
        src.buffer = buf
        src.connect(out)
        src.start(t0)
      }
    },
    setVolume(v) {
      volume = v
      apply()
    },
  }
}