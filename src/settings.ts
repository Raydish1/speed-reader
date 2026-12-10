import { useEffect, useState } from 'react'

export const HIGHLIGHT_COLORS = {
  Red: '#ef4444',
  Blue: '#3b82f6',
  Green: '#22c55e',
  Purple: '#a855f7',
  Orange: '#f97316',
  Pink: '#ec4899',
} as const

export const FONTS = ['JetBrains Mono', 'Fira Mono', 'Source Code Pro', 'Inconsolata', 'IBM Plex Mono'] as const

export type Settings = {
  wpm: number
  sentencePause: number
  commaPause: number
  paragraphPause: number
  imagePause: number
  fontSize: number
  letterSpacing: number
  focusOffset: number
  highlight: keyof typeof HIGHLIGHT_COLORS
  font: (typeof FONTS)[number]
  showProgress: boolean
  showArticle: boolean
  dark: boolean
}

export const DEFAULT_SETTINGS: Settings = {
  wpm: 300,
  sentencePause: 2,
  commaPause: 1.5,
  paragraphPause: 3.5,
  imagePause: 2,
  fontSize: 80,
  letterSpacing: 0,
  focusOffset: -5,
  highlight: 'Red',
  font: 'JetBrains Mono',
  showProgress: true,
  showArticle: true,
  dark: window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false,
}

const KEY = 'speed-reader:settings'

function load(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return { ...DEFAULT_SETTINGS, ...saved }
  } catch {
    return DEFAULT_SETTINGS
  }
}

export function useSettings() {
  const [settings, setSettings] = useState(load)

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(settings))
    document.documentElement.classList.toggle('dark', settings.dark)
  }, [settings])

  const update = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    setSettings((s) => ({ ...s, [key]: value }))

  return [settings, update] as const
}
