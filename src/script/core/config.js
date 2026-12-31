/**
 * Estatísticas da nave. Os campos seguem `ShipStats` do design.
 * @typedef {Object} ShipStats
 * @property {number} maxSpeed Velocidade máxima (px/s).
 * @property {number} accel Aceleração da propulsão (px/s²).
 * @property {number} angularSpeed Velocidade de giro (rad/s).
 * @property {number} friction Atrito sem propulsão (1/s).
 * @property {number} projectileDamage Dano de cada projétil.
 * @property {number} fireInterval Intervalo de recarga entre disparos (s).
 * @property {number} projectileCount Projéteis por disparo.
 * @property {number} piercing Quantos alvos cada projétil atravessa.
 * @property {number} projectileSpeed Velocidade do projétil (px/s).
 * @property {number} projectileRange Alcance máximo do projétil (px).
 * @property {number} dashDistance Distância total do surto do Impulso (px).
 * @property {number} dashDuration Duração do surto (s).
 * @property {number} dashCooldownTime Recarga do Impulso (s).
 * @property {number} [dashEndDamage] Dano ao fim do Impulso (0 sem a modificação). Ausente vale 0.
 * @property {number} [dashEndRadius] Raio do dano ao fim do Impulso. Ausente vale 0.
 * @property {number} [projectileBounces] Rebatidas de cada projétil (0 sem o adjetivo). Ausente vale 0.
 * @property {number} [droneCount] Quantidade de drones de tiro (0 sem a modificação). Ausente vale 0.
 * @property {number} [guardDroneCount] Quantidade de drones de proteção (gira e dá dano por contato). Ausente vale 0.
 * @property {number} [bonusHp] Pontos de vida somados a `baseHp` do modelo (modificação de sustentação). Ausente vale 0.
 * @property {number} [shieldRechargeTime] Recarga do escudo de impacto (s); 0 = sem escudo. Ausente vale 0.
 * @property {number} [shieldReflect] 0 ou 1: adjetivo refletor do escudo. Ausente vale 0.
 * @property {number} [shieldBlastDamage] Dano em área no impacto do escudo (0 sem o adjetivo). Ausente vale 0.
 * @property {number} [heatPerShot] Calor somado por disparo (2.6, 2.8). Ausente vale 0.
 * @property {number} [heatCapacity] Limite de calor; ao atingi-lo a arma superaquece. 0 ou ausente = sem superaquecimento.
 * @property {number} [heatDecay] Calor perdido por segundo sem disparar. Ausente vale 0.
 * @property {number} [overheatTime] Tempo (s) de bloqueio do disparo ao superaquecer. Ausente vale 0.
 * @property {number} [projectileBlastDamage] Dano em area da esfera (0 sem o tiro de esfera). Ausente vale 0.
 * @property {number} [projectileBlastRadius] Raio da explosao da esfera (px). Ausente vale 0.
 * @property {number} [dashContactDamage] Dano do Impulso a cada alvo tocado durante o surto (0 sem a modificação). Ausente vale 0.
 * @property {number} [dashGhost] 0 ou 1: Impulso que desaparece (nave invulnerável durante o surto, recarga maior). Ausente vale 0.
 * @property {number} [shieldPhaseTime] Escudo de dimensão: segundos sem dano ao absorver um impacto (0 sem a modificação). Ausente vale 0.
 * @property {number} [shieldBlastRadius] Raio do dano em área do escudo (px). Ausente vale 0.
 */

/**
 * Melhoria de partida (design: Build). Uma Modificação (`group: 'modification'`) tem
 * `maxLevel` 1 e, ao ser instalada, soma `step` à estatística `trait` (valor inicial do
 * comportamento). Uma Melhoria_de_Atributo soma `step` por nível à estatística `stat`.
 * @typedef {Object} BuildUpgrade
 * @property {string} id
 * @property {string} name
 * @property {string} description
 * @property {'shot' | 'acceleration' | 'dash' | 'help'} category
 * @property {'drones' | 'sustain' | 'shield'} [sub] Subcategoria de Ajuda (toda Ajuda tem uma).
 * @property {'attribute' | 'adjective' | 'cooldown'} type
 * @property {'common' | 'uncommon' | 'rare' | 'epic' | 'legendary'} rarity Cinco raridades (6.9).
 * @property {'attribute' | 'modification'} group
 * @property {number} maxLevel
 * @property {keyof ShipStats} [stat] Atributo ou recarga afetado (Melhorias_de_Atributo).
 * @property {number} [step] Variação por nível (negativa para tempos).
 * @property {keyof ShipStats} [trait] Modificação: estatística de comportamento que sobe de 0 para `step`.
 * @property {Partial<ShipStats>} [set] Modificacao: valores que DEFINEM (nao somam) estatisticas, aplicados antes dos `step`.
 * @property {Partial<Record<keyof ShipStats, number>>} [limitDelta] Modificacao: soma o delta ao `max` e ao `min` do modelo para a estatistica (negativo baixa o teto, ou o piso).
 * @property {string} [exclusive] Grupo de exclusao (ex.: `shotMode`): so uma Modificacao do grupo pode estar instalada (22.13).
 * @property {string} [requires] Id da Modificação exigida.
 */

/**
 * Modelo de nave (design: ShipModels). `limits` são os Tetos_de_Atributo (e pisos).
 * @typedef {Object} ShipModel
 * @property {string} id
 * @property {string} name
 * @property {string} description
 * @property {ShipStats} baseStats
 * @property {number} baseHp
 * @property {Partial<Record<keyof ShipStats, { min?: number, max?: number }>>} limits
 * @property {number} price 0 para o modelo padrão.
 */

/**
 * Drones (22.5): seguem a nave em órbita e atiram no alvo mais próximo dentro do alcance.
 * @typedef {Object} DronesConfig
 * @property {number} orbitRadius Distância do drone à nave (px).
 * @property {number} followRate Quanto o drone se aproxima do ponto de órbita por segundo (fração, 1/s).
 * @property {number} range Alcance para escolher o alvo (px).
 * @property {number} fireInterval Recarga de cada drone (s).
 * @property {number} damage Dano do projétil do drone.
 * @property {number} projectileSpeed
 * @property {number} projectileRange
 */

/**
 * Cacador: persegue a nave e nao atira (7.1). `minWave` e a onda minima (1 = primeira) em que o tipo aparece (7.4).
 * @typedef {Object} HunterConfig
 * @property {number} radius
 * @property {number} hp
 * @property {number} speed Velocidade maxima de perseguicao (px/s).
 * @property {number} accel Quanto a velocidade pode mudar por segundo (px/s^2).
 * @property {number} minWave
 */

/**
 * Atirador: mantem distancia e atira na nave dentro do alcance (7.2).
 * @typedef {HunterConfig & { preferredDistance: number, distanceTolerance: number, range: number, fireInterval: number, projectileSpeed: number, projectileRange: number }} ShooterConfig
 */

/**
 * Perfil de chefe ou mini chefe (8.1, 8.2). Campos comuns abaixo; cada perfil traz, alem deles,
 * os parametros dos seus padroes (`spiral`, `corners`, `spin`, `diagonals`, `bombs`, `bounce`,
 * `fans`, `summon`, `phasing`, `wave`, `pull`...), todos em `GameConfig.bosses.<id>`.
 * @typedef {Object} BossProfileConfig
 * @property {'boss' | 'miniBoss'} tier
 * @property {string} name Nome exibido.
 * @property {number} radius
 * @property {number} hp
 * @property {number} speed
 * @property {number} accel
 * @property {number} contactDamage
 * @property {number} projectileDamage
 * @property {number} projectileSpeed
 * @property {number} projectileRange
 */

/**
 * Chefes: um perfil por id (`scouterMaster`, `attacker`, `motherShip`, `eliteHunter`, `eliteShooter`),
 * mais `tiers` (ids sorteaveis por nivel) e `stageThresholds` (fracoes de vida que separam as tres
 * etapas dos chefes). Indexar por id devolve `BossProfileConfig`.
 * @typedef {Record<string, any>} BossesConfig
 */

/**
 * @typedef {Object} DifficultySpec
 * @property {Array<'hunter' | 'shooter'>} enemyKinds
 * @property {number} asteroidCount Asteroides grandes na primeira onda.
 * @property {number} enemyCount Inimigos na primeira onda.
 * @property {number} speedFactor Multiplica a velocidade de asteroides e inimigos.
 * @property {number} minWaves
 * @property {number} maxWaves No maximo 5 (5.4).
 */

/**
 * @typedef {Object} WavesConfig
 * @property {number} clearDelay Segundos entre o fim de uma onda e o nascimento da proxima.
 * @property {number} minSpawnDistance Distancia minima entre a nave e qualquer entidade gerada (5.5).
 * @property {number} spawnAttempts Tentativas de sorteio da posicao antes do ponto de reserva.
 * @property {number} asteroidsPerWave Asteroides a mais por onda seguinte (fracao acumula).
 * @property {number} enemiesPerWave Inimigos a mais por onda seguinte (fracao acumula).
 * @property {DifficultySpec[]} difficulties Indice 0 = nivel 1.
 */

/**
 * Estatísticas iniciais do modelo padrão (neutro). Os campos de modificações
 * (rebatida, drones, escudo, vida extra, fim do Impulso) começam em 0.
 * @type {ShipStats}
 */
const STANDARD_STATS = {
  maxSpeed: 320,
  accel: 280,
  angularSpeed: 4.2,
  friction: 0.8,
  projectileDamage: 1,
  fireInterval: 0.25,
  projectileCount: 1,
  piercing: 0,
  projectileSpeed: 520,
  projectileRange: 650,
  // Requisito 17: surto de 160 px em 0,15 s (~1067 px/s), recarga de 2 s.
  dashDistance: 160,
  dashDuration: 0.15,
  dashCooldownTime: 2,
  dashEndDamage: 0,
  dashEndRadius: 0,
  // Impulso com dano (contato durante o surto) e Impulso que desaparece: 0 sem a modificação.
  dashContactDamage: 0,
  dashGhost: 0,
  // Requisito 2.6 a 2.8: calor. 12 tiros seguidos (0,25 s cada) enchem a arma; ela esfria 6/s e trava 1 s.
  heatPerShot: 1,
  heatCapacity: 12,
  heatDecay: 6,
  overheatTime: 1,
  // Tiro de esfera: 0 sem a modificacao.
  projectileBlastDamage: 0,
  projectileBlastRadius: 0,
  projectileBounces: 0,
  droneCount: 0,
  guardDroneCount: 0,
  bonusHp: 0,
  shieldRechargeTime: 0,
  shieldReflect: 0,
  shieldBlastDamage: 0,
  // Escudo de dimensão: segundos sem dano após absorver o impacto (0 sem a modificação).
  shieldPhaseTime: 0,
  // Raio usado só quando `shieldBlastDamage` > 0.
  shieldBlastRadius: 120,
}

/** Pontos de vida iniciais do modelo padrão (4.1). */
const STANDARD_HP = 3

/**
 * Tetos (max) e pisos (min) do modelo padrão (6.11, 24.2). Atributos que só existem
 * com uma modificação (drones, escudo) não têm piso, para o 0 de "sem modificação" valer.
 * @type {Partial<Record<keyof ShipStats, { min?: number, max?: number }>>}
 */
const STANDARD_LIMITS = {
  maxSpeed: { max: 480 },
  accel: { max: 420 },
  angularSpeed: { max: 6 },
  friction: { min: 0.2 },
  projectileDamage: { max: 6 },
  fireInterval: { min: 0.1 },
  projectileCount: { max: 5 },
  piercing: { max: 3 },
  projectileSpeed: { max: 800 },
  projectileRange: { max: 1000 },
  dashDistance: { max: 280 },
  dashCooldownTime: { min: 0.8 },
  projectileBounces: { max: 4 },
  droneCount: { max: 3 },
  guardDroneCount: { max: 2 },
  bonusHp: { max: 4 },
  shieldReflect: { max: 1 },
  shieldBlastDamage: { max: 4 },
  shieldPhaseTime: { max: 3 },
  dashContactDamage: { max: 4 },
}

/**
 * Mapa em camadas (18). `layerWidths` = nos por camada; primeira e ultima tem 1 no (inicio e chefe).
 * `shopLayer` so tem lojas e `miniBossLayer` so tem mini chefes, para toda rota passar por eles (18.3).
 * @typedef {Object} MapConfig
 * @property {number[]} layerWidths
 * @property {number} shopLayer
 * @property {number} miniBossLayer
 * @property {number} eventChance Chance (0 a 1) de um no comum ser evento em vez de combate.
 * @property {number} extraLinkChance Chance de um no com uma so saida ganhar uma segunda.
 * @property {Array<1 | 2 | 3>} difficultyByLayer Dificuldade dos nos de combate por camada.
 */

/**
 * Recompensa de combate (23).
 * @typedef {Object} RewardConfig
 * @property {number} attributeWeight Chance (0 a 1) do grupo Melhoria_de_Atributo; o resto e Modificacao.
 * @property {Array<Record<'common' | 'uncommon' | 'rare' | 'epic' | 'legendary', number>>} rarityWeights Peso por raridade; indice 0 = dificuldade 1 (23.6).
 * @property {number[]} fallbackCoins Moeda quando nao ha melhoria a conceder; indice 0 = dificuldade 1.
 * @property {1 | 2 | 3} miniBossDifficulty Dificuldade usada no sorteio da recompensa do mini chefe.
 */

/**
 * Loja da partida (21).
 * @typedef {Object} ShopConfig
 * @property {number} size Itens do estoque (maximo 6, 21.5).
 * @property {Record<'common' | 'uncommon' | 'rare' | 'epic' | 'legendary', number>} priceByRarity
 * @property {number} rerollBase Custo da primeira renovacao.
 * @property {number} rerollStep Acrescimo por renovacao anterior (pode ser 0).
 */

/**
 * Efeito de opcao de evento (20).
 * @typedef {{ kind: 'grant', category: string } | { kind: 'grantId', id: string } | { kind: 'remove' } | { kind: 'swapMod' } | { kind: 'coins', amount: number } | { kind: 'heal', amount: number } | { kind: 'none' } | { kind: 'treasure', count: number }} EventEffect
 * @typedef {{ label: string, effect: EventEffect, cost?: number }} EventOption
 * @typedef {{ id: string, title: string, description: string, options: EventOption[] }} EventDef
 */
/**
 * Estatisticas acumuladas entre partidas (salvas em ProgressData.stats).
 * @typedef {{ runsPlayed: number, runsWon: number, asteroids: number, enemies: number, miniBosses: number, bosses: number, nodesCompleted: number, bestScore: number }} ProgressStats
 * @typedef {{ id: string, name: string, description: string, stat: keyof ProgressStats, atLeast: number, unlocks: string[] }} Achievement
 */

/**
 * @typedef {Object} SurvivalConfig
 * @property {number} chance Chance de um nó de combate (camada 2 em diante) ser de sobrevivência.
 * @property {number[]} durationByDifficulty Duração (s) por dificuldade; índice 0 = nível 1.
 * @property {number} baseInterval Intervalo (s) entre nascimentos no início.
 * @property {number} minInterval Menor intervalo possível (s).
 * @property {number} ramp Quanto o intervalo encolhe com o tempo decorrido (fração da duração).
 * @property {number} maxEntities Teto de asteroides + inimigos vivos.
 * @property {number} asteroidChance Chance de o nascimento ser um asteroide (senão, inimigo).
 * @property {number} initialAsteroids Asteroides grandes ao entrar no nó.
 */
/**
 * @typedef {Object} GameConfig
 * @property {{ fixedStep: number, maxFrameTime: number }} time
 * @property {{ width: number, height: number }} arena
 * @property {{ startHp: number, radius: number, multiShotSpread: number, rapidFireInterval: number, invulnerableDuration: number, stats: ShipStats }} ship
 * @property {Record<'large' | 'medium' | 'small', { radius: number, hp: number, speedMin: number, speedMax: number, splitCount: number }> & { splitAngle: { min: number, max: number }, splitImpulse: number }} asteroids
 * @property {Record<string, number>} score Pontos por tamanho de asteroide ou tipo de inimigo.
 * @property {{ projectileRadius: number, asteroidDamage: number, enemyProjectileDamage: number, enemyContactDamage: number }} collision
 * @property {{ hunter: HunterConfig, shooter: ShooterConfig }} enemies
 * @property {BossesConfig} bosses
 * @property {WavesConfig} waves
 * @property {{ optionCount: number, catalog: BuildUpgrade[] }} upgrades
 * @property {ShipModel[]} models O primeiro (`standard`) é o padrão.
 * @property {DronesConfig} drones
 * @property {MapConfig} map
 * @property {SurvivalConfig} survival Arena de sobrevivência (nascimento contínuo, fase por tempo).
 * @property {RewardConfig} rewards
 * @property {ShopConfig} shop
 * @property {{ nodeCoins: Record<string, number>, drops: Record<string, { chance: number, amount: number }> }} currency Moeda por no concluido (10.2), por dificuldade (1 a 3), 'miniBoss' e 'boss'; `drops` e a moeda solta ao destruir (10.1).
 * @property {{ priceByRarity: Record<'common' | 'uncommon' | 'rare' | 'epic' | 'legendary', number> }} permanentShop Preco das melhorias na loja permanente.
 * @property {{ defaultUnlockedUpgrades: string[], defaultUnlockedModels: string[] }} progress Liberado por padrao (11.6, 12.2).
 * @property {{ phaseRechargeBonus: number }} shield Escudo de dimensão: segundos somados à recarga do escudo (22.16).
 * @property {{ ghostCooldownBonus: number }} dash Impulso que desaparece: segundos somados à recarga do Impulso (22.17).
 * @property {Achievement[]} achievements Conquistas que colocam itens a venda na loja permanente.
 * @property {EventDef[]} events Catalogo de eventos (20.3). Vazio e valido.
 */

/**
 * Todos os valores numéricos do jogo ficam aqui. Os valores de balanceamento são
 * iniciais e podem ser ajustados. Cada tarefa seguinte acrescenta suas seções.
 * @type {GameConfig}
 */
export const GameConfig = deepFreeze({
  time: {
    // Passo fixo da simulação: 1/120 s, independente da taxa de quadros.
    fixedStep: 1 / 120,
    // Tempo máximo somado ao acumulador por quadro, para evitar a espiral de atraso.
    maxFrameTime: 0.25,
  },
  arena: { width: 960, height: 720 },
  ship: {
    startHp: STANDARD_HP,
    radius: 12,
    // Ângulo total (rad) em que se abrem os projéteis de um disparo múltiplo.
    multiShotSpread: 0.3,
    rapidFireInterval: 0.12,
    // Requisito 4.3: invulnerabilidade de 1,5 s após sofrer dano.
    invulnerableDuration: 1.5,
    stats: STANDARD_STATS,
  },
  // Requisito 3.1: tres tamanhos. Velocidade sorteada em [speedMin, speedMax] px/s.
  // `splitCount`: quantos fragmentos o tamanho gera ao ser destruido (3.2).
  asteroids: {
    large: { radius: 48, hp: 3, speedMin: 30, speedMax: 60, splitCount: 2 },
    medium: { radius: 28, hp: 2, speedMin: 50, speedMax: 90, splitCount: 3 },
    small: { radius: 14, hp: 1, speedMin: 70, speedMax: 130, splitCount: 0 },
    // Requisito 3.2: os fragmentos saem em leque em torno do rumo do pai; o passo
    // entre direcoes vizinhas e delta, sorteado em [min, max] rad. Como min > 0, as
    // direcoes sao sempre distintas.
    splitAngle: { min: 0.3, max: 0.8 },
    // Requisito 3.6: velocidade extra (px/s) que a quebra da aos fragmentos.
    splitImpulse: 40,
  },
  // Requisitos 3.4 e 7.3: pontos por alvo destruido (chave = tamanho ou tipo).
  score: { large: 20, medium: 50, small: 100, hunter: 150, shooter: 200, miniBoss: 1000, boss: 3000 },
  // Colisoes: raio do projetil e dano que a nave sofre (requisito 4.2).
  collision: {
    projectileRadius: 3,
    asteroidDamage: 1,
    enemyProjectileDamage: 1,
    // Dano que a nave sofre ao encostar em um inimigo (o chefe usa `contactDamage` do perfil).
    enemyContactDamage: 1,
  },
  // Requisitos 7.1, 7.4: dois tipos de inimigo; o atirador so aparece a partir da onda 2.
  enemies: {
    hunter: { radius: 14, hp: 2, speed: 110, accel: 220, minWave: 1 },
    shooter: {
      radius: 14,
      hp: 2,
      speed: 70,
      accel: 160,
      minWave: 2,
      preferredDistance: 260,
      distanceTolerance: 40,
      range: 420,
      fireInterval: 1.8,
      projectileSpeed: 260,
      projectileRange: 600,
    },
  },
  // Requisitos 8.1, 8.2: tres chefes (tres etapas por faixa de vida) e dois mini chefes
  // (variacoes dos inimigos comuns). O mini chefe e mais fraco que qualquer chefe.
  bosses: {
    stageThresholds: [2 / 3, 1 / 3],
    tiers: { boss: ['scouterMaster', 'attacker', 'motherShip'], miniBoss: ['eliteHunter', 'eliteShooter'] },
    // Chefe 1 (hexagono): etapa 1 aparece e some em espiral; 2 leques dos quatro cantos; 3 parado no meio girando.
    scouterMaster: {
      tier: 'boss', name: 'Scouter Master', radius: 44, hp: 60, speed: 60, accel: 120, contactDamage: 2,
      projectileDamage: 1, projectileSpeed: 240, projectileRange: 700,
      appearPoints: [{ x: 0.2, y: 0.25 }, { x: 0.8, y: 0.25 }, { x: 0.2, y: 0.75 }, { x: 0.8, y: 0.75 }, { x: 0.5, y: 0.5 }],
      spiral: { visibleTime: 3, hiddenTime: 1.2, fireInterval: 0.22, arms: 3, turnStep: 0.35 },
      corners: { fireInterval: 0.8, fanCount: 5, spread: 0.8, inset: 24 },
      spin: { fireInterval: 0.12, arms: 2, turnStep: 0.28, phaseTime: 4 },
    },
    // Chefe 2: etapa 1 parado atirando pelas quinas; 2 bombas que viram destrocos; 3 quica pela tela atirando girando.
    attacker: {
      tier: 'boss', name: 'Attacker', radius: 40, hp: 70, speed: 45, accel: 90, contactDamage: 2,
      projectileDamage: 1, projectileSpeed: 230, projectileRange: 700,
      diagonals: { fireInterval: 0.7, perCorner: 3, spread: 0.25 },
      bombs: { fireInterval: 1.8, bombSpeed: 170, fuse: 1.5, debrisCount: 8, debrisSpeed: 190, debrisRange: 320 },
      bounce: { speed: 200, fireInterval: 0.2, arms: 2, turnStep: 0.3 },
    },
    // Chefe 3: corpo grande num lado da tela; etapa 1 leques; 2 leques e chama batedores; 3 some e reaparece nos lados.
    motherShip: {
      tier: 'boss', name: 'Nave M\u00e3e', radius: 110, hp: 120, speed: 70, accel: 120, contactDamage: 2,
      projectileDamage: 1, projectileSpeed: 230, projectileRange: 700, edgeMargin: 70,
      fans: { fireInterval: 1.4, fanCount: 5, spread: 1.2 },
      summon: { interval: 6, count: 2, maxAlive: 4, fanInterval: 1.8 },
      phasing: { visibleTime: 4, hiddenTime: 1.5, fireInterval: 1, fanCount: 3, spread: 0.8 },
    },
    // Mini chefe: batedor com Impulso (investida avisada), onda ao fim da investida e atracao.
    eliteHunter: {
      tier: 'miniBoss', name: 'Batedor Elite', radius: 28, hp: 25, speed: 90, accel: 200, contactDamage: 1,
      projectileDamage: 1, projectileSpeed: 120, projectileRange: 600,
      chaseTime: 2, telegraphTime: 0.6, chargeSpeed: 520, chargeTime: 0.45, recoverTime: 0.8,
      wave: { count: 16 },
      pull: { radius: 260, accel: 260 },
    },
    // Mini chefe: atirador com tiro meio teleguiado, desvia de tiros e os tiros dele nao somem por alcance.
    eliteShooter: {
      tier: 'miniBoss', name: 'Atirador Elite', radius: 28, hp: 22, speed: 80, accel: 220, contactDamage: 1,
      projectileDamage: 1, projectileSpeed: 260, projectileRange: 6000,
      preferredDistance: 280, distanceTolerance: 50, fireInterval: 1.1,
      guidedEvery: 3, guidedSpeed: 160, turnRate: 1.3,
      dodgeRadius: 160, dodgeSpeed: 200,
    },
  },  // Requisitos 5.4, 5.5, 19.1, 19.2: tres dificuldades, de 1 a 5 ondas por no.
  waves: {
    clearDelay: 3,
    minSpawnDistance: 200,
    spawnAttempts: 20,
    asteroidsPerWave: 0.5,
    enemiesPerWave: 0.5,
    difficulties: [
      { enemyKinds: ['hunter'], asteroidCount: 3, enemyCount: 1, speedFactor: 1, minWaves: 1, maxWaves: 2 },
      { enemyKinds: ['hunter', 'shooter'], asteroidCount: 4, enemyCount: 2, speedFactor: 1.15, minWaves: 2, maxWaves: 3 },
      { enemyKinds: ['hunter', 'shooter'], asteroidCount: 5, enemyCount: 4, speedFactor: 1.3, minWaves: 3, maxWaves: 5 },
    ],
  },
  // Requisito 6.1: três opções por seleção de melhoria.
  upgrades: {
    optionCount: 3,
    // Catálogo inicial (6.3, 22). Atributos e recargas: raridade comum, acumulam até `maxLevel`
    // e até o teto do modelo. Modificações: nível 1, `step` é o valor inicial do comportamento.
    catalog: [
      // Tiro
      { id: 'shotDamage', name: 'Munição reforçada', description: 'Aumenta o dano do projétil.', category: 'shot', type: 'attribute', rarity: 'common', group: 'attribute', maxLevel: 5, stat: 'projectileDamage', step: 1 },
      { id: 'fireRate', name: 'Gatilho rápido', description: 'Reduz o tempo entre tiros.', category: 'shot', type: 'cooldown', rarity: 'common', group: 'attribute', maxLevel: 5, stat: 'fireInterval', step: -0.03 },
      { id: 'multiShot', name: 'Tiro múltiplo', description: 'Dispara um projétil a mais por vez.', category: 'shot', type: 'adjective', rarity: 'common', group: 'modification', exclusive: 'shot', maxLevel: 1, trait: 'projectileCount', step: 1 },
      { id: 'multiShotEpic', name: 'Tiro múltiplo épico', description: 'Dispara 5 projéteis por vez em leque.', category: 'shot', type: 'adjective', rarity: 'epic', group: 'modification', exclusive: 'shot', maxLevel: 1, trait: 'projectileCount', step: 4 },
      // Modos de tiro (22.3, 22.13): exclusivos entre si. `set` define os valores do modo; `limitDelta` baixa o teto de dano e o piso do intervalo.
      { id: 'machineGun', name: 'Metralhadora', description: 'Tiros muito rápidos e fracos; esquenta mais devagar, mas trava por 1,5 s.', category: 'shot', type: 'adjective', rarity: 'rare', group: 'modification', maxLevel: 1, exclusive: 'shot', set: { fireInterval: 0.08, projectileDamage: 0.6, projectileRange: 260, heatCapacity: 30, overheatTime: 1.5 }, limitDelta: { projectileDamage: -2, fireInterval: -0.04 } },
      { id: 'sphere', name: 'Esfera', description: 'Projétil lento que explode numa área pequena; esquenta rápido (resfria devagar) e trava por 2 s.', category: 'shot', type: 'adjective', rarity: 'rare', group: 'modification', maxLevel: 1, exclusive: 'shot', set: { fireInterval: 0.7, heatCapacity: 3, heatDecay: 0.5, overheatTime: 2, projectileBlastDamage: 4, projectileBlastRadius: 50 } },
      { id: 'pierce', name: 'Tiro perfurante', description: 'Os projéteis atravessam um alvo.', category: 'shot', type: 'adjective', rarity: 'uncommon', group: 'modification', exclusive: 'shot', maxLevel: 1, trait: 'piercing', step: 1 },
      { id: 'bounce', name: 'Tiro rebatedor', description: 'Os projéteis rebatem uma vez ao acertar.', category: 'shot', type: 'adjective', rarity: 'rare', group: 'modification', exclusive: 'shot', maxLevel: 1, trait: 'projectileBounces', step: 1 },
      { id: 'bounceCount', name: 'Rebatidas extras', description: 'Os projéteis rebatem mais uma vez.', category: 'shot', type: 'attribute', rarity: 'common', group: 'attribute', maxLevel: 3, stat: 'projectileBounces', step: 1, requires: 'bounce' },
      { id: 'shotRange', name: 'Alcance do tiro', description: 'O projétil vai mais longe.', category: 'shot', type: 'attribute', rarity: 'common', group: 'attribute', maxLevel: 4, stat: 'projectileRange', step: 70 },
      // Aceleração
      { id: 'speed', name: 'Motores potentes', description: 'Aumenta a velocidade máxima da nave.', category: 'acceleration', type: 'attribute', rarity: 'common', group: 'attribute', maxLevel: 4, stat: 'maxSpeed', step: 30 },
      { id: 'friction', name: 'Casco liso', description: 'Reduz o atrito da nave.', category: 'acceleration', type: 'attribute', rarity: 'common', group: 'attribute', maxLevel: 3, stat: 'friction', step: -0.15 },
      { id: 'nimble', name: 'Giro ágil', description: 'A nave gira mais rápido.', category: 'acceleration', type: 'adjective', rarity: 'uncommon', group: 'modification', maxLevel: 1, trait: 'angularSpeed', step: 1.2 },
      // Impulso
      { id: 'dashDistance', name: 'Impulso longo', description: 'Aumenta a distância do Impulso.', category: 'dash', type: 'attribute', rarity: 'common', group: 'attribute', maxLevel: 4, stat: 'dashDistance', step: 30 },
      { id: 'dashCooldown', name: 'Impulso frequente', description: 'Reduz a recarga do Impulso.', category: 'dash', type: 'cooldown', rarity: 'common', group: 'attribute', maxLevel: 4, stat: 'dashCooldownTime', step: -0.3 },
      { id: 'dashDamage', name: 'Impulso cortante', description: 'O Impulso causa dano a quem a nave atravessa, uma vez por alvo.', category: 'dash', type: 'adjective', rarity: 'uncommon', group: 'modification', exclusive: 'dash', maxLevel: 1, trait: 'dashContactDamage', step: 1 },
      { id: 'dashDamagePower', name: 'Impulso afiado', description: 'Aumenta o dano do Impulso cortante.', category: 'dash', type: 'attribute', rarity: 'uncommon', group: 'attribute', maxLevel: 3, stat: 'dashContactDamage', step: 1, requires: 'dashDamage' },
      { id: 'dashGhost', name: 'Impulso fantasma', description: 'A nave desaparece durante o Impulso e não leva dano; a recarga do Impulso é maior.', category: 'dash', type: 'adjective', rarity: 'rare', group: 'modification', exclusive: 'dash', maxLevel: 1, trait: 'dashGhost', step: 1 },
      // Ajuda: drones
      { id: 'drones', name: 'Drone', description: 'Um drone segue a nave e atira nos alvos próximos.', category: 'help', sub: 'drones', type: 'adjective', rarity: 'rare', group: 'modification', exclusive: 'help', maxLevel: 1, trait: 'droneCount', step: 1 },
      { id: 'droneCount', name: 'Drone extra', description: 'Mais um drone acompanha a nave.', category: 'help', sub: 'drones', type: 'attribute', rarity: 'uncommon', group: 'attribute', maxLevel: 2, stat: 'droneCount', step: 1, requires: 'drones' },
      { id: 'guardDrone', name: 'Drone de proteção', description: 'Um drone gira ao redor da nave dando dano a quem toca e depois recarrega.', category: 'help', sub: 'drones', type: 'adjective', rarity: 'rare', group: 'modification', exclusive: 'help', maxLevel: 1, trait: 'guardDroneCount', step: 1 },
      { id: 'guardDroneCount', name: 'Proteção extra', description: 'Mais um drone de proteção.', category: 'help', sub: 'drones', type: 'attribute', rarity: 'uncommon', group: 'attribute', maxLevel: 1, stat: 'guardDroneCount', step: 1, requires: 'guardDrone' },
      // Ajuda: sustentação
      { id: 'sustain', name: 'Casco reforçado', description: 'A nave começa com um ponto de vida a mais.', category: 'help', sub: 'sustain', type: 'adjective', rarity: 'uncommon', group: 'modification', exclusive: 'help', maxLevel: 1, trait: 'bonusHp', step: 1 },
      { id: 'sustainHp', name: 'Blindagem extra', description: 'Mais um ponto de vida máximo.', category: 'help', sub: 'sustain', type: 'attribute', rarity: 'common', group: 'attribute', maxLevel: 3, stat: 'bonusHp', step: 1, requires: 'sustain' },
      // Ajuda: escudo
      { id: 'shield', name: 'Escudo de impacto', description: 'Absorve um impacto e recarrega depois.', category: 'help', sub: 'shield', type: 'adjective', rarity: 'rare', group: 'modification', exclusive: 'help', maxLevel: 1, trait: 'shieldRechargeTime', step: 8 },
      { id: 'shieldRecharge', name: 'Recarga do escudo', description: 'O escudo recarrega mais rápido.', category: 'help', sub: 'shield', type: 'cooldown', rarity: 'common', group: 'attribute', maxLevel: 4, stat: 'shieldRechargeTime', step: -1, requires: 'shield' },
      { id: 'shieldReflect', name: 'Escudo refletor', description: 'O escudo devolve o projétil inimigo atingido.', category: 'help', sub: 'shield', type: 'adjective', rarity: 'rare', group: 'modification', exclusive: 'shieldMode', maxLevel: 1, trait: 'shieldReflect', step: 1, requires: 'shield' },
      { id: 'shieldBlast', name: 'Escudo explosivo', description: 'O escudo causa dano aos alvos próximos no impacto.', category: 'help', sub: 'shield', type: 'adjective', rarity: 'epic', group: 'modification', exclusive: 'shieldMode', maxLevel: 1, trait: 'shieldBlastDamage', step: 1, requires: 'shield' },
      { id: 'shieldBlastPower', name: 'Explosão do escudo', description: 'Aumenta o dano do escudo explosivo.', category: 'help', sub: 'shield', type: 'attribute', rarity: 'uncommon', group: 'attribute', maxLevel: 3, stat: 'shieldBlastDamage', step: 1, requires: 'shieldBlast' },
      { id: 'shieldPhase', name: 'Escudo de dimensão', description: 'Ao absorver um impacto, a nave pisca e não leva dano por alguns segundos; a recarga do escudo fica bem maior.', category: 'help', sub: 'shield', type: 'adjective', rarity: 'rare', group: 'modification', exclusive: 'shieldMode', maxLevel: 1, trait: 'shieldPhaseTime', step: 1.5, requires: 'shield' },
      { id: 'shieldPhaseTime', name: 'Dimensão prolongada', description: 'A nave fica mais tempo sem levar dano após o impacto absorvido.', category: 'help', sub: 'shield', type: 'attribute', rarity: 'uncommon', group: 'attribute', maxLevel: 3, stat: 'shieldPhaseTime', step: 0.5, requires: 'shieldPhase' },
    ],
  },
  // Requisitos 24.1 a 24.3: o padrão é neutro e grátis; os outros dois têm benefício e problema.
  models: [
    {
      id: 'standard',
      name: 'Padrão',
      description: 'Nave equilibrada, sem benefício nem problema.',
      baseStats: STANDARD_STATS,
      baseHp: STANDARD_HP,
      limits: STANDARD_LIMITS,
      price: 0,
    },
    {
      id: 'interceptor',
      name: 'Interceptor',
      description: 'Rápida e ágil, mas frágil e com dano máximo menor.',
      baseStats: { ...STANDARD_STATS, maxSpeed: 380, accel: 340, angularSpeed: 5 },
      baseHp: 2,
      limits: { ...STANDARD_LIMITS, maxSpeed: { max: 560 }, projectileDamage: { max: 4 } },
      price: 150,
    },
    {
      id: 'bulwark',
      name: 'Couraça',
      description: 'Resistente e com mais vida extra, mas lenta e de tiro mais vagaroso.',
      baseStats: { ...STANDARD_STATS, maxSpeed: 260, accel: 220, angularSpeed: 3.4, fireInterval: 0.32 },
      baseHp: 5,
      limits: { ...STANDARD_LIMITS, maxSpeed: { max: 400 }, fireInterval: { min: 0.14 }, bonusHp: { max: 6 } },
      price: 250,
    },
  ],
  // Requisito 22.16: o escudo de dimensão tem recarga mais longa que o escudo comum.
  shield: { phaseRechargeBonus: 6 },
  // Requisito 22.17: o Impulso que desaparece tem recarga mais longa.
  dash: { ghostCooldownBonus: 1.5 },
  // Requisito 22.5: drones em órbita da nave.
  drones: {
    orbitRadius: 36,
    followRate: 8,
    range: 320,
    fireInterval: 1.6,
    damage: 1,
    projectileSpeed: 480,
    projectileRange: 340,
    // Drone de proteção: gira ao redor da nave por ctiveTime quando há alvo a 	rigger px,
    // dá damage uma vez a cada alvo tocado e entra em recarga por cooldown.
    guard: { spinRadius: 70, spinSpeed: 9, trigger: 110, activeTime: 1.5, cooldown: 4, damage: 1, radius: 12 },
  },
  // Requisito 18: losango de 7 camadas. Camada 3 so loja, camada 5 so mini chefe, camada 6 o chefe.
  map: {
    layerWidths: [1, 2, 3, 2, 3, 2, 1],
    shopLayer: 3,
    miniBossLayer: 5,
    eventChance: 0.3,
    extraLinkChance: 0.35,
    difficultyByLayer: [1, 1, 2, 2, 3, 3, 3],
  },
  // Arena de sobrevivência: inimigos e asteroides nascem em fluxo contínuo e a fase conta por tempo.
  survival: {
    chance: 0.4,
    durationByDifficulty: [45, 60, 75],
    baseInterval: 1.6,
    minInterval: 0.5,
    ramp: 1.5,
    maxEntities: 22,
    asteroidChance: 0.6,
    initialAsteroids: 2,
  },
  // Requisito 23: recompensa de combate. Mais atributos que modificacoes; raridade alta cresce com a dificuldade.
  rewards: {
    attributeWeight: 0.7,
    rarityWeights: [
      { common: 70, uncommon: 25, rare: 5, epic: 0.5, legendary: 0.1 },
      { common: 55, uncommon: 30, rare: 13, epic: 2, legendary: 0.3 },
      { common: 35, uncommon: 35, rare: 22, epic: 7, legendary: 1 },
    ],
    fallbackCoins: [10, 15, 25],
    miniBossDifficulty: 3,
  },
  // Requisito 21: loja da partida.
  shop: {
    size: 6,
    priceByRarity: { common: 15, uncommon: 25, rare: 45, epic: 75, legendary: 120 },
    rerollBase: 10,
    rerollStep: 5,
  },
  // Requisitos 8.4, 10.2, 19.3: moeda por no concluido (cresce com a dificuldade).
  currency: {
    nodeCoins: { 1: 20, 2: 35, 3: 55, miniBoss: 80, boss: 150 },
    // Requisito 10.1: chance (0 a 1) e quantidade de moeda ao destruir cada tipo. Fonte secundária.
    drops: {
      large: { chance: 0.05, amount: 1 },
      medium: { chance: 0.08, amount: 1 },
      small: { chance: 0.1, amount: 1 },
      hunter: { chance: 0.25, amount: 2 },
      shooter: { chance: 0.3, amount: 3 },
    },
  },
  // Requisitos 11.1 a 11.8: loja permanente. Preço das melhorias por raridade (os modelos têm `price`).
  permanentShop: {
    priceByRarity: { common: 40, uncommon: 80, rare: 150, epic: 300, legendary: 600 },
  },
  // Requisitos 11.6, 12.2, 24.1: o que está liberado em um progresso novo (pelo menos um por categoria).
  progress: {
    defaultUnlockedUpgrades: ['shotDamage', 'fireRate', 'speed', 'friction', 'dashDistance', 'dashCooldown', 'sustain', 'sustainHp'],
    defaultUnlockedModels: ['standard'],
  },
  // Conquistas: ao atingir `atLeast` na estatistica `stat`, os itens de `unlocks` (melhorias e modelos)
  // passam a ser vendidos na loja permanente. Todo item fora do padrao deve aparecer aqui.
  achievements: [
    { id: 'firstFlight', name: 'Primeiro voo', description: 'Jogue uma partida.', stat: 'runsPlayed', atLeast: 1, unlocks: ['multiShot', 'shotRange'] },
    { id: 'rockHunter', name: 'Caçador de rochas', description: 'Destrua 50 asteroides.', stat: 'asteroids', atLeast: 50, unlocks: ['pierce', 'nimble', 'dashDamage', 'dashDamagePower'] },
    { id: 'skyCleaner', name: 'Limpa-céu', description: 'Destrua 300 asteroides.', stat: 'asteroids', atLeast: 300, unlocks: ['bounce', 'bounceCount'] },
    { id: 'firstBlood', name: 'Primeiro sangue', description: 'Destrua 20 inimigos.', stat: 'enemies', atLeast: 20, unlocks: ['shield', 'shieldRecharge'] },
    { id: 'exterminator', name: 'Exterminador', description: 'Destrua 100 inimigos.', stat: 'enemies', atLeast: 100, unlocks: ['machineGun', 'shieldReflect', 'shieldPhase', 'shieldPhaseTime'] },
    { id: 'guardBreaker', name: 'Quebra-guarda', description: 'Derrote um mini chefe.', stat: 'miniBosses', atLeast: 1, unlocks: ['drones', 'droneCount'] },
    { id: 'guardian', name: 'Guardião', description: 'Derrote 3 mini chefes.', stat: 'miniBosses', atLeast: 3, unlocks: ['guardDrone', 'guardDroneCount'] },
    { id: 'bossSlayer', name: 'Derrubador de chefes', description: 'Derrote um chefe.', stat: 'bosses', atLeast: 1, unlocks: ['sphere', 'interceptor'] },
    { id: 'orbitDefender', name: 'Defensor da órbita', description: 'Vença 3 partidas.', stat: 'runsWon', atLeast: 3, unlocks: ['multiShotEpic', 'shieldBlast', 'shieldBlastPower'] },
    { id: 'veteran', name: 'Veterano', description: 'Conclua 30 nós no total.', stat: 'nodesCompleted', atLeast: 30, unlocks: ['bulwark', 'dashGhost'] },
  ],
  // Requisito 20.3: catalogo de eventos. Vazio ate o autor definir; o no vira passagem (20.4).
  events: [
    {
      id: 'repair',
      title: 'Oficina de reparos',
      description: 'Um mecânico oferece consertar a nave por um preço.',
      options: [
        { label: 'Consertar 2 de vida (30 moedas)', cost: 30, effect: { kind: 'heal', amount: 2 } },
        { label: 'Consertar tudo (60 moedas)', cost: 60, effect: { kind: 'heal', amount: 99 } },
        { label: 'Seguir viagem', effect: { kind: 'none' } },
      ],
    },
    {
      id: 'modSwap',
      title: 'Mecânico de modificações',
      description: 'Ele troca uma modificação instalada por outra do mesmo tipo, escolhida por ele.',
      options: [
        { label: 'Trocar uma modificação (40 moedas)', cost: 40, effect: { kind: 'swapMod' } },
        { label: 'Seguir viagem', effect: { kind: 'none' } },
      ],
    },
    {
      id: 'treasure',
      title: 'Tesouro abandonado',
      description: 'Você achou um baú com três melhorias. Só dá para levar uma.',
      options: [
        { label: 'Abrir o baú', effect: { kind: 'treasure', count: 3 } },
        { label: 'Deixar para trás', effect: { kind: 'none' } },
      ],
    },
  ],
})

/**
 * Congela um objeto e todos os objetos dentro dele, para a configuração não mudar por engano.
 * @template T
 * @param {T} obj
 * @returns {T}
 */
function deepFreeze(obj) {
  if (obj !== null && typeof obj === 'object') {
    Object.values(obj).forEach(deepFreeze)
    Object.freeze(obj)
  }
  return obj
}
