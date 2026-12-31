/**
 * Adaptador de produção do StorageAdapter: envolve o `localStorage` (ou um objeto com a
 * mesma forma, injetado nos testes). Fica na borda: o núcleo nunca o importa.
 *
 * @typedef {{ getItem: (key: string) => string | null, setItem: (key: string, value: string) => void }} WebStorageLike
 */

/**
 * @param {WebStorageLike} [storage] Padrão: `globalThis.localStorage`.
 * @returns {import('../app/save.js').StorageAdapter}
 */
export function createLocalStorageAdapter(storage = globalThis.localStorage) {
  return {
    read: (key) => storage.getItem(key),
    // Cota cheia ou modo privado: o erro sobe para o SaveSystem e para a interface.
    write: (key, text) => storage.setItem(key, text),
  }
}
