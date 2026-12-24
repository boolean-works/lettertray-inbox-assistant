import PostalMime from "postal-mime"
import type { Email } from "./types"

/** Raw RFC 5322 mail (an .eml file, IMAP source, Gmail raw or Graph $value) to the fields triage needs. */
export async function parseEmail(raw: string | ArrayBuffer | Uint8Array, id?: string): Promise<Email> {
  const m = await PostalMime.parse(raw)
  const from = m.from && "address" in m.from && m.from.address ? m.from : { name: "", address: "" }
  const to = (m.to ?? [])
    .flatMap((a) => ("group" in a && a.group ? a.group : [a]))
    .map((a) => a.address ?? "")
    .filter(Boolean)
    .join(", ")
  const replyTo = m.replyTo?.find((a) => "address" in a && a.address)
  const text = m.text?.trim() ? m.text : htmlToText(m.html ?? "")
  const date = m.date && !Number.isNaN(Date.parse(m.date)) ? new Date(m.date).toISOString() : new Date(0).toISOString()
  return {
    id: id ?? m.messageId ?? `${from.address}-${date}`,
    messageId: m.messageId ?? null,
    from: { name: from.name ?? "", address: (from.address ?? "").toLowerCase() },
    to,
    replyTo: replyTo && "address" in replyTo ? (replyTo.address ?? null) : null,
    subject: (m.subject ?? "").trim(),
    date,
    text: text.replace(/\r\n/g, "\n").trim(),
    attachments: m.attachments.map((a) => ({
      filename: a.filename ?? "attachment",
      mimeType: a.mimeType,
      size: typeof a.content === "string" ? a.content.length : a.content.byteLength,
    })),
  }
}

/** Plain text from an HTML-only email: good enough to classify, never rendered. */
export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n\n")
    .trim()
}

/** A pasted email without headers: a sender, a subject and a body. */
export function emailFromParts(parts: { from: string; name?: string; subject: string; body: string; date?: string }, id = "pasted"): Email {
  return {
    id,
    messageId: null,
    from: { name: parts.name ?? "", address: parts.from.trim().toLowerCase() },
    to: "",
    replyTo: null,
    subject: parts.subject.trim(),
    date: parts.date ?? new Date().toISOString(),
    text: parts.body.replace(/\r\n/g, "\n").trim(),
    attachments: [],
  }
}

/**
 * The sender's own words: quoted replies ("> …", "On … wrote:", "Original Message") are dropped, so an old emergency
 * quoted under a thank-you doesn't fire again. Forwarded content is kept: a forwarded letter is the point of the email.
 */
export function ownWords(text: string): string {
  const out: string[] = []
  for (const line of text.split("\n")) {
    const l = line.trim()
    if (/^On .{4,160} wrote:$/.test(l)) break
    if (/^-{2,}\s*Original Message\s*-{2,}$/i.test(l)) break
    if (l.startsWith(">")) continue
    out.push(line)
  }
  return out.join("\n").trim()
}
