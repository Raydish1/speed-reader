import { useCallback, useEffect, useMemo, useState } from 'react'
import { RAMP_WORDS, delayMs, parseDocument, rampedWpm, totalSeconds, type PauseMultipliers } from './text'

export function useReader(text: string, wpm: number, sentencePause: number, commaPause: number) {
  const doc = useMemo(() => parseDocument(text), [text])
  const tokens = doc.tokens
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [runStart, setRunStart] = useState(0)
  const pauses: PauseMultipliers = useMemo(
    () => ({ sentence: sentencePause, comma: commaPause }),
    [sentencePause, commaPause],
  )

  useEffect(() => {
    setIndex(0)
    setPlaying(false)
  }, [tokens])

  const finished = tokens.length > 0 && index >= tokens.length

  useEffect(() => {
    if (!playing) return
    if (index >= tokens.length) {
      setPlaying(false)
      return
    }
    const speed = rampedWpm(wpm, index - runStart)
    const id = window.setTimeout(() => setIndex((i) => i + 1), delayMs(tokens[index], speed, pauses))
    return () => window.clearTimeout(id)
  }, [playing, index, tokens, wpm, pauses, runStart])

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
    setIndex(0)
  }, [])

  const seek = useCallback((target: number) => {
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
    progress: tokens.length ? (index / tokens.length) * 100 : 0,
    currentWpm: playing ? rampedWpm(wpm, index - runStart) : wpm,
    totalSeconds: totalSeconds(tokens, wpm, pauses),
    remainingSeconds: totalSeconds(tokens, wpm, pauses, index),
    play,
    pause,
    toggle,
    restart,
    skip,
    jumpToWord,
  }
}

export type Reader = ReturnType<typeof useReader>
