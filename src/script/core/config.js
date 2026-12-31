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
 */

/**
 * @typedef {Object} GameConfig
 * @property {{ fixedStep: number, maxFrameTime: number }} time
 * @property {{ width: number, height: number }} arena
 * @property {{ startHp: number, radius: number, multiShotSpread: number, invulnerableDuration: number, stats: ShipStats }} ship
 * @property {Record<'large' | 'medium' | 'small', { radius: number, hp: number, speedMin: number, speedMax: number }> & { splitAngle: { min: number, max: number } }} asteroids
 * @property {Record<string, number>} score Pontos por tamanho de asteroide ou tipo de inimigo.
 * @property {{ projectileRadius: number, asteroidDamage: number, enemyProjectileDamage: number }} collision
 * @property {{ lifetime: number }} powerUp
 * @property {{ everyNWaves: number }} boss
 * @property {{ optionCount: number }} upgrades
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
    startHp: 3,
    radius: 12,
    // Ângulo total (rad) em que se abrem os projéteis de um disparo múltiplo.
    multiShotSpread: 0.3,
    // Requisito 4.3: invulnerabilidade de 1,5 s após sofrer dano.
    invulnerableDuration: 1.5,
    stats: {
      maxSpeed: 320,
      accel: 280,
      angularSpeed: 4.2,
      friction: 0.8,
      projectileDamage: 1,
      fireInterval: 0.25,
      projectileCount: 1,
      piercing: 0,
      projectileSpeed: 520,
      projectileRange: 480,
      // Requisito 17: surto de 160 px em 0,15 s (~1067 px/s), recarga de 2 s.
      dashDistance: 160,
      dashDuration: 0.15,
      dashCooldownTime: 2,
    },
  },
  // Requisito 3.1: tres tamanhos. Velocidade sorteada em [speedMin, speedMax] px/s.
  asteroids: {
    large: { radius: 48, hp: 3, speedMin: 30, speedMax: 60 },
    medium: { radius: 28, hp: 2, speedMin: 50, speedMax: 90 },
    small: { radius: 14, hp: 1, speedMin: 70, speedMax: 130 },
    // Requisito 3.2: cada fragmento sai do rumo do pai girado +-delta, com delta
    // sorteado em [min, max] rad. Como min > 0, as duas direcoes sao sempre distintas.
    splitAngle: { min: 0.3, max: 0.8 },
  },
  // Requisitos 3.4 e 7.3: pontos por alvo destruido (chave = tamanho ou tipo).
  score: { large: 20, medium: 50, small: 100 },
  // Colisoes: raio do projetil e dano que a nave sofre (requisito 4.2).
  collision: {
    projectileRadius: 3,
    asteroidDamage: 1,
    enemyProjectileDamage: 1,
  },
  // Requisito 9.5: o power-up some após 10 s sem ser coletado.
  powerUp: { lifetime: 10 },
  // Requisito 8.1: chefe a cada cinco ondas.
  boss: { everyNWaves: 5 },
  // Requisito 6.1: três opções por seleção de melhoria.
  upgrades: { optionCount: 3 },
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
