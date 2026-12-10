export const MAX_FILE_BYTES = 10 * 1024 * 1024
export const ACCEPT = '.pdf,.docx,.epub,.txt,.md'

type Extractor = (file: File) => Promise<string>

const EXTRACTORS: Record<string, Extractor> = {
  pdf: extractPdf,
  docx: extractDocx,
  epub: extractEpub,
  txt: (f) => f.text(),
  md: (f) => f.text(),
}

export async function extractText(file: File): Promise<string> {
  if (file.size > MAX_FILE_BYTES) throw new Error('File is larger than 10MB.')
  const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
  const extract = EXTRACTORS[ext]
  if (!extract) throw new Error('Unsupported file type. Use PDF, DOCX, EPUB or TXT.')
  const text = (await extract(file)).replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim()
  if (!text) throw new Error('No readable text found in this file.')
  return text
}

async function extractPdf(file: File): Promise<string> {
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise
  const pages: string[] = []
  for (let i = 1; i <= doc.numPages; i++) {
    const content = await (await doc.getPage(i)).getTextContent()
    pages.push(
      content.items
        .map((item) => ('str' in item ? item.str + (item.hasEOL ? '\n' : '') : ''))
        .join(''),
    )
  }
  return pages.join('\n\n')
}

async function extractDocx(file: File): Promise<string> {
  const mammoth = await import('mammoth')
  const { value } = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })
  return value
}

async function extractEpub(file: File): Promise<string> {
  const { default: JSZip } = await import('jszip')
  const zip = await JSZip.loadAsync(file)
  const read = async (path: string) => {
    const entry = zip.file(path)
    if (!entry) throw new Error(`EPUB is missing ${path}.`)
    return entry.async('string')
  }
  const parse = (xml: string, type: DOMParserSupportedType) => new DOMParser().parseFromString(xml, type)

  const container = parse(await read('META-INF/container.xml'), 'application/xml')
  const opfPath = container.querySelector('rootfile')?.getAttribute('full-path')
  if (!opfPath) throw new Error('EPUB has no package document.')
  const base = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/') + 1) : ''

  const opf = parse(await read(opfPath), 'application/xml')
  const hrefs = new Map(
    [...opf.querySelectorAll('manifest > item')].map((item) => [item.getAttribute('id'), item.getAttribute('href')]),
  )
  const chapters = [...opf.querySelectorAll('spine > itemref')]
    .map((ref) => hrefs.get(ref.getAttribute('idref')))
    .filter((href): href is string => !!href)

  const texts = await Promise.all(
    chapters.map(async (href) => {
      const html = parse(await read(base + decodeURIComponent(href)), 'text/html')
      html.querySelectorAll('script, style').forEach((el) => el.remove())
      return html.body?.innerText || html.body?.textContent || ''
    }),
  )
  return texts.join('\n\n')
}
