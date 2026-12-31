import { describe, it, expect } from 'vitest'
import {
  makeBoss, stepBoss, bossStage, bossTier, stepEnemyProjectile, defaultBossProfile,
} from '../../src/script/core/enemies.js'
import { detectCollisions, resolveCollisions } from '../../src/script/core/collision.js'
import { stepCombat } from '../../src/script/core/simulation.js'
import { generateMap } from '../../src/script/core/map.js'
import { createRng } from '../../src/script/core/rng.js'
import { GameConfig } from '../../src/script/core/config.js'

const cfg = GameConfig
const DT = 1 / 120
const W = cfg.arena.width
const H = cfg.arena.height
const center = { x: W / 2, y: H / 2 }
const farShip = { pos: { x: 40, y: 40 } }
const idle = { turn: 0, thrust: false, fire: false, dash: false }

/** Chefe do perfil com a vida na fracao dada (da etapa correspondente). */
const mk = (profile, over = {}, frac = 1) => {
  const b = makeBoss(7, profile, { ...center }, cfg)
  return { ...b, hp: b.maxHp * frac, ...over }
}

/** Roda `stepBoss` por `seconds`, juntando tiros e spawns; devolve o chefe final e a lista de passos. */
function run(boss, ship, seconds, ctx = {}) {
  let b = boss
  const steps = []
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    const r = stepBoss(b, ship, cfg, DT, ctx)
    steps.push({ before: b, ...r })
    b = r.boss
  }
  return { boss: b, steps }
}
const volleys = (steps) => steps.filter((s) => s.shots.length > 0)
const angleOf = (p) => Math.atan2(p.vel.y, p.vel.x)

describe('perfis e etapas', () => {
  it('um perfil por id, com tier, e mini chefes mais fracos que todos os chefes', () => {
    const ids = [...cfg.bosses.tiers.boss, ...cfg.bosses.tiers.miniBoss]
    expect(ids.sort()).toEqual(['attacker', 'eliteHunter', 'eliteShooter', 'motherShip', 'scouterMaster'])
    for (const id of cfg.bosses.tiers.boss) expect(cfg.bosses[id].tier).toBe('boss')
    for (const id of cfg.bosses.tiers.miniBoss) expect(cfg.bosses[id].tier).toBe('miniBoss')
    for (const m of cfg.bosses.tiers.miniBoss) for (const c of cfg.bosses.tiers.boss) expect(cfg.bosses[m].hp).toBeLessThan(cfg.bosses[c].hp)
  })

  it('makeBoss usa o perfil e aceita o nivel como atalho', () => {
    const b = makeBoss(1, 'attacker', { x: 0, y: 0 })
    expect(b).toMatchObject({ profile: 'attacker', hp: cfg.bosses.attacker.hp, maxHp: cfg.bosses.attacker.hp, stage: 1, hidden: false })
    expect(makeBoss(1, 'boss', { x: 0, y: 0 }).profile).toBe(defaultBossProfile('boss'))
    expect(makeBoss(1, 'miniBoss', { x: 0, y: 0 }).profile).toBe(defaultBossProfile('miniBoss'))
    expect(bossTier(b)).toBe('boss')
  })

  it('a etapa vem da faixa de vida; mini chefe fica sempre na 1', () => {
    const f = (frac) => bossStage(mk('scouterMaster', {}, frac))
    expect([f(1), f(0.67), f(0.66), f(0.34), f(0.33), f(0.01)]).toEqual([1, 1, 2, 2, 3, 3])
    expect(bossStage(mk('eliteHunter', {}, 0.1))).toBe(1)
  })

  it('stepBoss troca de etapa ao mudar a faixa de vida e reinicia o padrao', () => {
    const b = mk('scouterMaster', { hidden: true, phase: 'hidden' }, 0.5)
    expect(b.stage).toBe(1)
    const r = stepBoss(b, farShip, cfg, DT)
    expect(r.boss.stage).toBe(2)
    expect(r.boss.hidden).toBe(false)
  })
})

describe('Scouter Master', () => {
  const p = cfg.bosses.scouterMaster

  it('etapa 1: atira em padrao giratorio, some (escondido) e reaparece em outro ponto', () => {
    const { boss, steps } = run(mk('scouterMaster'), farShip, p.spiral.visibleTime + 0.1)
    const v = volleys(steps)
    expect(v[0].shots).toHaveLength(p.spiral.arms)
    expect(v[0].shots.every((s) => s.owner === 'enemy')).toBe(true)
    // O giro avanca `turnStep` a cada rajada.
    expect(angleOf(v[1].shots[0]) - angleOf(v[0].shots[0])).toBeCloseTo(p.spiral.turnStep, 5)
    expect(boss.hidden).toBe(true)
    expect(boss.phase).toBe('hidden')
    // Escondido nao atira.
    expect(run(boss, farShip, 0.5).steps.every((s) => s.shots.length === 0)).toBe(true)

    const start = mk('scouterMaster').pos
    const back = run(boss, farShip, p.spiral.hiddenTime + 0.05).boss
    expect(back.hidden).toBe(false)
    expect(back.phase).toBe('visible')
    expect(back.pos).not.toEqual(start)
  })

  it('escondido nao colide nem recebe dano', () => {
    const b = mk('scouterMaster', { hidden: true, phase: 'hidden', timer: 5, pos: { x: 300, y: 300 } })
    const shot = { pos: { x: 300, y: 300 }, vel: { x: 0, y: 0 }, damage: 5, traveled: 0, range: 500, piercingLeft: 0, bouncesLeft: 0, owner: 'ship' }
    const st = { ship: { ...farShipFull(), pos: { x: 300, y: 300 } }, asteroids: [], enemies: [], boss: b, projectiles: [shot], score: 0, phase: 'playing', nextId: 100 }
    expect(detectCollisions(st, cfg)).toEqual([])
    const out = resolveCollisions(st, [], createRng(1), cfg).state
    expect(out.boss.hp).toBe(b.hp)
    // Visivel, o mesmo cenario acerta (tiro e nave).
    const seen = { ...st, boss: { ...b, hidden: false } }
    expect(detectCollisions(seen, cfg).map((h) => h.type).sort()).toEqual(['projectileBoss', 'shipBoss'])
  })

  it('etapa 2: leques saem dos quatro cantos, em sequencia, rumo a nave', () => {
    const ship = { pos: { ...center } }
    const { steps } = run(mk('scouterMaster', {}, 0.5), ship, p.corners.fireInterval * 4 + 0.1)
    const v = volleys(steps)
    expect(v.length).toBeGreaterThanOrEqual(4)
    const i = p.corners.inset
    const corners = [{ x: i, y: i }, { x: W - i, y: i }, { x: W - i, y: H - i }, { x: i, y: H - i }]
    for (let k = 0; k < 4; k++) {
      expect(v[k].shots).toHaveLength(p.corners.fanCount)
      expect(v[k].shots[0].pos).toEqual(corners[k])
      // O tiro do meio aponta do canto para a nave.
      const mid = v[k].shots[(p.corners.fanCount - 1) / 2]
      const want = Math.atan2(center.y - corners[k].y, center.x - corners[k].x)
      expect(angleOf(mid)).toBeCloseTo(want, 5)
    }
  })

  it('etapa 3: para no meio e atira girando no sentido horario e depois no anti-horario', () => {
    const start = mk('scouterMaster', { pos: { x: 300, y: 200 } }, 0.2)
    const settle = run(start, farShip, 6).boss
    expect(Math.hypot(settle.pos.x - center.x, settle.pos.y - center.y)).toBeLessThan(5)
    const { steps } = run(mk('scouterMaster', {}, 0.2), farShip, p.spin.phaseTime * 2)
    const v = volleys(steps)
    const turn = (a, b) => Math.atan2(Math.sin(angleOf(b.shots[0]) - angleOf(a.shots[0])), Math.cos(angleOf(b.shots[0]) - angleOf(a.shots[0])))
    expect(turn(v[0], v[1])).toBeCloseTo(p.spin.turnStep, 5)
    const late = v[v.length - 3]
    expect(turn(late, v[v.length - 2])).toBeCloseTo(-p.spin.turnStep, 5)
    expect(steps.some((s) => s.boss.phase === 'cw')).toBe(true)
    expect(steps.some((s) => s.boss.phase === 'ccw')).toBe(true)
  })
})

describe('Attacker', () => {
  const p = cfg.bosses.attacker

  it('etapa 1: parado, atira pelas quinas (quatro diagonais)', () => {
    const { boss, steps } = run(mk('attacker'), farShip, p.diagonals.fireInterval + 0.1)
    expect(Math.hypot(boss.vel.x, boss.vel.y)).toBe(0)
    const v = volleys(steps)[0]
    expect(v.shots).toHaveLength(4 * p.diagonals.perCorner)
    const mids = [1, 4, 7, 10].map((k) => angleOf(v.shots[k]))
    const want = [1, 3, 5, 7].map((k) => (k * Math.PI) / 4)
    mids.forEach((a, k) => expect(Math.cos(a - want[k])).toBeCloseTo(1, 5))
  })

  it('etapa 2: solta bomba com pavio que explode em destrocos (projeteis inimigos)', () => {
    const ship = { pos: { x: 800, y: 360 } }
    const { steps } = run(mk('attacker', {}, 0.5), ship, p.bombs.fireInterval + 0.1)
    const bomb = volleys(steps)[0].shots[0]
    expect(volleys(steps)[0].shots).toHaveLength(1)
    expect(bomb.fuse).toBe(p.bombs.fuse)
    expect(bomb.debris.count).toBe(p.bombs.debrisCount)
    // Antes do pavio acabar a bomba segue como um unico projetil.
    let cur = [bomb]
    for (let t = 0; t < p.bombs.fuse - 0.05; t += DT) cur = cur.flatMap((b) => stepEnemyProjectile(b, ship, cfg, DT))
    expect(cur).toHaveLength(1)
    // Ao acabar, vira o anel de destrocos.
    for (let t = 0; t < 0.1 && cur.length === 1; t += DT) cur = cur.flatMap((b) => stepEnemyProjectile(b, ship, cfg, DT))
    expect(cur).toHaveLength(p.bombs.debrisCount)
    expect(cur.every((d) => d.owner === 'enemy' && d.fuse === undefined)).toBe(true)
  })

  it('etapa 3: quica nas bordas, fica dentro da tela e atira girando', () => {
    const b0 = mk('attacker', { pos: { x: p.radius + 1, y: 300 }, vel: { x: -p.bounce.speed, y: 0 } }, 0.2)
    const r = stepBoss(b0, farShip, cfg, DT)
    expect(r.boss.vel.x).toBeGreaterThan(0)
    const { steps } = run(mk('attacker', {}, 0.2), farShip, 15)
    for (const s of steps) {
      expect(s.boss.pos.x).toBeGreaterThanOrEqual(p.radius)
      expect(s.boss.pos.x).toBeLessThanOrEqual(W - p.radius)
      expect(s.boss.pos.y).toBeGreaterThanOrEqual(p.radius)
      expect(s.boss.pos.y).toBeLessThanOrEqual(H - p.radius)
    }
    const v = volleys(steps)
    expect(v[0].shots).toHaveLength(p.bounce.arms)
    expect(angleOf(v[1].shots[0]) - angleOf(v[0].shots[0])).toBeCloseTo(p.bounce.turnStep, 5)
    expect(Math.hypot(steps[500].boss.vel.x, steps[500].boss.vel.y)).toBeCloseTo(p.bounce.speed, 5)
  })
})

describe('Nave Mae', () => {
  const p = cfg.bosses.motherShip
  const atEdge = (over = {}, frac = 1) => mk('motherShip', { pos: { x: W - p.edgeMargin, y: 360 }, side: 1, ...over }, frac)

  it('tem corpo grande e fica encostada num lado, acompanhando a altura da nave', () => {
    expect(p.radius).toBeGreaterThan(100)
    const { boss } = run(atEdge(), { pos: { x: 300, y: 560 } }, 6)
    expect(boss.pos.x).toBeCloseTo(W - p.edgeMargin, 0)
    expect(boss.pos.y).toBeGreaterThan(500)
  })

  it('etapa 1: solta leques e nao chama batedores', () => {
    const { steps } = run(atEdge(), { pos: { x: 300, y: 360 } }, p.fans.fireInterval + 0.1)
    const v = volleys(steps)
    expect(v[0].shots).toHaveLength(p.fans.fanCount)
    expect(steps.every((s) => s.spawns.length === 0)).toBe(true)
  })

  it('etapa 2: continua os leques e chama cacadores, com teto de vivos', () => {
    const ship = { pos: { x: 300, y: 360 } }
    const secs = p.summon.interval / 2 + 0.1
    const a = run(atEdge({}, 0.5), ship, secs, { hunters: 0 })
    const spawns = a.steps.flatMap((s) => s.spawns)
    expect(spawns).toHaveLength(p.summon.count)
    expect(spawns.every((s) => s.kind === 'hunter')).toBe(true)
    expect(volleys(a.steps).length).toBeGreaterThan(0)
    // Com o teto quase cheio, so cabe o que falta; cheio, nao chama nenhum.
    const room = run(atEdge({}, 0.5), ship, secs, { hunters: p.summon.maxAlive - 1 }).steps.flatMap((s) => s.spawns)
    expect(room).toHaveLength(1)
    const full = run(atEdge({}, 0.5), ship, secs, { hunters: p.summon.maxAlive }).steps.flatMap((s) => s.spawns)
    expect(full).toHaveLength(0)
  })

  it('etapa 3: some (escondida) e reaparece do outro lado', () => {
    const ship = { pos: { x: 300, y: 360 } }
    const { boss, steps } = run(atEdge({}, 0.2), ship, p.phasing.visibleTime + 0.1)
    expect(boss.hidden).toBe(true)
    expect(steps.some((s) => s.shots.length === p.phasing.fanCount)).toBe(true)
    const back = run(boss, ship, p.phasing.hiddenTime + 0.05).boss
    expect(back.hidden).toBe(false)
    expect(back.side).toBe(-1)
    expect(back.pos.x).toBe(p.edgeMargin)
  })
})

describe('Batedor Elite', () => {
  const p = cfg.bosses.eliteHunter

  it('avisa, investe em direcao a nave com Impulso e solta uma onda ao fim', () => {
    const ship = { pos: { x: 700, y: 300 } }
    const { steps } = run(mk('eliteHunter', { pos: { x: 300, y: 300 } }), ship, 4)
    const tele = steps.find((s) => s.boss.phase === 'telegraph')
    expect(tele).toBeDefined()
    const charge = steps.filter((s) => s.boss.phase === 'charge')
    expect(charge.length).toBeGreaterThan(0)
    // O aviso vem antes da investida e dura telegraphTime.
    expect(steps.indexOf(tele)).toBeLessThan(steps.indexOf(charge[0]))
    expect(steps.filter((s) => s.boss.phase === 'telegraph').length * DT).toBeCloseTo(p.telegraphTime, 1)
    // Na investida a velocidade e chargeSpeed, apontada para a nave (mesma altura: vy ~ 0, vx > 0).
    const c = charge[1].boss
    expect(Math.hypot(c.vel.x, c.vel.y)).toBeCloseTo(p.chargeSpeed, 3)
    expect(c.vel.x).toBeGreaterThan(0)
    // Onda no fim da investida.
    const wave = steps.find((s) => s.shots.length > 0)
    expect(wave.shots).toHaveLength(p.wave.count)
    expect(wave.boss.phase).toBe('recover')
    expect(wave.shots.every((s) => s.owner === 'enemy')).toBe(true)
  })

  it('atracao: puxa a nave para o batedor dentro do raio e nao fora dele', () => {
    const b = mk('eliteHunter', { pos: { x: 400, y: 300 } })
    const near = stepBoss(b, { pos: { x: 400 + p.pull.radius / 2, y: 300 } }, cfg, DT).pull
    expect(near.x).toBeLessThan(0)
    expect(near.y).toBeCloseTo(0, 6)
    expect(Math.hypot(near.x, near.y)).toBeCloseTo(p.pull.accel * 0.5 * DT, 6)
    expect(stepBoss(b, { pos: { x: 400 + p.pull.radius + 10, y: 300 } }, cfg, DT).pull).toBeNull()
  })
})

describe('Atirador Elite', () => {
  const p = cfg.bosses.eliteShooter
  const ship = { pos: { x: 480, y: 360 } }
  const at = () => mk('eliteShooter', { pos: { x: 480 - p.preferredDistance, y: 360 }, fireCooldown: 0 })

  it('atira normal, normal e teleguiado (a cada guidedEvery)', () => {
    const { steps } = run(at(), ship, p.fireInterval * 3 + 0.2)
    const shots = steps.flatMap((s) => s.shots)
    expect(shots.length).toBeGreaterThanOrEqual(3)
    expect(shots[0].turnRate).toBeUndefined()
    expect(shots[1].turnRate).toBeUndefined()
    expect(shots[2].turnRate).toBe(p.turnRate)
    expect(shots[2].vel.x).toBeLessThan(shots[0].vel.x)
  })

  it('os tiros nao somem por alcance curto (alcance bem longo configuravel)', () => {
    const shot = stepBoss(at(), ship, cfg, DT).shots[0]
    expect(shot.range).toBe(p.projectileRange)
    expect(shot.range).toBeGreaterThan(3000)
    let cur = [{ ...shot, traveled: 2500 }]
    cur = cur.flatMap((s) => stepEnemyProjectile(s, { pos: { x: -999, y: -999 } }, cfg, DT))
    expect(cur).toHaveLength(1)
  })

  it('tiro teleguiado corrige o angulo devagar rumo a nave, no maximo turnRate', () => {
    const shot = { pos: { x: 100, y: 100 }, vel: { x: 100, y: 0 }, damage: 1, traveled: 0, range: 6000, piercingLeft: 0, bouncesLeft: 0, owner: 'enemy', turnRate: p.turnRate }
    const target = { pos: { x: 100, y: 400 } } // exatamente "para baixo": 90 graus de erro
    const [n] = stepEnemyProjectile(shot, target, cfg, 0.1)
    const turned = Math.atan2(n.vel.y, n.vel.x)
    expect(turned).toBeCloseTo(p.turnRate * 0.1, 6)
    expect(Math.hypot(n.vel.x, n.vel.y)).toBeCloseTo(100, 6)
    // Depois de muitos passos aponta para a nave sem passar do alvo.
    let cur = shot
    for (let i = 0; i < 400; i++) cur = stepEnemyProjectile({ ...cur, pos: { x: 100, y: 100 }, traveled: 0 }, target, cfg, 0.1)[0]
    expect(Math.atan2(cur.vel.y, cur.vel.x)).toBeCloseTo(Math.PI / 2, 5)
  })

  it('desvia de tiro da nave que vem na direcao dele', () => {
    const b = at()
    const incoming = { pos: { x: b.pos.x - 80, y: b.pos.y + 1 }, vel: { x: 600, y: 0 }, damage: 1, traveled: 0, range: 500, piercingLeft: 0, bouncesLeft: 0, owner: 'ship' }
    const calm = stepBoss(b, ship, cfg, DT).boss
    const dodge = stepBoss(b, ship, cfg, DT, { projectiles: [incoming] }).boss
    expect(calm.vel.y).toBe(0)
    // O tiro passa um pouco abaixo (y + 1): foge para cima, perpendicular a trajetoria.
    expect(dodge.vel.y).toBeLessThan(0)
    // Tiro que se afasta ou que e inimigo nao assusta.
    const away = { ...incoming, vel: { x: -600, y: 0 } }
    expect(stepBoss(b, ship, cfg, DT, { projectiles: [away] }).boss.vel.y).toBe(0)
    expect(stepBoss(b, ship, cfg, DT, { projectiles: [{ ...incoming, owner: 'enemy' }] }).boss.vel.y).toBe(0)
  })
})

/** Nave completa o bastante para as colisoes e o stepCombat. */
function farShipFull() {
  return {
    pos: { x: 40, y: 40 }, vel: { x: 0, y: 0 }, angle: 0, stats: cfg.ship.stats, hp: 3, maxHp: 3,
    invulnerableFor: 0, fireCooldown: 0, dashTimer: 0, dashCooldown: 0, dashDir: { x: 0, y: 0 },
  }
}
const combat = (over = {}) => ({
  ship: farShipFull(), asteroids: [], enemies: [], boss: null, drones: [], projectiles: [], score: 0, phase: 'playing', nextId: 100, ...over,
})

describe('integracao no stepCombat', () => {
  it('a Nave Mae cria cacadores com ids novos e o teto vale pelos vivos', () => {
    const b = mk('motherShip', { pos: { x: W - 70, y: 360 }, side: 1, stage: 2, timer: DT / 2 }, 0.5)
    const { state } = stepCombat(combat({ boss: b }), idle, DT, createRng(1), cfg)
    expect(state.enemies).toHaveLength(cfg.bosses.motherShip.summon.count)
    expect(state.enemies.map((e) => e.id)).toEqual([100, 101])
    expect(state.nextId).toBe(102)
    expect(state.enemies[0]).toMatchObject({ kind: 'hunter', hp: cfg.enemies.hunter.hp })
    const hunters = Array.from({ length: cfg.bosses.motherShip.summon.maxAlive }, (_, i) => ({ id: i + 1, kind: 'hunter', pos: { x: 500 + i * 40, y: 600 }, vel: { x: 0, y: 0 }, hp: 2, fireCooldown: 0 }))
    const full = stepCombat(combat({ boss: b, enemies: hunters }), idle, DT, createRng(1), cfg).state
    expect(full.enemies).toHaveLength(hunters.length)
  })

  it('a atracao do Batedor Elite altera a velocidade da nave', () => {
    const ship = { ...farShipFull(), pos: { x: 500, y: 300 } }
    const b = mk('eliteHunter', { pos: { x: 400, y: 300 } })
    const { state } = stepCombat(combat({ ship, boss: b }), idle, DT, createRng(1), cfg)
    expect(state.ship.vel.x).toBeLessThan(0)
  })

  it('boss escondido ignora o tiro da nave: nada de dano e o tiro segue', () => {
    const b = mk('scouterMaster', { hidden: true, phase: 'hidden', timer: 5, pos: { x: 300, y: 300 } })
    const shot = { pos: { x: 300, y: 300 }, vel: { x: 0, y: 0 }, damage: 5, traveled: 0, range: 500, piercingLeft: 0, bouncesLeft: 0, owner: 'ship' }
    const { state } = stepCombat(combat({ boss: b, projectiles: [shot] }), idle, DT, createRng(1), cfg)
    expect(state.boss.hp).toBe(b.hp)
    expect(state.projectiles).toHaveLength(1)
  })

  it('a bomba do Attacker explode em destrocos dentro do stepCombat', () => {
    const bomb = { pos: { x: 600, y: 500 }, vel: { x: 100, y: 0 }, damage: 1, traveled: 0, range: 5000, piercingLeft: 0, bouncesLeft: 0, owner: 'enemy', fuse: DT / 2, debris: { count: 8, speed: 190, range: 320, damage: 1 } }
    const { state } = stepCombat(combat({ projectiles: [bomb] }), idle, DT, createRng(1), cfg)
    expect(state.projectiles).toHaveLength(8)
    expect(state.projectiles.every((p) => p.owner === 'enemy')).toBe(true)
  })

  it('derrotar o chefe emite bossDefeated com profile e tier', () => {
    const b = mk('motherShip', { pos: { x: 300, y: 300 }, hp: 1 })
    const shot = { pos: { x: 300, y: 300 }, vel: { x: 0, y: 0 }, damage: 5, traveled: 0, range: 500, piercingLeft: 0, bouncesLeft: 0, owner: 'ship' }
    const { state, events } = stepCombat(combat({ boss: b, projectiles: [shot] }), idle, DT, createRng(1), cfg)
    expect(state.boss).toBeNull()
    expect(events).toContainEqual({ type: 'bossDefeated', profile: 'motherShip', tier: 'boss' })
    expect(state.score).toBe(cfg.score.boss)
  })
})

describe('mapa: perfil sorteado por no', () => {
  it('no de chefe sorteia um dos tres chefes e o de mini chefe um dos dois mini perfis', () => {
    const seen = { boss: new Set(), miniBoss: new Set() }
    for (let seed = 1; seed <= 60; seed++) {
      const map = generateMap(cfg, createRng(seed))
      for (const n of map.nodes) {
        if (n.kind !== 'boss' && n.kind !== 'miniBoss') continue
        expect(cfg.bosses.tiers[n.kind]).toContain(n.profile)
        seen[n.kind].add(n.profile)
      }
    }
    expect(seen.boss.size).toBe(3)
    expect(seen.miniBoss.size).toBe(2)
  })

  it('mesma semente, mesmos perfis', () => {
    const profiles = (s) => generateMap(cfg, createRng(s)).nodes.map((n) => n.profile)
    expect(profiles(11)).toEqual(profiles(11))
  })
})
