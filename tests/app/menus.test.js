import { describe, it, expect } from 'vitest'
import { GameConfig as cfg } from '../../src/script/core/config.js'
import { createRng } from '../../src/script/core/rng.js'
import { createSaveSystem } from '../../src/script/app/save.js'
import { createSession } from '../../src/script/app/session.js'
import { buildMenu } from '../../src/script/app/menus.js'
import { createMemoryStorage } from '../helpers/memoryStorage.js'

const idle = { turn: 0, thrust: false, fire: false }
function make() {
  const save = createSaveSystem(createMemoryStorage(), () => 1, cfg)
  return createSession({ cfg, rng: createRng(5), save, seed: () => 5 })
}
const pick = (s, label) => buildMenu(s, cfg).options.find((o) => o.label.startsWith(label))

describe('menus (modelo de tela)', () => {
  it('percorre o fluxo só pelas opções: menu, modelo, cutscene, arena', () => {
    const s = make()
    expect(buildMenu(s, cfg).title).toBe('ASTEROID')
    pick(s, 'Jogar').run()
    expect(buildMenu(s, cfg).title).toBe('Escolha a nave')
    expect(buildMenu(s, cfg).options.some((o) => o.disabled)).toBe(true) // modelos não liberados
    buildMenu(s, cfg).options.find((o) => !o.disabled && o.label !== 'Voltar').run()
    expect(buildMenu(s, cfg).title).toBe('ALERTA DE INVASÃO')
    pick(s, 'Decolar').run()
    expect(s.machine.screen).toBe('combat')
    expect(buildMenu(s, cfg)).toBeNull()
  })

  it('depois da arena: recompensa, mapa com nós da próxima camada, info e volta', () => {
    const s = make()
    pick(s, 'Jogar').run()
    buildMenu(s, cfg).options[0].run()
    pick(s, 'Decolar').run()
    for (let i = 0; i < 5000 && s.machine.screen === 'combat'; i++) {
      s.run.asteroids.length = 0
      s.run.enemies.length = 0
      s.step(idle, 1 / 120)
    }
    expect(buildMenu(s, cfg).title).toBe('Fase concluída!')
    pick(s, 'Continuar').run()
    const map = buildMenu(s, cfg)
    expect(map.title).toBe('Mapa')
    expect(map.options.length).toBeGreaterThan(2)
    pick(s, 'Info da nave').run()
    expect(buildMenu(s, cfg).title).toBe('Info da nave')
    pick(s, 'Voltar').run()
    expect(s.machine.screen).toBe('map')
  })

  it('pausa: desistir leva ao resumo e depois ao menu', () => {
    const s = make()
    pick(s, 'Jogar').run()
    buildMenu(s, cfg).options[0].run()
    pick(s, 'Decolar').run()
    s.machine.send('pause')
    expect(buildMenu(s, cfg).title).toBe('Pausa')
    pick(s, 'Desistir').run()
    expect(s.machine.screen).toBe('summary')
    pick(s, 'Voltar ao menu').run()
    expect(s.machine.screen).toBe('menu')
  })

  it('loja permanente: sem saldo as opções ficam desabilitadas', () => {
    const s = make()
    pick(s, 'Loja permanente').run()
    const shop = buildMenu(s, cfg)
    expect(shop.title).toBe('Loja permanente')
    expect(shop.options.filter((o) => o.label !== 'Voltar').every((o) => o.disabled)).toBe(true)
  })

  it('conquistas: lista todas, e a loja permanente só vende o que uma conquista liberou', () => {
    const s = make()
    pick(s, 'Conquistas').run()
    const ach = buildMenu(s, cfg)
    expect(ach.title).toBe('Conquistas')
    expect(ach.lines).toHaveLength(cfg.achievements.length)
    pick(s, 'Voltar').run()
    pick(s, 'Loja permanente').run()
    const shop = buildMenu(s, cfg)
    expect(shop.options.map((o) => o.label)).toEqual(['Voltar'])
    expect(shop.lines.join(' ')).toContain('Nada à venda')
  })

  it('a corrida conta destruições e libera conquista no fim (Primeiro voo)', () => {
    const s = make()
    pick(s, 'Jogar').run()
    buildMenu(s, cfg).options[0].run()
    pick(s, 'Decolar').run()
    s.machine.send('pause')
    pick(s, 'Desistir').run()
    expect(s.newAchievements.map((a) => a.id)).toContain('firstFlight')
    expect(buildMenu(s, cfg).lines.join(' ')).toContain('Conquista: Primeiro voo')
    pick(s, 'Voltar ao menu').run()
    pick(s, 'Loja permanente').run()
    expect(buildMenu(s, cfg).options.length).toBeGreaterThan(1)
  })
})