import { memo, useEffect, useRef } from 'react'
import type { Block } from './text'

const BLOCK_TAG = { heading: 'h3', paragraph: 'p', quote: 'blockquote', item: 'li' } as const
const USER_SCROLL_GRACE_MS = 4000

type Props = {
  blocks: Block[]
  currentWord: number
  viewingImage: number | null
  highlight: string
  onJump: (word: number) => void
}

export function ArticleView({ blocks, currentWord, viewingImage, highlight, onJump }: Props) {
  const container = useRef<HTMLDivElement>(null)
  const lastUserScroll = useRef(0)

  useEffect(() => {
    const root = container.current
    if (!root) return
    root.querySelector('.w-current')?.classList.remove('w-current')
    root.querySelector('.b-current')?.classList.remove('b-current')
    const word = root.querySelector<HTMLElement>(`[data-w="${currentWord}"]`)
    if (!word) return
    word.classList.add('w-current')
    word.parentElement?.classList.add('b-current')

    if (performance.now() - lastUserScroll.current < USER_SCROLL_GRACE_MS) return
    const top = word.offsetTop
    const band = root.clientHeight
    const outOfView = top < root.scrollTop + band * 0.15 || top > root.scrollTop + band * 0.6
    if (outOfView) {
      const far = Math.abs(top - root.scrollTop) > band * 2
      root.scrollTo({ top: top - band * 0.3, behavior: far ? 'auto' : 'smooth' })
    }
  }, [currentWord, blocks])

  useEffect(() => {
    const root = container.current
    if (!root) return
    root.querySelector('.img-current')?.classList.remove('img-current')
    if (viewingImage === null) return
    const figure = root.querySelector<HTMLElement>(`[data-b="${viewingImage}"]`)
    if (!figure) return
    figure.classList.add('img-current')
    if (performance.now() - lastUserScroll.current < USER_SCROLL_GRACE_MS) return
    const centered = figure.offsetTop - Math.max(0, (root.clientHeight - figure.offsetHeight) / 2)
    root.scrollTo({ top: centered, behavior: 'smooth' })
  }, [viewingImage])

  const markUserScroll = () => {
    lastUserScroll.current = performance.now()
  }

  return (
    <div
      ref={container}
      className="article"
      style={{ '--hl': highlight } as React.CSSProperties}
      onWheel={markUserScroll}
      onTouchMove={markUserScroll}
      onClick={(e) => {
        const w = (e.target as HTMLElement).dataset.w
        if (w !== undefined) {
          lastUserScroll.current = 0
          onJump(Number(w))
        }
      }}
    >
      <ArticleBody blocks={blocks} />
    </div>
  )
}

const ArticleBody = memo(function ArticleBody({ blocks }: { blocks: Block[] }) {
  return blocks.map((block, b) => {
    if (block.kind === 'image') {
      return (
        <figure key={b} className="a-image" data-b={b}>
          <div className="a-media" style={{ '--count': block.media.length } as React.CSSProperties}>
            {block.media.map((m) =>
              m.type === 'video' ? (
                <video key={m.src} src={m.src} autoPlay loop muted playsInline preload="metadata" />
              ) : (
                <img key={m.src} src={m.src} alt="" loading="lazy" referrerPolicy="no-referrer" />
              ),
            )}
          </div>
          {block.caption && <figcaption>{block.caption}</figcaption>}
        </figure>
      )
    }
    const Tag = BLOCK_TAG[block.kind]
    return (
      <Tag key={b} className={`a-${block.kind}`}>
        {block.words.map((word, i) => (
          <span key={i} data-w={block.firstWord + i}>
            {word}{' '}
          </span>
        ))}
      </Tag>
    )
  })
})
