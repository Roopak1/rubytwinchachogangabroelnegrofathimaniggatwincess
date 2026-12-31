import {getDocument, GlobalWorkerOptions} from './lib/pdf.min.mjs'
GlobalWorkerOptions.workerSrc = './lib/pdf.worker.min.mjs'
const main = document.querySelector('main')

async function openBook() {
  try {
    const source = {url:'./gift.pdf'}
    const pdf = await getDocument({...source,cMapUrl:'./lib/cmaps/',cMapPacked:true,
      standardFontDataUrl:'./lib/standard_fonts/',wasmUrl:'./lib/wasm/'}).promise
    const pages = new Map(), nearby = new Set()
    let busy = false
    async function paint() {
      if (busy) return
      busy = true
      try {
        for (const box of nearby) {
          if (box.firstChild) continue
          const page = pages.get(box)
          const base = page.getViewport({scale:1})
          const width = Math.min(2048, Math.ceil(box.clientWidth * Math.max(2,devicePixelRatio)), Math.sqrt(6000000*base.width/base.height))
          const viewport = page.getViewport({scale:width/base.width})
          const canvas = document.createElement('canvas')
          canvas.width = Math.ceil(viewport.width)
          canvas.height = Math.ceil(viewport.height)
          try {
            await page.render({canvas,viewport,transform:[canvas.width/viewport.width,0,0,canvas.height/viewport.height,0,0]}).promise
            if (nearby.has(box)) box.append(canvas)
          } catch {
            box.textContent = 'Could not display this page.'
          } finally { page.cleanup() }
        }
      } finally { busy = false }
    }
    const observer = new IntersectionObserver(entries => {
      for (const {target,isIntersecting} of entries) {
        if (isIntersecting) nearby.add(target)
        else {
          nearby.delete(target)
          if (target.firstChild) target.firstChild.width = 0
          target.replaceChildren()
        }
      }
      paint()
    },{rootMargin:'1800px 0px'})
    for (let n=1;n<=pdf.numPages;n++) {
      const page = await pdf.getPage(n)
      const {width,height} = page.getViewport({scale:1})
      const box = document.createElement('div')
      box.style.aspectRatio = width+'/'+height
      pages.set(box,page)
      main.append(box)
      observer.observe(box)
    }
  } catch (error) {
    console.error(error)
    main.textContent = 'Unable to open the PDF. Please refresh the page.'
  }
}
openBook()
