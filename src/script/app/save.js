import { initialProgress, parseProgress, printProgress } from '../core/progress.js'

/**
 * SaveSystem (12): carrega e grava os Dados_de_Progresso por um StorageAdapter injetado.
 *
 * @typedef {{ read: (key: string) => string | null, write: (key: string, text: string) => void }} StorageAdapter
 * @typedef {Object} SaveSystem
 * @property {() => { data: import('../core/progress.js').ProgressData, notice?: string }} load
 * @property {(data: import('../core/progress.js').ProgressData) => void} save Lanca erro se a gravacao falhar; a interface avisa e o jogo continua.
 */

/** Chave dos dados atuais. */
export const PROGRESS_KEY = 'asteroid.progress'
/** Prefixo da copia de seguranca; o sufixo e o instante da recuperacao. */
export const BACKUP_PREFIX = 'asteroid.progress.bak-'

/**
 * @param {StorageAdapter} storage
 * @param {() => number} [now] Relogio injetado (so nomeia a copia de seguranca).
 * @param {import('../core/config.js').GameConfig} [cfg]
 * @returns {SaveSystem}
 */
export function createSaveSystem(storage, now = () => Date.now(), cfg) {
  const fresh = () => initialProgress(cfg)

  return {
    load() {
      /** @type {string | null} */
      let text
      try {
        text = storage.read(PROGRESS_KEY)
      } catch {
        return { data: fresh(), notice: 'Não foi possível ler o progresso salvo. Começando do zero.' }
      }

      // 12.2: nada gravado, cria o progresso inicial.
      if (text === null) {
        const data = fresh()
        try {
          storage.write(PROGRESS_KEY, printProgress(data))
        } catch {
          return { data, notice: 'Não foi possível gravar o progresso. Ele ficará só na memória.' }
        }
        return { data }
      }

      const parsed = parseProgress(text, cfg)
      if (parsed.ok) return { data: parsed.data }

      // 12.3: guarda o original, volta ao inicial e avisa. Sem a cópia, não sobrescreve.
      const data = fresh()
      const backupKey = `${BACKUP_PREFIX}${now()}`
      try {
        storage.write(backupKey, text)
      } catch {
        return { data, notice: `Progresso inválido (${parsed.error.field}) e a cópia de segurança falhou. O original foi mantido.` }
      }
      try {
        storage.write(PROGRESS_KEY, printProgress(data))
      } catch {
        // Sem espaço para regravar: o jogo segue com os dados iniciais em memória.
      }
      return { data, notice: `Progresso inválido (${parsed.error.field}: ${parsed.error.message}). Cópia salva em ${backupKey}.` }
    },

    save(data) {
      storage.write(PROGRESS_KEY, printProgress(data))
    },
  }
}
