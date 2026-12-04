/**
 * Slepen met de vinger (telefoon, tablet).
 * De borden (Productie, CRM, Taken) slepen met HTML-slepen (draggable, onDragStart, onDrop), en dat werkt niet met touch.
 * Hier: blokje kort vasthouden, dan slepen. We sturen dezelfde sleepgebeurtenissen, dus de borden zelf hoeven niet te veranderen.
 */
const VASTHOUDEN = 280
const MARGE = 10

type Punt = { x: number; y: number }

function nepDataTransfer() {
  const data: Record<string, string> = {}
  return {
    dropEffect: 'move',
    effectAllowed: 'all',
    files: [] as File[],
    items: [] as unknown[],
    get types() { return Object.keys(data) },
    setData(k: string, v: string) { data[k] = String(v) },
    getData(k: string) { return data[k] ?? '' },
    clearData(k?: string) { if (k) delete data[k]; else Object.keys(data).forEach((x) => delete data[x]) },
    setDragImage() {},
  }
}

function scrollbaar(el: Element | null, as: 'x' | 'y'): HTMLElement | null {
  for (let n = el as HTMLElement | null; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
    const o = getComputedStyle(n)[as === 'x' ? 'overflowX' : 'overflowY']
    const meer = as === 'x' ? n.scrollWidth > n.clientWidth : n.scrollHeight > n.clientHeight
    if ((o === 'auto' || o === 'scroll') && meer) return n
  }
  return null
}

export function touchSlepen() {
  if (typeof window === 'undefined' || !('ontouchstart' in window || navigator.maxTouchPoints > 0)) return

  const stijl = document.createElement('style')
  stijl.textContent = `[draggable="true"],[data-touch-draggable]{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
.touch-sleept{opacity:.35}
.touch-spook{position:fixed!important;left:0!important;top:0!important;margin:0!important;z-index:9999;pointer-events:none;opacity:.92;box-shadow:0 12px 30px rgba(12,22,37,.25);transition:none!important}`
  document.head.appendChild(stijl)

  let bron: HTMLElement | null = null
  let timer = 0
  let sleept = false
  let bewogen = false
  let start: Punt = { x: 0, y: 0 }
  let nu: Punt = { x: 0, y: 0 }
  let offset: Punt = { x: 0, y: 0 }
  let spook: HTMLElement | null = null
  let onder: Element | null = null
  let dt = nepDataTransfer()
  let raf = 0
  let klikWeg = false

  /** Stuurt een sleepgebeurtenis; geeft false terug als iemand preventDefault deed (= hier mag je loslaten). */
  const stuur = (el: Element | null, type: string, rel: Element | null = null) => {
    if (!el) return true
    const e = new Event(type, { bubbles: true, cancelable: true })
    Object.defineProperties(e, {
      dataTransfer: { value: dt },
      clientX: { value: nu.x },
      clientY: { value: nu.y },
      pageX: { value: nu.x + window.scrollX },
      pageY: { value: nu.y + window.scrollY },
      relatedTarget: { value: rel },
    })
    return el.dispatchEvent(e)
  }

  const stop = () => {
    clearTimeout(timer)
    timer = 0
    cancelAnimationFrame(raf)
    raf = 0
    if (bron) {
      bron.classList.remove('touch-sleept')
      if (bron.dataset.touchDraggable) {
        bron.setAttribute('draggable', 'true')
        delete bron.dataset.touchDraggable
      }
    }
    spook?.remove()
    spook = null
    bron = null
    onder = null
    sleept = false
    bewogen = false
  }

  const doel = () => document.elementFromPoint(nu.x, nu.y)

  const plaatsSpook = () => {
    if (spook) spook.style.transform = `translate(${nu.x - offset.x}px, ${nu.y - offset.y}px) rotate(2deg)`
  }

  const overDoel = () => {
    const el = doel()
    if (el !== onder) {
      if (onder) stuur(onder, 'dragleave', el)
      if (el) stuur(el, 'dragenter', onder)
      onder = el
    }
    if (el) stuur(el, 'dragover')
  }

  // Bij de rand van het scherm schuift het bord (of de pagina) mee
  const scrollLus = () => {
    if (!sleept) return
    const rand = 56
    const snelheid = 14
    let geschoven = false
    const dx = nu.x < rand ? -snelheid : nu.x > window.innerWidth - rand ? snelheid : 0
    const dy = nu.y < rand ? -snelheid : nu.y > window.innerHeight - rand ? snelheid : 0
    if (dx) {
      const s = scrollbaar(onder, 'x')
      if (s) { const voor = s.scrollLeft; s.scrollLeft += dx; geschoven = geschoven || s.scrollLeft !== voor }
    }
    if (dy) {
      const s = scrollbaar(onder, 'y')
      if (s) { const voor = s.scrollTop; s.scrollTop += dy; geschoven = geschoven || s.scrollTop !== voor }
      else { const voor = window.scrollY; window.scrollBy(0, dy); geschoven = geschoven || window.scrollY !== voor }
    }
    if (geschoven) overDoel()
    raf = requestAnimationFrame(scrollLus)
  }

  const begin = () => {
    if (!bron) return
    sleept = true
    dt = nepDataTransfer()
    const r = bron.getBoundingClientRect()
    offset = { x: start.x - r.left, y: start.y - r.top }
    stuur(bron, 'dragstart')
    spook = bron.cloneNode(true) as HTMLElement
    spook.classList.add('touch-spook')
    spook.style.width = `${r.width}px`
    document.body.appendChild(spook)
    bron.classList.add('touch-sleept')
    plaatsSpook()
    navigator.vibrate?.(12)
    overDoel()
    raf = requestAnimationFrame(scrollLus)
  }

  const einde = (afbreken: boolean) => {
    if (!bron) return
    if (sleept) {
      // Alleen vastgehouden en niet bewogen: niets verplaatsen
      const el = afbreken || !bewogen ? null : doel()
      const mag = el ? !stuur(el, 'dragover') : false
      if (el && mag) stuur(el, 'drop')
      else if (onder) stuur(onder, 'dragleave', null)
      stuur(bron, 'dragend')
      klikWeg = true
      window.setTimeout(() => { klikWeg = false }, 400)
    }
    stop()
  }

  document.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) { einde(true); return }
    const doelEl = e.target as Element
    const el = doelEl.closest?.('[draggable="true"]') as HTMLElement | null
    if (!el || doelEl.closest('input,textarea,select,[contenteditable="true"]')) return
    stop()
    bron = el
    // Geen eigen sleepgedrag van de browser zolang de vinger erop staat
    el.dataset.touchDraggable = '1'
    el.setAttribute('draggable', 'false')
    start = { x: e.touches[0].clientX, y: e.touches[0].clientY }
    nu = start
    timer = window.setTimeout(begin, VASTHOUDEN)
  }, { passive: true })

  document.addEventListener('touchmove', (e) => {
    if (!bron) return
    const t = e.touches[0]
    nu = { x: t.clientX, y: t.clientY }
    const ver = Math.abs(nu.x - start.x) > MARGE || Math.abs(nu.y - start.y) > MARGE
    if (!sleept) {
      if (ver) stop() // gewoon scrollen
      return
    }
    if (ver) bewogen = true
    e.preventDefault()
    plaatsSpook()
    overDoel()
  }, { passive: false })

  document.addEventListener('touchend', () => einde(false))
  document.addEventListener('touchcancel', () => einde(true))
  document.addEventListener('click', (e) => {
    if (klikWeg) { e.preventDefault(); e.stopPropagation(); klikWeg = false }
  }, true)
  document.addEventListener('contextmenu', (e) => { if (bron) e.preventDefault() })
}
