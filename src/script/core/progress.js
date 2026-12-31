import { GameConfig } from './config.js'

/**
 * Dados_de_Progresso: o que fica salvo entre partidas (design: Data Models).
 * @typedef {Object} ProgressData
 * @property {2} version
 * @property {number} balance Saldo, inteiro >= 0.
 * @property {string[]} unlockedUpgrades Ids de melhorias liberadas, sem repeticao.
 * @property {string[]} unlockedModels Ids de modelos liberados, sem repeticao. Sempre inclui 'standard'.
 * @property {number} highScore Recorde, inteiro >= 0.
 *
 * @typedef {{ field: string, message: string }} ParseError
 * @typedef {{ ok: true, data: ProgressData } | { ok: false, error: ParseError }} ParseResult
 */

/** Versao atual do formato salvo. */
export const PROGRESS_VERSION = 2

/**
 * Progresso de quem nunca jogou (12.2): saldo e recorde zero, so o liberado por padrao.
 * @param {import('./config.js').GameConfig} [cfg]
 * @returns {ProgressData}
 */
export function initialProgress(cfg = GameConfig) {
  return {
    version: PROGRESS_VERSION,
    balance: 0,
    unlockedUpgrades: [...cfg.progress.defaultUnlockedUpgrades],
    unlockedModels: [...cfg.progress.defaultUnlockedModels],
    highScore: 0,
  }
}

/**
 * Serializador e Impressor (12.4, 12.6): texto JSON valido com so os campos conhecidos.
 * @param {ProgressData} data
 * @returns {string}
 */
export function printProgress(data) {
  return JSON.stringify(
    {
      version: data.version,
      balance: data.balance,
      unlockedUpgrades: data.unlockedUpgrades,
      unlockedModels: data.unlockedModels,
      highScore: data.highScore,
    },
    null,
    2,
  )
}

/**
 * @param {string} field
 * @param {string} message
 * @returns {ParseResult}
 */
function fail(field, message) {
  return { ok: false, error: { field, message } }
}

/**
 * Confere uma lista de ids: e array de textos, sem repeticao, todos conhecidos.
 * @param {unknown} value
 * @param {string} field
 * @param {string[]} known
 * @returns {string | null} Mensagem de erro, ou null se valida.
 */
function checkIdList(value, field, known) {
  if (!Array.isArray(value)) return `${field} deve ser uma lista`
  const seen = new Set()
  for (const id of value) {
    if (typeof id !== 'string') return `${field} deve conter so textos`
    if (!known.includes(id)) return `${field} tem id desconhecido: ${id}`
    if (seen.has(id)) return `${field} tem id repetido: ${id}`
    seen.add(id)
  }
  return null
}

/**
 * Analisador (12.5, 12.8): converte texto JSON em Dados_de_Progresso, validando cada campo
 * (presenca, tipo, intervalo, versao e ids dos catalogos). O erro traz o campo invalido;
 * JSON malformado ou que nao e objeto devolve `field: '$'`.
 * @param {string} text
 * @param {import('./config.js').GameConfig} [cfg] Catalogos usados para validar os ids.
 * @returns {ParseResult}
 */
export function parseProgress(text, cfg = GameConfig) {
  /** @type {any} */
  let raw
  try {
    raw = JSON.parse(text)
  } catch {
    return fail('$', 'JSON malformado')
  }
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return fail('$', 'o progresso deve ser um objeto')

  if (!('version' in raw)) return fail('version', 'campo ausente')
  if (raw.version !== PROGRESS_VERSION) return fail('version', `versao desconhecida: ${String(raw.version)}`)

  for (const field of ['balance', 'highScore']) {
    if (!(field in raw)) return fail(field, 'campo ausente')
    if (!Number.isSafeInteger(raw[field]) || raw[field] < 0) return fail(field, `${field} deve ser um inteiro >= 0`)
  }

  const lists = [
    ['unlockedUpgrades', cfg.upgrades.catalog.map((u) => u.id)],
    ['unlockedModels', cfg.models.map((m) => m.id)],
  ]
  for (const [field, known] of /** @type {Array<[string, string[]]>} */ (lists)) {
    if (!(field in raw)) return fail(field, 'campo ausente')
    const problem = checkIdList(raw[field], field, known)
    if (problem) return fail(field, problem)
  }
  const standard = cfg.models[0].id
  if (!raw.unlockedModels.includes(standard)) return fail('unlockedModels', `o modelo ${standard} deve estar liberado`)

  return {
    ok: true,
    data: {
      version: PROGRESS_VERSION,
      balance: raw.balance,
      unlockedUpgrades: [...raw.unlockedUpgrades],
      unlockedModels: [...raw.unlockedModels],
      highScore: raw.highScore,
    },
  }
}
