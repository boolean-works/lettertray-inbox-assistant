import type { Emergency, RuleHit } from "./types"

/**
 * Emergency detection: plain rules, run before any AI, so an emergency never depends on a model.
 *
 * "danger" rules (gas, flooding, no power or an electrical danger, an insecure home, fire, structural damage, someone
 * stuck in a lift) escalate at once. "urgent" rules are the other emergency repairs listed in s 214 of the Residential
 * Tenancies and Rooming Accommodation Act 2008 (Qld): no hot water, a blocked or broken toilet, a serious roof leak and
 * so on. They get the urgent queue but don't page anyone.
 *
 * A match is switched off, but still shown to the person reading the email, when it is negated in the same clause
 * ("there's no smell of gas") or reported as fixed ("the power went off but it's back on now"). Hedges don't count as
 * negations: "I'm not sure, but I think I smell gas" still escalates.
 */

export interface Rule {
  id: string
  label: string
  tier: "danger" | "urgent"
  /** The s 214 item this falls under, in plain words. */
  act: string
  patterns: RegExp[]
  /** The sentence must also mention one of these (stops "flooded with emails"). */
  context?: RegExp
  /** Phrases that cancel a match covering the same words ("fire alarm", "flooded with emails"). Not shown. */
  exclude?: RegExp[]
  /** If the sentence mentions one of these at all, the rule doesn't apply to it ("the dishwasher door won't latch"). */
  skipIf?: RegExp
}

const PLACES =
  /\b(bathroom|kitchen|laundry|floors?|unit|house|garage|carpets?|bedrooms?|ceiling|rooms?|apartment|townhouse|downstairs|upstairs|inside|water|everywhere|hallway|lounge|living room|toilet|ensuite|car ?park|basement|yard)\b/

export const RULES: Rule[] = [
  // ---- danger: escalate at once ----
  {
    id: "gas",
    label: "Gas leak",
    tier: "danger",
    act: "a gas leak",
    patterns: [
      /\b(smell|smells|smelling|smelt|smelled|stink|stinks|stinking|reek|reeks|reeking) (of|like) gas\b/,
      /\bgas (leak|leaks|leaking|smell|smells|odou?r|is leaking|escaping|hissing)\b/,
      /\bleak(ing|s)? (of )?gas\b/,
      /\b(can|could) smell gas\b/,
      /\bsmell(ing)? gas\b/,
    ],
  },
  {
    id: "water",
    label: "Burst pipe or flooding",
    tier: "danger",
    act: "a burst water service",
    patterns: [
      /\bburst (water )?(pipe|main|hose|line|flexi ?hose|tap)s?\b/,
      /\b(pipe|hose|main) (has |is |just )?(burst|split|bursting|blown)\b/,
      /\bwater (is )?(pouring|gushing|spraying|streaming|flooding|bursting|spurting) (in|into|through|out|out of|down|from|everywhere|all over)\b/,
      /\bwater (is )?everywhere\b/,
      /\b(raw )?sewage (is )?(coming|overflowing|backing|bubbling|leaking|everywhere|all over)\b/,
    ],
  },
  {
    id: "flood",
    label: "Burst pipe or flooding",
    tier: "danger",
    act: "flooding or serious flood damage",
    patterns: [/\bflood(ed|ing|s)?\b/, /\bunder water\b|\bunderwater\b/],
    context: PLACES,
    exclude: [
      /\bflood(ed|ing)? (us |me |them |you |the office |our inbox |my inbox |your inbox |the inbox )?with (emails?|notices|messages|calls|requests|letters|texts|paperwork|spam)\b/,
      /\bflood (zone|map|maps|insurance|overlay|report|search|levy|plain|history|certificate)\b/,
      /\bflood(ed|ing)? (the )?market\b/,
    ],
  },
  {
    id: "electric",
    label: "No power or electrical danger",
    tier: "danger",
    act: "a dangerous electrical fault, or the electricity supply failing",
    patterns: [
      /\bno (power|electricity)\b(?! (bill|bills|point|points|outlet|outlets|issues?|problems?|company|plan))/,
      /\b(power|electricity)( is| has| went| has gone| keeps going| just went| has been)? (completely |totally |just |all )?(out|gone|cut|down)\b/,
      /\b(power|electricity) (is |has been |went |has gone )(completely |totally )?off\b/,
      /\blost (all )?(power|electricity)\b/,
      /\b(blackout|power outage|power cut|outage)\b/,
      /\b(don't|do not|haven't|have no|without) (have )?(any )?(power|electricity)\b/,
      /\bspark(s|ing|ed|y)\b/,
      /\b(burning|melting|scorched|electrical) (smell|plastic smell|plastic)\b/,
      /\bsmell(s|ing)? (of|like) (burning|melting) plastic\b/,
      /\b(electric(al)? shock|got a shock|getting shocks|gave me a shock|shocked me|zapped me|tingles?)\b/,
      /\bexposed (live )?wir(es|ing)\b/,
      /\bwater (is )?(dripping|leaking|coming|pouring|running) (through|from|out of|into|onto|down) (the )?(light|lights|downlights?|light fittings?|power ?points?|switch(es|board)?|fuse ?box|meter ?box)\b/,
    ],
    exclude: [
      /\b(turn|turned|turning|switch|switched|switching) (the |all the )?(power|electricity) (back )?(off|on)\b/,
      /\bpower (bill|bills|plan|company|account|usage)\b/,
      /\boutage (map|notice|planned)\b|\bplanned (outage|power outage)\b/,
      /\bsparkl(ing|ed|y|e)\b/,
    ],
  },
  {
    id: "security",
    label: "Home not secure",
    tier: "danger",
    act: "a fault or damage that makes the premises insecure",
    patterns: [
      /\b(broke|broken|been broken|break) into\b/,
      /\bbreak[- ]?in\b/,
      /\bbroke in\b(?! half)/,
      /\b(can't|cannot|can not|won't|unable to|doesn't|does not|will not) (lock|latch|be locked|secure|shut)\b/,
      /\b(lock|deadlock|door lock|front lock|back lock|deadbolt) (is |has |was )?(broken|busted|jammed|snapped|smashed|stuck|failed|gone|ripped)\b/,
      /\b(window|glass door|sliding door|front door|back door|door) (is |was |got |has been )?(smashed|shattered|kicked in|forced( open)?|jemmied|pried open)\b/,
      /\b(glass|pane|glass panel)( is| was| got| has been)? (smashed|shattered|cracked right through)\b/,
      /\bintruders?\b/,
      /\b(someone|somebody) (tried to get in|got in|was in the|has been in the|broke)\b/,
      /\bkeys? (were |was |got |have been )?stolen\b|\bstolen keys?\b/,
    ],
    context:
      /\b(door|doors|window|windows|gate|garage|lock|locks|deadlock|deadbolt|unit|house|apartment|townhouse|place|home|keys?|intruders?|break[- ]?in|broke|broken into|someone|somebody)\b/,
    skipIf: /\b(dishwasher|oven|fridge|freezer|cupboard|wardrobe|cabinet|drawer|microwave|washing machine|dryer|shower screen|letterbox|mailbox|my car|the car|bike shed)\b/,
  },
  {
    id: "fire",
    label: "Fire or smoke",
    tier: "danger",
    act: "serious fire damage",
    patterns: [
      /\b(a|the|small|kitchen|electrical|house|grease) fire\b/,
      /\bfire (brigade|truck|trucks|engine|fighters?|department|crew)\b/,
      /\b(on|caught|catch|catching) fire\b/,
      /\bsmoke (is )?(coming|pouring|billowing|filling|everywhere)\b/,
      /\b(full of|filled with|filling with) smoke\b/,
      /\bflames?\b/,
      /\bsmell(s|ing)? (of|like) (burning|smoke)\b/,
    ],
    exclude: [
      /\bfire ?(alarms?|extinguishers?|blankets?|places?|pits?|doors?|escapes?|safety|hazard|ants?|danger rating|season|ban|drill|compliance|sprinklers?)\b/,
      /\bflame trees?\b/,
      /\bsmoke alarms?\b/,
    ],
    skipIf: /\b(bbq|barbecue|candles?|incense|bushfire smoke|hazard reduction burn)\b/,
  },
  {
    id: "structure",
    label: "Storm or structural damage",
    tier: "danger",
    act: "serious storm, fire or impact damage",
    patterns: [
      /\b(tree|branch|limb)( has| just)? (fallen|fell|come down|came down|crashed|landed|smashed|gone) (on|onto|through|into)\b/,
      /\b(tree|branch) (is )?(through|on|in) (the |our |my )?(roof|window|ceiling|bedroom|house|unit|lounge)\b/,
      /\b(roof|ceiling)( has| is| just)? (collapsed|caved in|caving in|collapsing|blown off|torn off|ripped off|come down|fallen in|fell in)\b/,
      /\bceiling (is )?(bulging|sagging|bowing)\b/,
      /\b(car|vehicle|truck|ute|van) (has )?(crashed|ran|drove|smashed|reversed) (in)?to (the |our |my )?(house|unit|wall|front|garage|building|townhouse|apartment)\b/,
    ],
  },
  {
    id: "lift-entrapment",
    label: "Someone stuck in a lift",
    tier: "danger",
    act: "a serious fault in a lift",
    patterns: [/\b(stuck|trapped) in (the |a )?lift\b/, /\blift\b[^.!?\n]{0,40}\b(stuck|trapped) (inside|between floors)\b/],
  },

  // ---- urgent: emergency repairs under s 214 that aren't a danger right now ----
  {
    id: "hot-water",
    label: "No hot water",
    tier: "urgent",
    act: "the hot water service failing",
    patterns: [
      /\bno hot water\b/,
      /\bhot water( system| unit| service| heater| tank)?( is| has| has been| keeps)? (broken|not working|stopped( working)?|died|dead|gone|out|failed|packed (it )?in|cut out|cutting out|isn't working|not heating|cold|leaking|playing up)\b/,
      /\b(cold|freezing) showers?\b/,
      /\bpilot light (keeps )?(going|goes|went|has gone) out\b/,
      /\bwater (won't|doesn't|will not|isn't) (heat|get hot|warm up)\b/,
      /\bno (hot|warm) (showers?|water)\b/,
    ],
  },
  {
    id: "toilet",
    label: "Blocked or broken toilet",
    tier: "urgent",
    act: "a blocked or broken toilet system",
    patterns: [
      /\b(toilet|loo|lavatory|dunny)s?( is| has| has been| keeps)? (completely |totally )?(blocked|broken|overflowing|clogged|backed up|backing up|won't flush|not flushing|doesn't flush|isn't flushing|stopped flushing|running constantly)\b/,
      /\bblocked (toilet|loo|lavatory)\b/,
      /\b(toilet|loo) (won't|will not|doesn't|does not) (flush|stop running)\b/,
    ],
  },
  {
    id: "roof-leak",
    label: "Serious roof leak",
    tier: "urgent",
    act: "a serious roof leak",
    patterns: [
      /\broof (is |has started |started )?leak(ing|s)?\b/,
      /\b(leak|leaking|water) (in|through|from|out of) (the )?(roof|ceiling)\b/,
      /\bceiling (is |has started )?(leaking|dripping)\b/,
      /\bwater (is )?(dripping|leaking|coming) (through|from|in|out of) (the )?(ceiling|roof)\b/,
    ],
  },
  {
    id: "water-supply",
    label: "No water supply",
    tier: "urgent",
    act: "the water supply failing",
    patterns: [/\bno (running )?water\b(?! pressure)/, /\bwater (supply )?(has been |is |has )?(cut off|turned off|stopped|off)\b/, /\btaps? (are |is )?(dry|not running)\b/],
    exclude: [/\b(turn|turned|turning|switch|switched) (the )?water (back )?(off|on)\b/, /\bwater off at the mains?\b/, /\bno hot water\b/],
  },
  {
    id: "cooking",
    label: "Stove or oven not working",
    tier: "urgent",
    act: "the cooking appliance failing",
    patterns: [
      /\b(stove|oven|cooktop|hotplates?|hot plates?|burners?)( top)?( is| are| has| has been)? (completely |totally )?(dead|broken|not working|won't (turn on|heat( up)?|light|work)|stopped working|isn't working|aren't working|doesn't work|don't work|not heating|tripping|blew up)\b/,
      /\bno (stove|oven|cooktop)\b/,
    ],
  },
  {
    id: "supply",
    label: "Gas supply off",
    tier: "urgent",
    act: "the gas supply failing",
    patterns: [/\bno gas\b(?! (leak|smell|bill))/, /\bgas (supply )?(is |has been |was )?(off|disconnected|cut off)\b/],
  },
  {
    id: "electrical-fault",
    label: "Electrical fault",
    tier: "urgent",
    act: "a dangerous electrical fault",
    patterns: [/\bsafety switch(es)? (keeps |is |has |keep )?(tripping|trips|tripped|tripping out|going off)\b/, /\b(rcd|circuit breaker|breaker) (keeps )?(tripping|trips)\b/],
  },
  {
    id: "lift",
    label: "Lift not working",
    tier: "urgent",
    act: "a serious fault in a lift or common area",
    patterns: [/\blifts?( is| are| has| has been)? (broken|out of order|not working|stopped working|down|out|dead)\b/],
  },
  {
    id: "injury-risk",
    label: "Could injure someone",
    tier: "urgent",
    act: "a fault likely to injure a person",
    patterns: [
      /\b(stairs|staircase|steps|balcony|railing|railings|balustrade|deck|handrail)( is| are| has| have)? (broken|collapsed|loose|unsafe|rotten|rotting|cracked|wobbly|giving way|coming away)\b/,
      /\b(unsafe|dangerous|a hazard)\b/,
      /\b(someone|somebody|a kid|the kids|my kids|the children) (could|will|might) (get hurt|be hurt|fall|get injured)\b/,
    ],
  },
  {
    id: "smoke-alarm",
    label: "Smoke alarm fault",
    tier: "urgent",
    act: "a fault that makes the premises unsafe (the RTA lists smoke alarms here)",
    patterns: [
      /\bsmoke (alarm|detector)s?( is| are| has| keeps| keep| has been| started)? (beeping|chirping|chirp|beep|not working|faulty|broken|missing|dead|going off for no reason)\b/,
      /\bsmoke (alarm|detector)s?\b[^.!?]{0,40}\b(beeping|chirping|beeps|chirps|isn't working|not working|faulty|keeps going off)\b/,
    ],
  },
  {
    id: "storm",
    label: "Storm damage",
    tier: "urgent",
    act: "serious storm damage",
    patterns: [/\bstorm damage\b/, /\b(the )?storm (last night |yesterday |overnight )?(damaged|broke|took|ripped|tore|blew|smashed)\b/],
  },
]

const NEGATORS = /^(no|not|never|without|isn't|aren't|wasn't|weren't|don't|doesn't|didn't|can't|cannot|couldn't|nothing|nobody|none|neither|nor)$/
const HEDGE_AFTER = /^(sure|certain|positive|100%|confident|think|know|believe|reckon)$/
const BOUNDARY = /^(and|but|so|because|although|though|however|then|also|plus|or|which|while|whereas|except)$/
const RESOLVED = /\b(back on|is back|came back|come back|came on again|fixed (itself|now|it)|sorted (now|itself)|all good now|resolved|is fine now|working again|no longer)\b/

export function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u2018\u2019\u02bc`]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\s+/g, " ")
}

function sentenceAround(text: string, index: number, length: number): { start: number; end: number } {
  let start = index
  while (start > 0 && !/[.!?\n]/.test(text[start - 1])) start--
  let end = index + length
  while (end < text.length && !/[.!?\n]/.test(text[end])) end++
  return { start, end }
}

/** True if the words just before the match, in the same clause, negate it. */
export function isNegated(text: string, index: number): boolean {
  const { start } = sentenceAround(text, index, 0)
  const before = text.slice(start, index).replace(/[,;:()"]/g, " , ")
  const words = before.split(/\s+/).filter(Boolean)
  const clause: string[] = []
  for (let i = words.length - 1; i >= 0 && clause.length < 4; i--) {
    const w = words[i].replace(/[^a-z0-9'%]/g, "")
    if (words[i] === "," || BOUNDARY.test(w)) break
    if (w) clause.unshift(w)
  }
  for (let i = 0; i < clause.length; i++) {
    if (NEGATORS.test(clause[i]) && !(clause[i + 1] && HEDGE_AFTER.test(clause[i + 1]))) return true
  }
  return false
}

function isResolved(text: string, index: number, length: number): boolean {
  const { end } = sentenceAround(text, index, length)
  const after = text.slice(index + length, Math.min(text.length, Math.max(end, index + length) + 80))
  return RESOLVED.test(after)
}

export function detect(subject: string, body: string): Emergency {
  const text = normalise(`${subject}\n${body}`.replace(/\n/g, " .\n "))
  const hits: RuleHit[] = []
  for (const rule of RULES) {
    const found: RuleHit[] = []
    for (const pattern of rule.patterns) {
      const re = new RegExp(pattern.source, "g")
      for (let m = re.exec(text); m; m = re.exec(text)) {
        const { start, end } = sentenceAround(text, m.index, m[0].length)
        const sentence = text.slice(start, end)
        if (rule.skipIf?.test(sentence)) continue
        if (rule.exclude?.some((x) => overlaps(sentence, x, m.index - start, m[0].length))) continue
        if (rule.context && !rule.context.test(sentence)) continue
        const suppressed = isNegated(text, m.index) ? "negated" : isResolved(text, m.index, m[0].length) ? "resolved" : null
        found.push({ rule: rule.id, label: rule.label, tier: rule.tier, match: m[0], index: m.index, suppressed })
      }
    }
    // One hit per rule: the first live one, or the first suppressed one if none is live.
    const live = found.filter((h) => !h.suppressed).sort((a, b) => a.index - b.index)
    const pick = live[0] ?? found.sort((a, b) => a.index - b.index)[0]
    if (pick) hits.push(pick)
  }
  const live = hits.filter((h) => !h.suppressed)
  return {
    escalate: live.some((h) => h.tier === "danger"),
    emergencyRepair: live.length > 0,
    hits: hits.sort((a, b) => (a.suppressed ? 1 : 0) - (b.suppressed ? 1 : 0) || (a.tier === "danger" ? -1 : 1) - (b.tier === "danger" ? -1 : 1)),
    aiFlag: null,
  }
}

/**
 * Does the exclusion cover the same words as the match? "Smoke alarm" excludes "smoke" in "the smoke alarm is beeping",
 * but not "flames" in "flames from the oven, and the smoke alarm went off".
 */
function overlaps(sentence: string, exclude: RegExp, at: number, length: number): boolean {
  const re = new RegExp(exclude.source, "g")
  for (let m = re.exec(sentence); m; m = re.exec(sentence)) {
    if (m.index < at + length && at < m.index + m[0].length) return true
    if (m[0].length === 0) re.lastIndex++
  }
  return false
}

/** Where a hit sits in the original (un-normalised) text, for highlighting. Best effort: same words, any case. */
export function locate(original: string, match: string): { start: number; end: number } | null {
  const words = match.split(" ").map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/'/g, "['\u2019]"))
  const re = new RegExp(words.join("\\s+"), "i")
  const m = re.exec(original)
  return m ? { start: m.index, end: m.index + m[0].length } : null
}
