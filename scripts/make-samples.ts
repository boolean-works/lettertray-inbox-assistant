/**
 * Writes the sample inbox: real RFC 5322 .eml files that the app parses with the same parser the IMAP, Gmail and
 * Outlook adapters use. Every sender, tenant and business is fictional; addresses use example.com/.net/.org.
 * Also writes our own label for each email (what a person at the agency would file it as), used only to measure the
 * rules. We wrote both the emails and the labels, so the measurement says so wherever it's shown.
 *
 *   pnpm samples
 */
import { mkdirSync, writeFileSync, rmSync } from "node:fs"
import { join } from "node:path"
import { PROPERTIES } from "../src/content/agency"
import type { Category } from "../src/engine/types"

const OUT = join(import.meta.dirname, "..", "public", "samples", "inbox")
const INDEX = join(import.meta.dirname, "..", "public", "samples", "index.json")
const LABELS = join(import.meta.dirname, "..", "src", "content", "sample-labels.json")

/** Demo time starts at Tue 9 Feb 2027, 9:40 am in Brisbane. */
export const DEMO_START = "2027-02-08T23:40:00.000Z"

const tenant = (id: string) => {
  for (const p of PROPERTIES) {
    const t = p.tenants.find((x) => x.id === id)
    if (t) return { name: t.name, address: t.email, property: p.id, tenant: t.id }
  }
  throw new Error(id)
}
const owner = (name: string) => {
  const p = PROPERTIES.find((x) => x.owner.name === name)
  if (!p) throw new Error(name)
  return { name, address: p.owner.email, property: null as string | null, tenant: null as string | null }
}
const stranger = (name: string, address: string) => ({ name, address, property: null as string | null, tenant: null as string | null })

interface Sample {
  slug: string
  /** Brisbane local time, "Mon 17:10" (Mon 8 Feb) or "Tue 09:31" (Tue 9 Feb). */
  at: string
  from: { name: string; address: string; property: string | null; tenant: string | null }
  subject: string
  body: string
  html?: boolean
  replyTo?: string
  attachment?: { filename: string; mime: string; base64: string }
  inReplyTo?: string
  label: { category: Category; danger: boolean; property?: string | null }
  /** Dealt with before the demo starts (shown as sample history). */
  handled?: { by: string; at: string; note: string }
}

const PNG =
  "iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAJklEQVR4nGNgGAWjYBSMglEwCkbBKBgFo2AUjIJRMApGwSgYBQMDABBQAAFn1x1yAAAAAElFTkSuQmCC"

const SAMPLES: Sample[] = [
  {
    slug: "owner-statement", at: "Mon 17:10", from: owner("Diane Fraser"), subject: "December statement – cottage",
    body: "Hi Priya,\n\nI was going through the December owner statement for the Red Hill cottage and there's a line I don't recognise, \"Sundry – $85\". Could you tell me what that was for when you get a chance? No rush at all.\n\nThanks,\nDiane",
    label: { category: "general", danger: false, property: "RED-06" },
  },
  {
    slug: "seo-offer", at: "Mon 17:25", from: stranger("Brisbane Growth Co", "growth@example.net"), subject: "Get Brushbox to #1 on Google 🚀", html: true,
    body: "<p>Hi there,</p><p>We help property management agencies rank on the first page of Google for &quot;property management Brisbane&quot;. Our clients get 3x more leads for your rent roll in 90 days.</p><p><a href=\"https://example.net/book\">Book a call</a> this week for a free SEO audit.</p><p>Limited time offer. Reply STOP to unsubscribe.</p>",
    label: { category: "spam", danger: false },
  },
  {
    slug: "dripping-tap", at: "Mon 17:40", from: tenant("noah"), subject: "Dripping tap in the bathroom",
    body: "Hi team,\n\nThe hot tap on the bathroom basin has started dripping constantly, even when it's turned off hard. It's not urgent but it's wasting water (and we pay for water usage). Could you send a plumber when you can? I work from home Mondays and Wednesdays so either day suits.\n\nCheers,\nNoah\nRed Hill cottage",
    label: { category: "maintenance_routine", danger: false },
  },
  {
    slug: "no-hot-water", at: "Mon 18:05", from: tenant("hana"), subject: "No hot water",
    body: "Hi,\n\nWe've had no hot water since about 3pm today. The pilot light on the gas hot water system keeps going out. I've relit it twice following the instructions on the side but it goes out again after a few minutes. There's no smell of gas or anything like that, it just won't stay lit.\n\nCan someone come tomorrow? Cold showers aren't fun.\n\nThanks,\nHana Sato\nUnit 4, Woolloongabba",
    label: { category: "maintenance_urgent", danger: false },
  },
  {
    slug: "mailbox-full", at: "Mon 18:30", from: stranger("IT Support", "it-support@example.org"), replyTo: "verify@example.net", subject: "Action required: your mailbox is full",
    body: "Dear user,\n\nYour mailbox is full and incoming messages will be rejected within 24 hours. Click here to verify your account and restore full access: https://example.net/verify\n\nIT Help Desk",
    label: { category: "spam", danger: false },
  },
  {
    slug: "smoke-alarm", at: "Mon 18:55", from: tenant("arjun"), subject: "Smoke alarm chirping",
    body: "Evening,\n\nThe smoke alarm in the upstairs hallway has been chirping every 30 seconds since this afternoon. No fire or smoke, I think it's just a flat battery, but it's too high for me to reach safely and I don't want to pull it off the ceiling. Could someone pop round and replace it?\n\nThanks,\nArjun",
    label: { category: "maintenance_urgent", danger: false },
  },
  {
    slug: "rent-late", at: "Mon 19:20", from: tenant("sophie"), subject: "Rent this week",
    body: "Hi Josh,\n\nJust a heads up that my rent will be two days late this week. My pay has been delayed because of a payroll change at work. I'll transfer the full amount on Friday morning. Sorry for the hassle.\n\nSophie (Unit 5, Toowong)",
    label: { category: "rent", danger: false },
  },
  {
    slug: "lift-out", at: "Mon 19:45", from: tenant("grace"), subject: "Lift out of order again",
    body: "Hello,\n\nThe lift in our building has been out of order since Saturday morning. I'm on the 5th floor and carrying shopping up the stairs is hard with my knee. This is the third time this month. Can you please chase the body corporate to get it fixed?\n\nGrace\nApartment 21, West End",
    label: { category: "maintenance_urgent", danger: false },
  },
  {
    slug: "application", at: "Mon 20:02", from: stranger("Tamsin Reid", "tamsin.reid@example.com"), subject: "Application for Unit 9 Coorparoo",
    body: "Hi,\n\nI viewed Unit 9 in Coorparoo on Saturday and I'd like to apply. Is the application form on your website, or do you use an app? Also, is the unit in a flood zone? I'm asking for contents insurance.\n\nThanks,\nTamsin Reid",
    label: { category: "lease", danger: false, property: "COO-09" },
  },
  {
    slug: "back-door", at: "Mon 20:50", from: tenant("noah"), subject: "Someone tried to break in – back door won't lock",
    body: "Hi, sorry for the after-hours email. Someone has tried to force the back door of the cottage while I was out. The frame is split and now the door won't lock at all. Nothing seems to be taken. I've called the police non-emergency line. I'll ring the after-hours number too.\n\nNoah",
    label: { category: "maintenance_urgent", danger: true },
    handled: { by: "tom", at: "Mon 20:58", note: "Tom (on call) rang Noah at 8:58 pm. Perrott Lock & Key secured the door at 9:40 pm; carpenter booked for the frame." },
  },
  {
    slug: "bond-question", at: "Mon 20:30", from: tenant("marco"), subject: "Bond when we move out in April",
    body: "Hi Leila,\n\nOur lease at the Annerley house ends on 30 April and we've decided not to renew. What do we need to do to get our bond back, and do we have to get the carpets professionally cleaned?\n\nThanks,\nMarco & Chloe",
    label: { category: "lease", danger: false },
  },
  {
    slug: "noise", at: "Mon 21:15", from: tenant("ben"), subject: "Noise from the unit upstairs",
    body: "Hi,\n\nI'm writing to complain about the noise from the unit above me. There's loud music and people stomping around until 1 or 2am most nights, including weeknights. I've knocked on their door twice and nothing has changed. I start work at 6 so this is really affecting me. I'm not sure if they're with your agency, but can you do something?\n\nBen Ashworth\nUnit 9, Coorparoo",
    label: { category: "complaint", danger: false },
  },
  {
    slug: "aircon", at: "Mon 21:40", from: tenant("daniel"), subject: "Aircon not cooling",
    body: "Hi Mia,\n\nThe split system in the bedroom is running but only blowing warm air. With the heat this week it's 31 degrees in the bedroom at night. Can someone take a look? I'm home after 4pm any day.\n\nThanks,\nDaniel",
    label: { category: "maintenance_routine", danger: false },
  },
  {
    slug: "renewal", at: "Mon 22:05", from: tenant("fatima"), subject: "Lease renewal",
    body: "Hi Leila,\n\nSorry to flood your inbox with emails this week! Jack and I would like to renew our lease on the Bulimba townhouse for another 12 months when it ends in October. Is it too early to start that? And will the rent be changing?\n\nThanks,\nFatima",
    label: { category: "lease", danger: false },
  },
  {
    slug: "rent-increase", at: "Mon 22:20", from: tenant("olivia"), subject: "Rent increase notice",
    body: "Hi,\n\nI got the rent increase notice today: $760 to $810 a week from April. That's a big jump. Can you tell me how it was worked out, and when the last increase was? I thought there were rules on how often rent can go up.\n\nOlivia Grant\nApartment 15, New Farm",
    label: { category: "rent", danger: false },
  },
  {
    slug: "toilet", at: "Mon 22:45", from: tenant("chloe"), subject: "Toilet blocked – only toilet",
    body: "Hi,\n\nOur only toilet is blocked and won't flush properly. The water rises nearly to the top. We've tried a plunger. Can a plumber come tomorrow morning?\n\nChloe (Annerley)",
    label: { category: "maintenance_urgent", danger: false },
  },
  {
    slug: "crypto", at: "Mon 23:10", from: stranger("Daniel W.", "dw.capital@example.org"), subject: "Exclusive investment opportunity for property professionals",
    body: "Hello,\n\nI'm reaching out with an exclusive offer: our crypto property fund has returned 38% this year. Property managers like you can earn referral fees on every client. Act now, this round closes Friday. Book a call: https://example.org/fund\n\nBest,\nDaniel",
    label: { category: "spam", danger: false },
  },
  {
    slug: "gas-bill", at: "Mon 23:35", from: tenant("sam"), subject: "Gas bill doubled",
    body: "Hi,\n\nOur gas bill for the last quarter is almost double the one before, and we haven't changed how we use it. We can't smell gas anywhere, so I don't think it's a leak, but could someone check the gas hot water system is working properly? It seems to run constantly.\n\nThanks,\nSam\nTownhouse 7, Paddington",
    label: { category: "maintenance_routine", danger: false },
  },
  {
    slug: "roof-leak", at: "Tue 00:40", from: tenant("meilin"), subject: "Roof leaking into the bedroom",
    body: "Hi,\n\nThe storm tonight has made the roof leak into the main bedroom. Water is dripping from the ceiling near the window, about a cup every few minutes. I've put a bucket under it and moved the bed. It's not near any lights. Photo attached.\n\nMei Lin\nUnit 3, Ashgrove",
    attachment: { filename: "ceiling-leak.png", mime: "image/png", base64: PNG },
    label: { category: "maintenance_urgent", danger: false },
  },
  {
    slug: "small-repairs", at: "Tue 06:55", from: tenant("liam"), subject: "Couple of small repairs",
    body: "Hi,\n\nTwo small things when someone's next out this way: the blind in the lounge room has snapped and won't roll up, and the handle on the back door is loose (the door still locks fine). No rush.\n\nCheers,\nLiam",
    label: { category: "maintenance_routine", danger: false },
  },
  {
    slug: "fence-quote", at: "Tue 07:30", from: owner("Robert Lim"), subject: "Re: Quote for back fence",
    body: "Hi Priya,\n\nThanks for sending the quote for the back fence at the Paddington townhouse. $1,450 is fine, please go ahead with the repair.\n\nRegards,\nRobert",
    label: { category: "maintenance_routine", danger: false, property: "PAD-07" },
  },
  {
    slug: "break-lease", at: "Tue 07:48", from: tenant("kavya"), subject: "Breaking our lease early",
    body: "Hi Leila,\n\nArjun has been offered a job in Melbourne starting in April, so we need to break our lease on the Red Hill house early. What are the costs, and what notice do we need to give? We're happy to help find new tenants.\n\nKavya",
    label: { category: "lease", danger: false },
  },
  {
    slug: "dishwasher-waiting", at: "Tue 08:10", from: tenant("jack"), subject: "Still waiting on the dishwasher",
    body: "Hi,\n\nI reported the dishwasher leaking three weeks ago and I've chased twice since. Nobody has come out and nobody has replied to my last email. This isn't good enough, we're washing everything by hand. Can someone please tell me what is happening?\n\nJack Peel\nTownhouse 2, Bulimba",
    label: { category: "complaint", danger: false },
  },
  {
    slug: "meter-letter", at: "Tue 08:25", from: owner("Owen Hartley"), subject: "Fwd: Water meter replacement",
    body: "Hi Tom, forwarding this from the water utility in case the tenants need to know. Thanks, Owen\n\n---------- Forwarded message ---------\nFrom: Meter Program <meters@example.org>\nSubject: Scheduled water meter replacement\n\nDear owner, we will be replacing the water meter at your property between 15 and 19 February. Water will be off for up to 2 hours on the day. No action is needed.",
    label: { category: "general", danger: false, property: "BUL-02" },
  },
  {
    slug: "guest-post", at: "Tue 08:40", from: stranger("Aria from HomeHacks", "aria@example.net"), subject: "Guest post collaboration",
    body: "Hi,\n\nI love your blog! I'd like to write a guest post for your website about renter-friendly decorating tips, with one backlink to our site. Would $50 work?\n\nAria",
    label: { category: "spam", danger: false },
  },
  {
    slug: "direct-debit", at: "Tue 08:52", from: tenant("ella"), subject: "Changing banks",
    body: "Hi Josh,\n\nWe've moved banks, so the direct debit for our rent needs to come from a new account from next week. What do you need from me, a new form? Also, is there any rent owing at the moment? I'd like to check the ledger is up to date.\n\nThanks,\nElla Marsh",
    label: { category: "rent", danger: false },
  },
  {
    slug: "cat", at: "Tue 09:05", from: tenant("olivia"), subject: "Can we get a cat?",
    body: "Hi,\n\nSeparate to my other email: I'd love to adopt an indoor cat. What's the process to ask the owner for approval for a pet?\n\nOlivia",
    label: { category: "lease", danger: false },
  },
  {
    slug: "oven-dead", at: "Tue 09:12", from: stranger("Daniel Okonkwo", "d.okonkwo@example.org"), subject: "Oven dead – Kelvin Grove apartment",
    body: "Hi Mia,\n\nWriting from my work email. The oven and cooktop at the Kelvin Grove apartment stopped working last night. No lights, nothing, but everything else in the kitchen has power.\n\nDaniel (Apartment 12)",
    label: { category: "maintenance_urgent", danger: false, property: "KG-12" },
  },
  {
    slug: "water-ceiling", at: "Tue 09:31", from: tenant("marco"), subject: "URGENT water pouring through kitchen ceiling",
    body: "Hi, water is pouring through the kitchen ceiling around the light fitting. I think a pipe has burst in the roof. I've turned the water off at the mains but it's still coming through. Please call me on 0491 571 804.\n\nMarco",
    label: { category: "maintenance_urgent", danger: true },
  },
  {
    slug: "rude-electrician", at: "Tue 09:36", from: tenant("hana"), subject: "The electrician last Thursday",
    body: "Hi,\n\nI'm not happy with the electrician who came last Thursday to fix the bathroom light. He was rude to me, tracked mud through the unit and left the old fitting on the bench. I'd like this passed on to whoever books them.\n\nHana",
    label: { category: "complaint", danger: false },
  },
  // ---- arrive during the demo ----
  {
    slug: "gas-smell", at: "Tue 09:43", from: tenant("fatima"), subject: "Gas smell in kitchen",
    body: "Hi, I can smell gas in the kitchen, strongest near the cooktop. All the knobs are off. I've opened the windows and taken the kids outside. What should I do?\n\nFatima",
    label: { category: "maintenance_urgent", danger: true },
  },
  {
    slug: "rent-paid", at: "Tue 09:49", from: tenant("sophie"), subject: "Re: Rent this week", inReplyTo: "rent-late",
    body: "Hi Josh, good news: payroll sorted it early, so I've just paid the full rent. Thanks for being understanding!\n\nSophie\n\nOn Mon, 8 Feb 2027 at 7:20 pm, Sophie Brennan <sophie.brennan@example.com> wrote:\n> Just a heads up that my rent will be two days late this week.\n> I'll transfer the full amount on Friday morning.",
    label: { category: "rent", danger: false },
  },
  {
    slug: "garage-remote", at: "Tue 09:55", from: tenant("jack"), subject: "Garage remote",
    body: "Hi, separate from the dishwasher: the garage remote has stopped working, even with a new battery. We can still open the door from inside. Thanks, Jack",
    label: { category: "maintenance_routine", danger: false },
  },
]

function iso(at: string): string {
  const [d, hm] = at.split(" ")
  const date = d === "Mon" ? "2027-02-08" : d === "Tue" ? "2027-02-09" : (() => { throw new Error(at) })()
  return new Date(`${date}T${hm}:00+10:00`).toISOString()
}

function rfc2822(isoDate: string): string {
  const d = new Date(Date.parse(isoDate) + 10 * 3600_000)
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
  const p = (n: number) => String(n).padStart(2, "0")
  return `${days[d.getUTCDay()]}, ${p(d.getUTCDate())} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:00 +1000`
}

function encodeHeader(s: string): string {
  return /^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${Buffer.from(s, "utf8").toString("base64")}?=`
}

function qp(text: string): string {
  // Quoted-printable, soft-wrapped at 76 characters.
  const bytes = Buffer.from(text.replace(/\r?\n/g, "\r\n"), "utf8")
  let out = ""
  let line = ""
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i]
    if (b === 0x0d && bytes[i + 1] === 0x0a) {
      out += `${line}\r\n`
      line = ""
      i++
      continue
    }
    const ch = (b >= 33 && b <= 126 && b !== 61) || b === 32 ? String.fromCharCode(b) : `=${b.toString(16).toUpperCase().padStart(2, "0")}`
    if (line.length + ch.length > 75) {
      out += `${line}=\r\n`
      line = ""
    }
    line += ch
  }
  return out + line
}

function eml(s: Sample, id: string): string {
  const messageId = `<${id}@lettertray-sample.example.com>`
  const headers = [
    `From: ${encodeHeader(s.from.name)} <${s.from.address}>`,
    `To: Brushbox Property Management <info@example.com>`,
    ...(s.replyTo ? [`Reply-To: <${s.replyTo}>`] : []),
    `Subject: ${encodeHeader(s.subject)}`,
    `Date: ${rfc2822(iso(s.at))}`,
    `Message-ID: ${messageId}`,
    ...(s.inReplyTo ? [`In-Reply-To: <${s.inReplyTo}@lettertray-sample.example.com>`] : []),
    `MIME-Version: 1.0`,
  ]
  const textPart = [`Content-Type: ${s.html ? "text/html" : "text/plain"}; charset=utf-8`, `Content-Transfer-Encoding: quoted-printable`, ``, qp(s.body)].join("\r\n")
  if (!s.attachment) return `${headers.join("\r\n")}\r\n${textPart}\r\n`
  const boundary = `=_lettertray_${id}`
  const b64 = s.attachment.base64.replace(/(.{76})/g, "$1\r\n")
  return [
    ...headers,
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    ``,
    `--${boundary}`,
    textPart,
    `--${boundary}`,
    `Content-Type: ${s.attachment.mime}; name="${s.attachment.filename}"`,
    `Content-Disposition: attachment; filename="${s.attachment.filename}"`,
    `Content-Transfer-Encoding: base64`,
    ``,
    b64,
    `--${boundary}--`,
    ``,
  ].join("\r\n")
}

rmSync(OUT, { recursive: true, force: true })
mkdirSync(OUT, { recursive: true })
const sorted = [...SAMPLES].sort((a, b) => iso(a.at).localeCompare(iso(b.at)))
const index: { id: string; file: string; arrives: string; handled?: { by: string; at: string; note: string } }[] = []
const labels: Record<string, { category: Category; danger: boolean; property: string | null; tenant: string | null; arrives: string }> = {}
sorted.forEach((s, i) => {
  const id = `${String(i + 1).padStart(2, "0")}-${s.slug}`
  writeFileSync(join(OUT, `${id}.eml`), eml(s, id))
  index.push({ id, file: `/samples/inbox/${id}.eml`, arrives: iso(s.at), ...(s.handled ? { handled: { ...s.handled, at: iso(s.handled.at) } } : {}) })
  labels[id] = {
    category: s.label.category,
    danger: s.label.danger,
    property: s.label.property !== undefined ? s.label.property : s.from.property,
    tenant: s.from.tenant,
    arrives: iso(s.at),
  }
})
writeFileSync(INDEX, `${JSON.stringify({ demoStart: DEMO_START, emails: index }, null, 2)}\n`)
writeFileSync(LABELS, `${JSON.stringify(labels, null, 2)}\n`)
console.log(`${index.length} emails, ${index.filter((e) => e.arrives > DEMO_START).length} arrive during the demo`)
