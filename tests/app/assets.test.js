import { describe, it, expect } from 'vitest'
import { createAssets } from '../../src/script/adapters/assets.js'

const manifest = { version: 1, images: { ship: 'ship.png', boss: 'boss.png' } }
/** Imagem falsa: `complete` e `naturalWidth` controlados pelo teste. */
function fake(loaded) {
  return () => ({ src: '', complete: loaded, naturalWidth: loaded ? 64 : 0, naturalHeight: loaded ? 64 : 0, onload: null, onerror: null })
}

describe('createAssets', () => {
  it('sem arquivo na pasta, get devolve null (o renderer usa o vetor)', () => {
    const a = createAssets(manifest, {}, fake(true))
    expect(a.get('ship')).toBeNull()
    expect(a.has('ship')).toBe(false)
  })

  it('com o arquivo carregado, get devolve a imagem e size o tamanho', () => {
    const a = createAssets(manifest, { '../assets/img/ship.png': '/ship-abc.png' }, fake(true))
    expect(a.get('ship')).not.toBeNull()
    expect(a.get('ship').src).toBe('/ship-abc.png')
    expect(a.size('ship')).toEqual({ w: 64, h: 64 })
    expect(a.get('boss')).toBeNull()
  })

  it('imagem que ainda não terminou de carregar conta como ausente', () => {
    const a = createAssets(manifest, { './assets/img/ship.png': '/s.png' }, fake(false))
    expect(a.has('ship')).toBe(false)
  })

  it('erro de carregamento remove a imagem', () => {
    const made = []
    const a = createAssets(manifest, { 'x/ship.png': '/s.png' }, () => {
      const img = { src: '', complete: true, naturalWidth: 10, naturalHeight: 10, onload: null, onerror: null }
      made.push(img)
      return img
    })
    expect(a.has('ship')).toBe(true)
    made[0].onerror()
    expect(a.has('ship')).toBe(false)
  })

  it('ícones por convenção de nome viram a chave icon:<id>, sem constar no manifesto', () => {
    const a = createAssets(manifest, { '../assets/img/icon_sphere.png': '/i.png', '../assets/img/icon_model_bulwark.webp': '/m.webp' }, fake(true))
    expect(a.has('icon:sphere')).toBe(true)
    expect(a.has('icon:model_bulwark')).toBe(true)
    expect(a.has('icon:pierce')).toBe(false)
  })

  it('folhas de animação: sheet devolve imagem, quadros e fps do manifesto', () => {
    const m = { version: 1, images: {}, sheets: { explosion: { file: 'explosion_sheet.png', frames: 8, fps: 16 } } }
    const a = createAssets(m, { 'x/explosion_sheet.png': '/e.png' }, fake(true))
    expect(a.sheet('explosion')).toMatchObject({ frames: 8, fps: 16 })
    expect(createAssets(m, {}, fake(true)).sheet('explosion')).toBeNull()
  })
})