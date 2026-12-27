/**
 * Contrato do StorageAdapter (design.md): chaves de texto, como no localStorage.
 * @typedef {Object} StorageAdapter
 * @property {(key: string) => string | null} read Devolve null se a chave não existir.
 * @property {(key: string, text: string) => void} write
 */

/**
 * StorageAdapter em memória para os testes. Usa um Map no lugar do localStorage.
 * @param {Record<string, string>} [initial] Conteúdo inicial, por chave.
 * @returns {StorageAdapter & { dump: () => Record<string, string> }}
 */
export function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial))
  return {
    read: (key) => (map.has(key) ? /** @type {string} */ (map.get(key)) : null),
    write: (key, text) => {
      map.set(key, text)
    },
    // Só para os testes conferirem o que foi gravado.
    dump: () => Object.fromEntries(map),
  }
}
