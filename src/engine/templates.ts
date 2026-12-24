import { AGENCY, REPAIRERS, STAFF, findOwnerByEmail, findTenantByEmail, propertyById, type StaffId } from "@/content/agency"
import { quoteFrom, verifyCitation } from "./citations"
import { checkDraft } from "./draft-check"
import { normalise } from "./emergency"
import type { Category, Citation, Draft, Email, Emergency, Extracted, Route } from "./types"

/**
 * Template replies: the draft when the AI is off. Each one cites the sections of the agency's policy it relies on,
 * inline as "(policy 2.3)" so the tenant can look it up, and with the exact supporting words for the person checking
 * it. A person reads, edits and sends every draft; nothing here sends anything.
 */

const REPAIRER = Object.fromEntries(REPAIRERS.map((r) => [r.trade, r])) as Record<string, (typeof REPAIRERS)[number]>
const PLUMBER = REPAIRER["Plumbing and gas"]
const ELECTRICIAN = REPAIRER["Electrical"]
const LOCKSMITH = REPAIRER["Locks and security"]
const ROOFER = REPAIRER["Roofing and storm damage"]
const APPLIANCES = REPAIRER["Appliances"]

const RULE_REPAIRER: Record<string, (typeof REPAIRERS)[number] | null> = {
  gas: PLUMBER, water: PLUMBER, flood: PLUMBER, electric: ELECTRICIAN, security: LOCKSMITH, fire: null, structure: ROOFER, "lift-entrapment": null,
  "hot-water": PLUMBER, toilet: PLUMBER, "roof-leak": ROOFER, "water-supply": PLUMBER, cooking: APPLIANCES, supply: PLUMBER,
  "electrical-fault": ELECTRICIAN, lift: null, "injury-risk": null, storm: ROOFER, "smoke-alarm": ELECTRICIAN,
}

const RULE_TOPIC: Record<string, string> = {
  gas: "the gas smell", water: "the water coming in", flood: "the flooding", electric: "the electrical problem", security: "the door and locks",
  fire: "the fire", structure: "the damage", "lift-entrapment": "the lift", "hot-water": "the hot water", toilet: "the toilet",
  "roof-leak": "the roof leak", "water-supply": "the water supply", cooking: "the stove and oven", supply: "the gas supply",
  "electrical-fault": "the safety switch", lift: "the lift", "injury-risk": "the safety problem", storm: "the storm damage", "smoke-alarm": "the smoke alarm",
}

const OBJECTS: [RegExp, string][] = [
  [/\b(aircon|air ?con|air conditioner|air conditioning|split system)\b/, "the air conditioner"],
  [/\bdishwasher\b/, "the dishwasher"],
  [/\bgarage remote\b|\bremote\b/, "the garage remote"],
  [/\bblinds?\b/, "the blind"],
  [/\btaps?\b/, "the tap"],
  [/\bfence\b/, "the fence"],
  [/\bdoor handle|handle\b/, "the door handle"],
  [/\bgas hot water|hot water system\b/, "the hot water system"],
  [/\b(light|globe|downlight)s?\b/, "the light"],
  [/\b(mould|mold)\b/, "the mould"],
  [/\boven light\b/, "the oven light"],
]

export interface TemplateContext {
  email: Email
  category: Category
  emergency: Emergency
  extracted: Extracted
  route: Route
}

interface Built {
  body: string
  cites: { section: string; start: string }[]
}

export function templateDraft(ctx: TemplateContext): Draft | null {
  if (ctx.category === "spam") return null
  const built = build(ctx)
  const citations: Citation[] = built.cites.map((c) => verifyCitation(c.section, quoteFrom(c.section, c.start, 40).replace(/…$/, "")))
  const tenant = findTenantByEmail(ctx.email.from.address)
  const coTenants = tenant ? tenant.property.tenants.map((t) => t.name) : []
  return {
    body: built.body,
    citations,
    source: "template",
    flags: checkDraft(built.body, { email: ctx.email.from.address, mobile: tenant?.tenant.mobile, names: coTenants }),
    note: null,
  }
}

function firstName(ctx: TemplateContext): string | null {
  if (ctx.extracted.tenant) return ctx.extracted.tenant.name.split(" ")[0]
  const owners = findOwnerByEmail(ctx.email.from.address)
  if (owners.length) return owners[0].owner.name.split(" ")[0]
  const n = ctx.email.from.name.trim()
  if (!n || /support|team|desk|info|admin|from |co\b|pty|ltd/i.test(n)) return null
  return n.split(/\s+/)[0]
}

function signature(who: StaffId): string {
  return who === "desk" ? `The Brushbox team\n${AGENCY.name}\n${AGENCY.phone}` : `${STAFF[who].name.split(" ")[0]}\n${AGENCY.name}\n${AGENCY.phone}`
}

function topicFor(ctx: TemplateContext, text: string): string {
  const hit = ctx.emergency.hits.find((h) => !h.suppressed)
  if (hit) return RULE_TOPIC[hit.rule] ?? "this"
  for (const [re, name] of OBJECTS) if (re.test(text)) return name
  return "the repair"
}

const DAY = /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|next week)\b/

function build(ctx: TemplateContext): Built {
  const text = normalise(`${ctx.email.subject} ${ctx.email.text}`)
  const name = firstName(ctx)
  const hi = name ? `Hi ${name},` : "Hi,"
  const who = ctx.route.assignee
  const whoName = who === "desk" ? "our team" : STAFF[who].name.split(" ")[0]
  const sig = signature(who)
  const hit = ctx.emergency.hits.find((h) => !h.suppressed)
  const repairer = hit ? RULE_REPAIRER[hit.rule] : null
  const isOwner = ctx.extracted.matchedBy === "owner"
  const property = propertyById(ctx.extracted.property?.id)

  if (ctx.emergency.escalate && hit) {
    const first: Record<string, string> = {
      gas: "Please keep everyone outside and away from the area. If it is safe to do so, turn off the gas supply. If you can still smell gas after turning it off, call 000 now (policy 2.1). Your gas supplier's emergency number is in the top right-hand corner of your gas bill.",
      water: "If it's safe, turn the water off at the mains and keep well away from any light fittings or power points near the water. If water is reaching anything electrical, or anyone is in danger, call 000 (policy 2.1).",
      flood: "If it's safe, turn the water off at the mains and keep well away from any light fittings or power points near the water. If water is reaching anything electrical, or anyone is in danger, call 000 (policy 2.1).",
      electric: "Please keep everyone away from the fitting or switchboard. If anyone has had a shock or tingle, or there are fallen powerlines, call 000 or Energex on 13 19 62 (policy 2.1). If the whole street has lost power, it's likely a network outage, which Energex reports on 13 62 62.",
      security: "If you think someone may still be there, or you don't feel safe, call 000 first (policy 2.1).",
      fire: "If there is any fire or smoke, get everyone out and call 000 (policy 2.1). Please don't go back inside until it's safe.",
      structure: "Please keep everyone away from the damaged area. If anyone is hurt or the building doesn't feel safe, call 000 (policy 2.1).",
      "lift-entrapment": "If someone is trapped in the lift, call 000 now (policy 2.1). We're also contacting the body corporate's lift contractor.",
    }
    const second = repairer
      ? `This is an emergency repair (policy 2.2), and we're calling ${repairer.name}, our nominated repairer, to attend. You can also call them directly on ${repairer.phone} at any time (policy 2.3).`
      : "This is an emergency repair (policy 2.2), and we're arranging help now."
    const body = `${hi}\n\nThanks for telling us straight away. ${first[hit.rule] ?? "If anyone is in danger, call 000 (policy 2.1)."}\n\n${second}\n\n${whoName} will call you shortly to check you're OK and confirm who is coming.\n\n${sig}`
    const cites = [{ section: "2.1", start: hit.rule === "gas" ? "If you can still smell gas" : hit.rule === "electric" ? "If you get a shock" : "If anyone is seriously injured" }, { section: "2.2", start: "Queensland law" }]
    if (repairer) cites.push({ section: "2.3", start: "Your tenancy agreement names our nominated repairers" })
    return { body, cites }
  }

  switch (ctx.category) {
    case "maintenance_urgent": {
      const topic = topicFor(ctx, text)
      if (hit?.rule === "smoke-alarm") {
        return {
          body: `${hi}\n\nThanks for letting us know about the smoke alarm, and for leaving it in place. A smoke alarm that isn't working properly is treated as an emergency repair (policy 2.5), so ${whoName} is arranging ${ELECTRICIAN.name} to check it and will confirm a time with you shortly.\n\n${sig}`,
          cites: [{ section: "2.5", start: "The Residential Tenancies Authority" }],
        }
      }
      if (hit?.rule === "lift") {
        return {
          body: `${hi}\n\nThanks for letting us know about the lift, and sorry for the trouble. A serious fault in a lift is an emergency repair under Queensland law (policy 2.2). ${whoName} is contacting the body corporate now to get a repair time and will update you once we have it.\n\n${sig}`,
          cites: [{ section: "2.2", start: "Queensland law" }],
        }
      }
      const callLine = repairer ? ` If it can't wait, you can call them directly on ${repairer.phone} (policy 2.3).` : ""
      return {
        body: `${hi}\n\nThanks for letting us know about ${topic}. This is an emergency repair under Queensland law (policy 2.2), so we're treating it as urgent. ${whoName} is arranging ${repairer ? repairer.name : "a tradesperson"} and will confirm a time with you shortly.${callLine}\n\n${sig}`,
        cites: [{ section: "2.2", start: "Queensland law" }, ...(repairer ? [{ section: "2.3", start: "Your tenancy agreement names our nominated repairers" }] : [])],
      }
    }
    case "maintenance_routine": {
      if (isOwner) {
        return { body: `${hi}\n\nThanks for confirming. ${whoName} will book the work and let you know once it's done.\n\n${sig}`, cites: [] }
      }
      const topic = topicFor(ctx, text)
      if (topic === "the air conditioner") {
        return {
          body: `${hi}\n\nThanks for letting us know about the air conditioner. It isn't on the emergency repairs list, but in this heat we treat it as a priority routine repair and aim to have it looked at within 2 business days (policy 3.4). ${whoName} will be in touch to arrange a time, and we'll give you at least 48 hours' notice before anyone comes in (policy 3.3).\n\n${sig}`,
          cites: [{ section: "3.4", start: "In hot weather" }, { section: "3.3", start: "We give at least 48 hours' notice" }],
        }
      }
      return {
        body: `${hi}\n\nThanks for letting us know about ${topic}. We've logged it as a routine repair, and ${whoName} will be in touch within 1 business day to arrange a tradesperson (policy 3.2). We'll give you at least 48 hours' notice before anyone comes in (policy 3.3).\n\n${sig}`,
        cites: [{ section: "3.2", start: "We acknowledge every routine repair" }, { section: "3.3", start: "We give at least 48 hours' notice" }],
      }
    }
    case "rent": {
      if (/\b(hardship|struggling|can't (afford|pay)|cannot (afford|pay)|payment plan|lost (my|his|her) job)\b/.test(text)) {
        return {
          body: `${hi}\n\nThank you for telling us. ${whoName} from accounts will call you to talk through a payment plan, and anything we agree will be confirmed in writing (policy 4.3).\n\n${sig}`,
          cites: [{ section: "4.3", start: "If you're in financial hardship" }],
        }
      }
      if (/\b(increase|going up|go up)\b/.test(text)) {
        return {
          body: `${hi}\n\nThanks for your email. Rent increases follow Queensland tenancy law, including how often rent can go up and how much notice you must get (policy 4.4). ${whoName} will check your notice and write back within 1 business day explaining how the new rent was set and the date of the last increase.\n\n${sig}`,
          cites: [{ section: "4.4", start: "Rent increases follow Queensland tenancy law" }, { section: "4.4", start: "If you have a question about a rent increase notice" }],
        }
      }
      if (/\b(direct debit|new account|changed banks|moved banks|bank details)\b/.test(text)) {
        return {
          body: `${hi}\n\nThanks for letting us know. To change the account, please send us a new direct debit form, and the change will apply from the first payment after we receive it (policy 4.1). ${whoName} will send you the form and a copy of your rent ledger so you can check it's up to date.\n\n${sig}`,
          cites: [{ section: "4.1", start: "To change the account" }, { section: "4.1", start: "You can ask for a copy of your rent ledger" }],
        }
      }
      if (/\b(late|delayed|behind|short)\b/.test(text)) {
        const d = DAY.exec(text)?.[1]
        const when = d ? ` We've noted that you'll pay ${d === "tomorrow" || d === "next week" ? d : `on ${d[0].toUpperCase()}${d.slice(1)}`}.` : ""
        return {
          body: `${hi}\n\nThanks for letting us know early, we appreciate it (policy 4.2).${when} If anything changes, just reply to this email.\n\n${sig}`,
          cites: [{ section: "4.2", start: "If you're going to be late with rent" }],
        }
      }
      if (/\b(paid|transferred|sent the rent)\b/.test(text)) {
        return { body: `${hi}\n\nThanks for letting us know. ${whoName} will check the payment has come through and update your ledger.\n\n${sig}`, cites: [] }
      }
      return {
        body: `${hi}\n\nThanks for your email. ${whoName} from our accounts team will look into this and reply within 1 business day (policy 1.3). You can ask for a copy of your rent ledger at any time (policy 4.1).\n\n${sig}`,
        cites: [{ section: "1.3", start: "reply to routine repairs, rent and lease questions" }, { section: "4.1", start: "You can ask for a copy of your rent ledger" }],
      }
    }
    case "lease": {
      if (/\b(break|breaking)\b/.test(text)) {
        return {
          body: `${hi}\n\nThanks for letting us know early. ${whoName} will explain the costs that may apply under your agreement and work with you to find a new tenant, and we'll confirm everything in writing (policy 5.3).\n\n${sig}`,
          cites: [{ section: "5.3", start: "If you need to leave before a fixed-term lease ends" }],
        }
      }
      if (/\b(bond|move out|moving out|vacate|vacating|not to renew)\b/.test(text)) {
        return {
          body: `${hi}\n\nThanks for letting us know. ${whoName} will confirm the notice period and the RTA form to use, and book your exit inspection (policy 5.2). Your bond is lodged with the RTA, and at the end of the tenancy we compare the exit and entry condition reports before lodging the refund request. We only ask for professional carpet cleaning if your agreement requires it, or if the carpets need it to go back to their condition at the start, allowing for fair wear and tear (policy 5.4).\n\n${sig}`,
          cites: [{ section: "5.2", start: "When you're ready to move out" }, { section: "5.4", start: "We only ask for professional carpet cleaning" }],
        }
      }
      if (/\b(renew|renewal|renewing|another 12 months|extend)\b/.test(text)) {
        return {
          body: `${hi}\n\nThanks for getting in touch about renewing. ${whoName} will check with the owner and come back to you about the renewal and the rent (policy 5.1).\n\n${sig}`,
          cites: [{ section: "5.1", start: "If you'd like to start earlier" }],
        }
      }
      if (/\b(pet|pets|cat|dog)\b/.test(text)) {
        return {
          body: `${hi}\n\nThanks for asking. Please reply with the type of pet and a short description, and ${whoName} will pass your request to the owner and reply in writing (policy 5.5).\n\n${sig}`,
          cites: [{ section: "5.5", start: "To ask for approval for a pet" }],
        }
      }
      if (/\b(apply|application|applying|viewed)\b/.test(text)) {
        const where = property ? ` for ${property.label}` : ""
        return {
          body: `${hi}\n\nThanks for your interest${where ? where.replace(' for ', ' in ') : ''}. Please apply using the application link on the listing, and we'll confirm when we've received it. For flooding, we'll share what we know about the property, and the council's flood information for the address is worth checking too (policy 5.6).\n\n${sig}`,
          cites: [{ section: "5.6", start: "To apply for a property you've viewed" }, { section: "5.6", start: "For questions about flooding" }],
        }
      }
      return { body: `${hi}\n\nThanks for your email. ${whoName} will reply within 1 business day (policy 1.3).\n\n${sig}`, cites: [{ section: "1.3", start: "reply to routine repairs, rent and lease questions" }] }
    }
    case "complaint": {
      const extra = /\b(neighbou?rs?|noise|noisy|loud music|parties)\b/.test(text)
        ? { line: " If the noise is coming from a neighbour, we'll contact them if they're our tenant, or pass it to the body corporate or their property manager if they're not. We can't share another tenant's details with you (policy 6.2).", cite: { section: "6.2", start: "If the problem is with a neighbour" } }
        : /\b(electrician|plumber|tradie|tradesperson|tradesman|contractor)\b/.test(text)
          ? { line: " We'll pass your feedback to the trade and keep a record of it when choosing who to send next time (policy 6.3).", cite: { section: "6.3", start: "We pass all feedback" } }
          : /\b(still waiting|weeks ago|nobody|no one|chased)\b/.test(text)
            ? { line: " We're sorry it has taken this long. Mia, our maintenance coordinator, will contact you to book the repair.", cite: null }
            : { line: "", cite: null }
      return {
        body: `${hi}\n\nThank you for raising this with us. Your complaint has gone to our principal, Hannah Corliss, and we'll give you a full response within 5 business days, telling you what we found and what we'll do (policy 6.1).${extra.line}\n\n${sig}`,
        cites: [{ section: "6.1", start: "We acknowledge it within 4 business hours" }, ...(extra.cite ? [extra.cite] : [])],
      }
    }
    default: {
      if (isOwner) return { body: `${hi}\n\nThanks for your email. ${whoName} will look into it and reply within 2 business days.\n\n${sig}`, cites: [] }
      return { body: `${hi}\n\nThanks for your email. ${whoName} will reply within 2 business days (policy 1.3).\n\n${sig}`, cites: [{ section: "1.3", start: "Other enquiries get a reply" }] }
    }
  }
}
