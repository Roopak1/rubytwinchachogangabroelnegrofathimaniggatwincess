const source = 'https://docs.google.com/document/d/1SwU0MHW77d2FFMh2biktMsxmE0ehGQL1UtlLkRxFgAs/export?format=html'
const main = document.querySelector('main')

// Parse the export in an inert template. Only copy text and supported formatting.
function readLetter(html) {
  const template = document.createElement('template')
  template.innerHTML = html
  const doc = template.content
  const css = new Map()
  for (const rule of (doc.querySelector('style')?.textContent || '').matchAll(/\.(c\d+)\s*\{([^}]+)\}/g)) {
    css.set(rule[1], rule[2])
  }
  const styles = el => [...el.classList].map(name => css.get(name)).join(';') + ';' + (el.getAttribute('style') || '')
  const result = document.createElement('main')
  if (!css.size || doc.querySelector('form,script')) throw Error('Unexpected export')
  function copy(node, parent) {
    if (node.nodeType === 3) {
      parent.append(node.data.replaceAll('\u00a0',' '))
      return
    }
    if (node.nodeType !== 1) return
    if (node.localName === 'br') return parent.append('\n')
    const style = styles(node)
    let target = parent
    function wrap(tag, cls) {
      const child = document.createElement(tag)
      if (cls) child.className = cls
      target.append(child)
      target = child
    }
    if (/Times New Roman/i.test(style)) wrap('span','serif')
    if (/font-weight:\s*(bold|[6-9]00)/.test(style)) wrap('b')
    if (/font-style:\s*italic/.test(style)) wrap('i')
    if (/text-decoration[^:]*:\s*underline/.test(style)) wrap('u')
    node.childNodes.forEach(child => copy(child,target))
  }
  for (const line of doc.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li')) {
    const p = document.createElement('p')
    const align = styles(line).match(/text-align:\s*(left|right|justify)/)
    if (align) p.style.textAlign = align[1]
    line.childNodes.forEach(child => copy(child,p))
    result.append(p)
  }
  if (!result.textContent.trim()) throw Error('Empty export')
  return result
}

let busy = false
async function sync() {
  if (busy || document.hidden) return
  busy = true
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 20000)
  try {
    const response = await fetch(source, {cache:'no-store', credentials:'omit', referrerPolicy:'no-referrer', signal:controller.signal})
    if (!response.ok) throw Error('Export unavailable')
    const next = readLetter(await response.text())
    if (main.innerHTML === next.innerHTML) return
    const anchor = [...main.children].find(p => p.getBoundingClientRect().bottom > 0)
    const top = anchor?.getBoundingClientRect().top
    const match = anchor?.textContent && [...next.children].find(p => p.textContent === anchor.textContent)
    main.replaceChildren(...next.children)
    if (match && scrollY > 0) scrollBy(0, match.getBoundingClientRect().top - top)
  } catch {
    console.warn('Keeping the last available letter.')
  } finally {
    clearTimeout(timeout)
    busy = false
  }
}
sync()
setInterval(sync, 60000)
document.addEventListener('visibilitychange', sync)