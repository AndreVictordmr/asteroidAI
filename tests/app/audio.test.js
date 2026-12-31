import { describe, it, expect } from 'vitest'
import { createAudioPlayer, SOUNDS } from '../../src/script/adapters/audio.js'

describe('áudio', () => {
  it('sem Web Audio disponível (ambiente sem navegador) nada lança erro', () => {
    const a = createAudioPlayer({ '../assets/aud/shot.ogg': '/shot.ogg' })
    expect(() => {
      a.resume()
      a.play('shot')
      a.setVolume({ sfx: 0.5, music: 0.5 })
    }).not.toThrow()
  })

  it('tem receita sintetizada para cada evento sonoro do jogo', () => {
    for (const type of ['shot', 'explosion', 'shipDamaged', 'shieldAbsorbed', 'dash', 'waveCleared', 'bossDefeated', 'runEnded']) {
      expect(SOUNDS[type]).toBeDefined()
    }
  })
})