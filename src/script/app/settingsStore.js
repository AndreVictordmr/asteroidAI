import { parseSettings } from './settings.js'

/** Chave da configuração do jogador no armazenamento (separada do progresso). */
export const SETTINGS_KEY = 'asteroid.settings'

/**
 * Guarda a configuração do jogador (volume, tela, entrada) no armazenamento injetado.
 * Leitura tolerante: texto ausente ou inválido volta aos padrões, sem erro.
 * @param {{ read: (key: string) => string | null, write: (key: string, text: string) => void }} storage
 * @param {import('./settings.js').GameSettings} defaults
 * @returns {{ load: () => import('./settings.js').GameSettings, save: (s: import('./settings.js').GameSettings) => void }}
 */
export function createSettingsStore(storage, defaults) {
  return {
    load() {
      const text = storage.read(SETTINGS_KEY)
      return text === null ? { ...defaults } : parseSettings(text, defaults)
    },
    save(settings) {
      try {
        storage.write(SETTINGS_KEY, JSON.stringify(settings))
      } catch {
        // Sem espaço ou armazenamento bloqueado: a configuração vale só nesta sessão.
      }
    },
  }
}