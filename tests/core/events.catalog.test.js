import { describe, it, expect } from 'vitest'
import { GameConfig as cfg } from '../../src/script/core/config.js'
import { createRng } from '../../src/script/core/rng.js'
import { generateMap } from '../../src/script/core/map.js'
import { startRun } from '../../src/script/core/run.js'
import { getModel } from '../../src/script/core/models.js'
import { rollEvent, applyEventOption, rollTreasure } from '../../src/script/core/events.js'

const catalog = cfg.upgrades.catalog
const unlocked = cfg.progress.defaultUnlockedUpgrades
const fresh = () => startRun(getModel('standard', cfg), 1, cfg)
const byId = (id) => cfg.events.find((e) => e.id === id)

describe('mapa: evento não leva a evento', () => {
  it('em 300 mapas, nenhuma ligação vai de evento para evento', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const map = generateMap(cfg, createRng(seed))
      for (const n of map.nodes) {
        if (n.kind === 'event') for (const id of n.next) expect(map.nodes[id].kind).not.toBe('event')
      }
    }
  })
})

describe('eventos do catálogo', () => {
  it('conserto cobra o preço e cura; sem moeda não faz nada', () => {
    const run = { ...fresh(), coins: 100, ship: { ...fresh().ship, hp: 1, maxHp: 4 } }
    const opt = byId('repair').options[0]
    const out = applyEventOption(run, opt, {}, unlocked, catalog, createRng(1))
    expect(out.ship.hp).toBe(3)
    expect(out.coins).toBe(100 - opt.cost)
    const poor = applyEventOption({ ...run, coins: 5 }, opt, {}, unlocked, catalog, createRng(1))
    expect(poor).toEqual({ ...run, coins: 5 })
  })

  it('troca de modificação cobra o preço só se trocar de fato', () => {
    const build = [{ id: 'machineGun', level: 1 }]
    const run = { ...fresh(), coins: 100, build }
    const opt = byId('modSwap').options[0]
    const unlockedAll = catalog.map((u) => u.id)
    const out = applyEventOption(run, opt, { removeId: 'machineGun' }, unlockedAll, catalog, createRng(2))
    expect(out.build.some((e) => e.id === 'machineGun')).toBe(false)
    expect(out.coins).toBe(100 - opt.cost)
    // Sem Modificação indicada nada muda e nada é cobrado.
    expect(applyEventOption(run, opt, {}, unlockedAll, catalog, createRng(2))).toBe(run)
  })

  it('o sorteio nunca devolve evento sem utilidade: com vida cheia e sem modificação sobra o tesouro', () => {
    const run = fresh()
    for (let s = 1; s <= 30; s++) expect(rollEvent(cfg.events, createRng(s), run, catalog).id).toBe('treasure')
  })

  it('o baú oferece 3 melhorias diferentes, liberadas e aceitas pela build', () => {
    const picks = rollTreasure(fresh(), unlocked, catalog, createRng(4), 3)
    expect(picks).toHaveLength(3)
    expect(new Set(picks.map((p) => p.id)).size).toBe(3)
    expect(picks.every((p) => unlocked.includes(p.id))).toBe(true)
  })
})