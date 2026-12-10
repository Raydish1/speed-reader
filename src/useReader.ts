import { useCallback, useEffect, useMemo, useState } from 'react'
import { RAMP_WORDS, delayMs, imagePauseMs, parseDocument, rampedWpm, totalSeconds, type Pacing } from './text'

export function useReader(text: string, wpm: number, pacing: Pacing) {
  const doc = useMemo(() => parseDocument(text), [text])
  const tokens = doc.tokens
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [runStart, setRunStart] = useState(0)
  const [atImage, setAtImage] = useState(false)

  useEffect(() => {
    setIndex(0)
    setPlaying(false)
    setAtImage(false)
  }, [tokens])

  const finished = tokens.length > 0 && index >= tokens.length

  useEffect(() => {
    if (!playing) return
    if (index >= tokens.length) {
      setPlaying(false)
      return
    }
    const token = tokens[index]
    const imageMs = imagePauseMs(token, pacing)
    const next = () => {
      setAtImage(false)
      setIndex((i) => i + 1)
    }
    const id = atImage
      ? window.setTimeout(next, imageMs)
      : window.setTimeout(() => (imageMs > 0 ? setAtImage(true) : next()), delayMs(token, rampedWpm(wpm, index - runStart), pacing))
    return () => window.clearTimeout(id)
  }, [playing, index, atImage, tokens, wpm, pacing, runStart])

  const play = useCallback(() => {
    if (tokens.length === 0) return
    const from = index >= tokens.length ? 0 : index
    setIndex(from)
    setRunStart(from)
    setPlaying(true)
  }, [index, tokens.length])

  const pause = useCallback(() => setPlaying(false), [])
  const toggle = useCallback(() => (playing ? pause() : play()), [playing, pause, play])

  const restart = useCallback(() => {
    setPlaying(false)
    setAtImage(false)
    setIndex(0)
  }, [])

  const seek = useCallback((target: number) => {
    setAtImage(false)
    setIndex(target)
    setRunStart((start) => Math.min(start, target - RAMP_WORDS))
  }, [])

  const skip = useCallback(
    (delta: number) => {
      const lastWord = Math.max(0, tokens.length - 1)
      seek(Math.max(0, Math.min(index + delta, Math.max(index, lastWord))))
    },
    [index, tokens.length, seek],
  )

  const jumpToWord = useCallback(
    (word: number) => {
      const target = tokens.findIndex((t) => t.word === word)
      if (target !== -1) seek(target)
    },
    [tokens, seek],
  )

  return {
    tokens,
    blocks: doc.blocks,
    index,
    playing,
    finished,
    started: index > 0 || finished,
    current: tokens[index] ?? null,
    position: Math.min(index + 1, tokens.length),
    currentWord: tokens[Math.min(index, tokens.length - 1)]?.word ?? -1,
    viewingImage: atImage ? (tokens[index]?.imagesAfter[0] ?? null) : null,
    progress: tokens.length ? (index / tokens.length) * 100 : 0,
    currentWpm: playing ? rampedWpm(wpm, index - runStart) : wpm,
    totalSeconds: totalSeconds(tokens, wpm, pacing),
    remainingSeconds: totalSeconds(tokens, wpm, pacing, index),
    play,
    pause,
    toggle,
    restart,
    skip,
    jumpToWord,
  }
}

export type Reader = ReturnType<typeof useReader>
