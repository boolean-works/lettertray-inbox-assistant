import { POLICY, sectionById } from "@/content/policy"
import type { Citation } from "./types"

/** Loose text for matching: case, curly quotes, dashes and spacing don't matter. */
export function loose(s: string): string {
  return s
    .toLowerCase()
    .replace(/[\u2018\u2019\u02bc`]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[^a-z0-9'"$%\- ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

/** A citation counts only if its quote really is in the section it names. */
export function verifyCitation(section: string, quote: string): Citation {
  const s = sectionById(section)
  const q = loose(quote)
  const verified = Boolean(s && q.length >= 12 && loose(s.text).includes(q))
  return { section, quote: quote.trim(), verified }
}

/** Template citations are written against the policy text; this is how tests catch a policy edit that breaks one. */
export function quoteFrom(section: string, start: string, words = 18): string {
  const s = sectionById(section)
  if (!s) throw new Error(`No policy section ${section}`)
  const i = s.text.indexOf(start)
  if (i < 0) throw new Error(`Section ${section} doesn't contain "${start}"`)
  const rest = s.text.slice(i)
  const sentenceEnd = rest.search(/[.;](\s|$)/)
  const sentence = sentenceEnd > 0 ? rest.slice(0, sentenceEnd + 1) : rest
  const ws = sentence.split(/\s+/)
  return ws.length > words ? `${ws.slice(0, words).join(" ")}…` : sentence
}

export const SECTION_IDS = POLICY.flatMap((p) => p.sections.map((s) => s.id))
