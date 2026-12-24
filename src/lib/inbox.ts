"use client"

import { useEffect, useState } from "react"
import { parseEmail } from "@/engine/parse"
import { triageRules } from "@/engine/pipeline"
import type { Email, Triage } from "@/engine/types"

export interface Entry {
  email: Email
  triage: Triage
  raw: string
  file: string
  arrives: number
  handled?: { by: string; at: number; note: string }
}

interface Index {
  demoStart: string
  emails: { id: string; file: string; arrives: string; handled?: { by: string; at: string; note: string } }[]
}

let cache: Promise<Entry[]> | null = null

/** Fetch the sample .eml files and triage them here in the browser, with the same code the server runs. */
export function loadInbox(): Promise<Entry[]> {
  if (!cache) {
    cache = (async () => {
      const index = (await (await fetch("/samples/index.json")).json()) as Index
      return Promise.all(
        index.emails.map(async (e) => {
          const raw = await (await fetch(e.file)).text()
          const email = await parseEmail(raw, e.id)
          return {
            email,
            triage: triageRules(email),
            raw,
            file: e.file,
            arrives: Date.parse(e.arrives),
            handled: e.handled ? { ...e.handled, at: Date.parse(e.handled.at) } : undefined,
          }
        }),
      )
    })().catch((err) => {
      cache = null
      throw err
    })
  }
  return cache
}

export function useInbox(): { entries: Entry[] | null; error: string | null } {
  const [entries, setEntries] = useState<Entry[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    loadInbox().then(
      (e) => live && setEntries(e),
      () => live && setError("The sample inbox couldn't be loaded. Check your connection and reload."),
    )
    return () => {
      live = false
    }
  }, [])
  return { entries, error }
}

export interface Status {
  claude: boolean
  model: string | null
  sources: Record<string, boolean>
  alerts: boolean
}

export function useStatus(): Status | null {
  const [s, setS] = useState<Status | null>(null)
  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then(setS, () => setS({ claude: false, model: null, sources: {}, alerts: false }))
  }, [])
  return s
}
