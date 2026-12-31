import { describe, it, expect } from 'vitest'
import { createSaveSystem, PROGRESS_KEY, BACKUP_PREFIX } from '../../src/script/app/save.js'
import { createLocalStorageAdapter } from '../../src/script/adapters/storage.js'
import { initialProgress, printProgress } from '../../src/script/core/progress.js'
import { createMemoryStorage } from '../helpers/memoryStorage.js'

describe('SaveSystem', () => {
  it('chave ausente: devolve o inicial e grava (12.1, 12.2)', () => {
    const st = createMemoryStorage()
    const { data, notice } = createSaveSystem(st).load()
    expect(data).toEqual(initialProgress())
    expect(notice).toBeUndefined()
    expect(st.read(PROGRESS_KEY)).toBe(printProgress(initialProgress()))
  })
  it('carrega o que foi salvo', () => {
    const st = createMemoryStorage()
    const sys = createSaveSystem(st)
    const p = { ...initialProgress(), balance: 77, highScore: 900 }
    sys.save(p)
    expect(sys.load()).toEqual({ data: p })
  })
  it('conteúdo corrompido: guarda cópia idêntica, volta ao inicial e avisa (12.3)', () => {
    const st = createMemoryStorage({ [PROGRESS_KEY]: '{quebrado' })
    const { data, notice } = createSaveSystem(st, () => 42).load()
    expect(data).toEqual(initialProgress())
    expect(notice).toBeTruthy()
    expect(st.read(`${BACKUP_PREFIX}42`)).toBe('{quebrado')
    expect(st.read(PROGRESS_KEY)).toBe(printProgress(initialProgress()))
  })
  it('campo inválido também vai para a cópia de segurança', () => {
    const bad = JSON.stringify({ ...initialProgress(), balance: -3 })
    const st = createMemoryStorage({ [PROGRESS_KEY]: bad })
    const { notice } = createSaveSystem(st, () => 1).load()
    expect(notice).toContain('balance')
    expect(st.read(`${BACKUP_PREFIX}1`)).toBe(bad)
  })
  it('se a cópia falha, não sobrescreve o original', () => {
    const store = { [PROGRESS_KEY]: 'lixo' }
    const st = {
      read: (k) => store[k] ?? null,
      write: () => {
        throw new Error('cota')
      },
    }
    const { data, notice } = createSaveSystem(st).load()
    expect(data).toEqual(initialProgress())
    expect(notice).toBeTruthy()
    expect(store[PROGRESS_KEY]).toBe('lixo')
  })
  it('save propaga o erro de gravação', () => {
    const st = { read: () => null, write: () => { throw new Error('cota') } }
    expect(() => createSaveSystem(st).save(initialProgress())).toThrow('cota')
  })
  it('load com falha ao gravar o inicial: segue em memória com aviso', () => {
    const st = { read: () => null, write: () => { throw new Error('cota') } }
    const { data, notice } = createSaveSystem(st).load()
    expect(data).toEqual(initialProgress())
    expect(notice).toBeTruthy()
  })
})

describe('createLocalStorageAdapter', () => {
  it('usa getItem e setItem do storage injetado', () => {
    const m = new Map()
    const fake = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => void m.set(k, v) }
    const a = createLocalStorageAdapter(fake)
    expect(a.read('x')).toBeNull()
    a.write('x', 'y')
    expect(a.read('x')).toBe('y')
  })
})