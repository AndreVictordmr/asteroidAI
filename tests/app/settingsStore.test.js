import { describe, it, expect } from 'vitest'
import { createSettingsStore, SETTINGS_KEY } from '../../src/script/app/settingsStore.js'
import { createMemoryStorage } from '../helpers/memoryStorage.js'

const defaults = { version: 1, volume: { sfx: 0.8, music: 0.5 }, screen: { minScale: 0.5, maxScale: 2 }, input: 'auto' }

describe('createSettingsStore', () => {
  it('sem nada gravado devolve os padrões', () => {
    expect(createSettingsStore(createMemoryStorage(), defaults).load()).toEqual(defaults)
  })

  it('grava e lê de volta', () => {
    const storage = createMemoryStorage()
    const store = createSettingsStore(storage, defaults)
    store.save({ ...defaults, volume: { sfx: 0.2, music: 0 } })
    expect(store.load().volume).toEqual({ sfx: 0.2, music: 0 })
  })

  it('texto corrompido volta aos padrões sem lançar erro', () => {
    const storage = createMemoryStorage({ [SETTINGS_KEY]: '{nao e json' })
    expect(createSettingsStore(storage, defaults).load()).toEqual(defaults)
  })

  it('falha ao gravar não lança erro', () => {
    const store = createSettingsStore({ read: () => null, write: () => { throw new Error('cheio') } }, defaults)
    expect(() => store.save(defaults)).not.toThrow()
  })
})