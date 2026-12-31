/**
 * Carregador de imagens (sprites e telas). O jogo funciona sem nenhuma imagem: `get(key)` devolve
 * `null` enquanto a imagem não carregou ou se o arquivo não existe, e o renderer desenha a forma
 * de vetor no lugar. As chaves e os nomes de arquivo vêm de `src/assets/conf/assets.json`; as URLs
 * reais vêm do Vite (`import.meta.glob`), que inclui os arquivos de `src/assets/img/` no build.
 *
 * @typedef {{ version: number, images: Record<string, string> }} AssetManifest
 */

/**
 * @param {AssetManifest} manifest Chave -> nome do arquivo.
 * @param {Record<string, string>} urls Caminho do arquivo (qualquer prefixo de pasta) -> URL pública.
 * @param {() => { src: string, complete: boolean, naturalWidth: number, naturalHeight: number, onload: any, onerror: any }} [createImage]
 * @returns {{ get: (key: string) => any, has: (key: string) => boolean, size: (key: string) => { w: number, h: number } | null }}
 */
export function createAssets(manifest, urls, createImage = () => /** @type {any} */ (new Image())) {
  /** Procura a URL pelo nome do arquivo, ignorando a pasta. @param {string} file */
  const urlFor = (file) => Object.entries(urls).find(([path]) => path.split('/').pop() === file)?.[1]

  /** @type {Map<string, any>} */
  const images = new Map()
  for (const [key, file] of Object.entries(manifest.images)) {
    const url = urlFor(file)
    if (!url) continue
    const img = createImage()
    img.onload = () => {}
    img.onerror = () => images.delete(key)
    img.src = url
    images.set(key, img)
  }

  /** @param {string} key */
  const ready = (key) => {
    const img = images.get(key)
    return img && img.complete && img.naturalWidth > 0 ? img : null
  }
  return {
    get: ready,
    has: (key) => ready(key) !== null,
    size(key) {
      const img = ready(key)
      return img ? { w: img.naturalWidth, h: img.naturalHeight } : null
    },
  }
}