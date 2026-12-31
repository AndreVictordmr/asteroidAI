/**
 * Controles na tela para toque (14.6): botões de combate (girar, propulsão, tiro, impulso) e de menu
 * (cima, baixo, confirmar, voltar). Só são criados quando a entrada detectada é toque.
 */

/** Botões: id, rótulo, posição e se é de combate (segurar) ou de menu (um toque). */
export const TOUCH_BUTTONS = [
  { id: 'left', label: '◀', css: 'left:12px;bottom:70px', hold: true },
  { id: 'right', label: '▶', css: 'left:84px;bottom:70px', hold: true },
  { id: 'thrust', label: '▲', css: 'left:48px;bottom:140px', hold: true },
  { id: 'fire', label: 'TIRO', css: 'right:12px;bottom:70px', hold: true },
  { id: 'dash', label: 'IMPULSO', css: 'right:12px;bottom:140px', hold: true },
  { id: 'up', label: '↑', css: 'right:100px;top:12px', code: 'ArrowUp' },
  { id: 'down', label: '↓', css: 'right:56px;top:12px', code: 'ArrowDown' },
  { id: 'ok', label: 'OK', css: 'right:12px;top:12px', code: 'Enter' },
  { id: 'back', label: 'Esc', css: 'left:12px;top:12px', code: 'Escape' },
]

/**
 * @param {Document} doc
 * @param {(code: string) => void} press Ação de menu (código de tecla).
 */
export function createTouchControls(doc, press) {
  /** @type {Set<string>} */
  const down = new Set()
  const root = doc.createElement('div')
  root.style.cssText = 'position:fixed;inset:0;pointer-events:none;user-select:none;-webkit-user-select:none;touch-action:none'
  for (const b of TOUCH_BUTTONS) {
    const el = doc.createElement('button')
    el.textContent = b.label
    el.style.cssText = `position:absolute;${b.css};min-width:60px;height:60px;padding:0 10px;border-radius:30px;border:1px solid #6cf;background:rgba(20,40,70,0.55);color:#cde;font:bold 14px monospace;pointer-events:auto;touch-action:none`
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault()
      if (b.hold) down.add(b.id)
      else if (b.code) press(b.code)
    })
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(ev, () => down.delete(b.id))
    root.appendChild(el)
  }
  doc.body.appendChild(root)
  return {
    read() {
      return {
        turn: /** @type {-1 | 0 | 1} */ ((down.has('right') ? 1 : 0) - (down.has('left') ? 1 : 0)),
        thrust: down.has('thrust'),
        fire: down.has('fire'),
        dash: down.has('dash'),
      }
    },
  }
}