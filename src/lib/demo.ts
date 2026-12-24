"use client"

import { useSyncExternalStore } from "react"
import type { Triage } from "@/engine/types"

/**
 * The demo lives in this browser only (localStorage). Demo time starts at Tue 9 Feb 2027, 9:40 am in Brisbane, the
 * moment you first open the inbox, and runs at normal speed from there. "Deliver the next email" jumps the clock
 * forward to the next arrival. Reset starts again.
 */
export const DEMO_START = Date.parse("2027-02-08T23:40:00.000Z")
const KEY = "lettertray:demo:v1"

export interface ItemState {
  status?: "replied" | "done" | "spam"
  draft?: string
  sentBody?: string
  sentAt?: number
  edited?: boolean
  checks?: string[]
  ai?: Triage
  aiNote?: string
}

export interface DemoState {
  startedAt: number
  skipMs: number
  items: Record<string, ItemState>
}

let state: DemoState | null = null
const listeners = new Set<() => void>()

function fresh(): DemoState {
  return { startedAt: Date.now(), skipMs: 0, items: {} }
}

function load(): DemoState {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const s = JSON.parse(raw) as DemoState
      if (typeof s.startedAt === "number" && typeof s.skipMs === "number" && s.items) return s
    }
  } catch {}
  const s = fresh()
  save(s)
  return s
}

function save(s: DemoState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {}
}

function snapshot(): DemoState {
  if (state === null) state = load()
  return state
}

function emit(next: DemoState) {
  state = next
  save(next)
  for (const l of listeners) l()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      state = load()
      listener()
    }
  }
  window.addEventListener("storage", onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener("storage", onStorage)
  }
}

export function useDemo(): DemoState | null {
  return useSyncExternalStore(subscribe, snapshot, () => null)
}

export function demoNow(s: DemoState, real = Date.now()): number {
  return DEMO_START + (real - s.startedAt) + s.skipMs
}

let tickNow = 0
const tickers = new Set<() => void>()
let timer: ReturnType<typeof setInterval> | null = null

function subscribeTick(cb: () => void) {
  tickers.add(cb)
  if (!timer) {
    tickNow = Date.now()
    timer = setInterval(() => {
      tickNow = Date.now()
      for (const t of tickers) t()
    }, 1000)
  }
  return () => {
    tickers.delete(cb)
    if (!tickers.size && timer) {
      clearInterval(timer)
      timer = null
    }
  }
}

/** The real time, re-read every second so clocks and SLA timers move. 0 while prerendering (no clock on the server). */
export function useTick(): number {
  return useSyncExternalStore(subscribeTick, () => tickNow || (tickNow = Date.now()), () => 0)
}

export function updateItem(id: string, patch: Partial<ItemState>) {
  const s = snapshot()
  emit({ ...s, items: { ...s.items, [id]: { ...s.items[id], ...patch } } })
}

export function skipTo(demoMs: number) {
  const s = snapshot()
  const now = demoNow(s)
  if (demoMs > now) emit({ ...s, skipMs: s.skipMs + (demoMs - now) })
}

export function resetDemo() {
  emit(fresh())
}
