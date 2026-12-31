/**
 * Carregador de imagens (sprites, telas, ícones e folhas de animação). O jogo funciona sem nenhuma
 * imagem: `get(key)` devolve `null` enquanto a imagem não carregou ou se o arquivo não existe, e o
 * renderer desenha a forma de vetor no lugar. As chaves e os nomes de arquivo vêm de
 * `src/assets/conf/assets.json`; as URLs reais vêm do Vite (`import.meta.glob`), que inclui os
 * arquivos de `src/assets/img/` no build.
 *
 * Convenções:
 * - `images`: chave -> arquivo (sprites e telas).
 * - `sheets`: chave -> { file, frames, fps }: folha de animação com os quadros lado a lado, em linha.
 * - Ícones de cartão: qualquer arquivo `icon_<id>.<ext>` vira a chave `icon:<id>` (id da melhoria,
 *   ex.: `icon_sphere.png`; naves: `icon_model_interceptor.png`). Não precisa constar no manifesto.
 *
 * @typedef {{ file: string, frames: number, fps: number }} SheetSpec
 * @typedef {{ version: number, images: Record<string, string>, sheets?: Record<string, SheetSpec> }} AssetManifest
 */

/**
 * @param {AssetManifest} manifest
 * @param {Record<string, string>} urls Caminho do arquivo (qualquer prefixo de pasta) -> URL pública.
 * @param {() => { src: string, complete: boolean, naturalWidth: number, naturalHeight: number, onload: any, onerror: any }} [createImage]
 * @returns {{
 *   get: (key: string) => any,
 *   has: (key: string) => boolean,
 *   size: (key: string) => { w: number, h: number } | null,
 *   sheet: (key: string) => { img: any, frames: number, fps: number } | null,
 * }}
 */
export function createAssets(manifest, urls, createImage = () => /** @type {any} */ (new Image())) {
  const entries = Object.entries(urls)
  /** Procura a URL pelo nome do arquivo, ignorando a pasta. @param {string} file */
  const urlFor = (file) => entries.find(([path]) => path.split('/').pop() === file)?.[1]

  /** @type {Map<string, any>} */
  const images = new Map()
  /** @param {string} key @param {string} url */
  const load = (key, url) => {
    const img = createImage()
    img.onload = () => {}
    img.onerror = () => images.delete(key)
    img.src = url
    images.set(key, img)
  }

  for (const [key, file] of Object.entries(manifest.images)) {
    const url = urlFor(file)
    if (url) load(key, url)
  }
  for (const [key, spec] of Object.entries(manifest.sheets ?? {})) {
    const url = urlFor(spec.file)
    if (url) load(`sheet:${key}`, url)
  }
  // Ícones por convenção de nome.
  for (const [path, url] of entries) {
    const m = /^icon_(.+)\.[a-z]+$/i.exec(path.split('/').pop() ?? '')
    if (m) load(`icon:${m[1]}`, url)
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
    sheet(key) {
      const spec = manifest.sheets?.[key]
      const img = ready(`sheet:${key}`)
      return spec && img ? { img, frames: Math.max(1, spec.frames), fps: spec.fps } : null
    },
  }
}
