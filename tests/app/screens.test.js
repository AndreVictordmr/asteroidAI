import { describe, it, expect } from 'vitest'
import { createScreenMachine, TRANSITIONS } from '../../src/script/app/screens.js'

/** @param {import('../../src/script/app/screens.js').Action[]} actions */
function run(actions, start = 'menu') {
  const m = createScreenMachine(start)
  const trail = [m.screen]
  for (const a of actions) {
    m.send(a)
    trail.push(m.screen)
  }
  return trail
}

describe('máquina de telas (telas.png)', () => {
  it('caminho principal: menu, modelo, cutscene, arena, recompensa, mapa', () => {
    expect(run(['play', 'choose', 'done', 'nodeCleared', 'done'])).toEqual(['menu', 'modelSelect', 'cutscene', 'combat', 'reward', 'map'])
  })

  it('do mapa vai à arena (combate, mini chefe e chefe), loja e evento, e volta ao mapa', () => {
    expect(run(['enterCombat', 'nodeCleared', 'done'], 'map')).toEqual(['map', 'combat', 'reward', 'map'])
    expect(run(['enterShop', 'leave'], 'map')).toEqual(['map', 'shop', 'map'])
    expect(run(['enterEvent', 'done'], 'map')).toEqual(['map', 'event', 'map'])
  })

  it('info da nave e configuração voltam ao mapa; a configuração também volta ao menu', () => {
    expect(run(['openInfo', 'back', 'openConfig', 'back'], 'map')).toEqual(['map', 'info', 'map', 'config', 'map'])
    expect(run(['openConfig', 'back'], 'menu')).toEqual(['menu', 'config', 'menu'])
  })

  it('game over vai ao resumo e o resumo ao menu', () => {
    expect(run(['runEnded', 'done'], 'combat')).toEqual(['combat', 'summary', 'menu'])
  })

  it('pausa volta ao combate, mesmo depois de abrir a configuração', () => {
    expect(run(['pause', 'resume'], 'combat')).toEqual(['combat', 'pause', 'combat'])
    expect(run(['pause', 'openConfig', 'back', 'resume'], 'combat')).toEqual(['combat', 'pause', 'config', 'pause', 'combat'])
  })

  it('ação inválida não muda a tela e devolve false', () => {
    const m = createScreenMachine('menu')
    expect(m.send('enterCombat')).toBe(false)
    expect(m.screen).toBe('menu')
    expect(m.can('play')).toBe(true)
    expect(m.can('leave')).toBe(false)
  })

  it('não existe tela de tutorial da arena (riscado pelo autor)', () => {
    expect(Object.keys(TRANSITIONS)).not.toContain('tutorial')
  })

  it('toda tela de destino existe na tabela', () => {
    for (const row of Object.values(TRANSITIONS)) {
      for (const to of Object.values(row)) if (to !== '$return') expect(TRANSITIONS).toHaveProperty(to)
    }
  })
})