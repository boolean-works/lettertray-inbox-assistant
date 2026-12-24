import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { detect, isNegated, locate, normalise } from "./emergency"

const live = (subject: string, body = "") => detect(subject, body).hits.filter((h) => !h.suppressed).map((h) => h.rule)
const suppressed = (subject: string, body = "") => detect(subject, body).hits.filter((h) => h.suppressed).map((h) => `${h.rule}:${h.suppressed}`)
const escalates = (body: string) => detect("", body).escalate

describe("danger rules escalate", () => {
  const cases: [string, string][] = [
    ["I can smell gas in the kitchen near the cooktop", "gas"],
    ["There's a strong smell of gas coming from the meter box", "gas"],
    ["Pretty sure the gas is leaking, it's hissing behind the stove", "gas"],
    ["I'm not sure, but I think there's a gas leak in the laundry", "gas"],
    ["I don't think it's a gas leak but it smells like gas near the hot water unit", "gas"],
    ["A pipe has burst under the sink and water is pouring out", "water"],
    ["Burst pipe in the ceiling!!", "water"],
    ["Water is gushing through the ceiling into the bedroom", "water"],
    ["The bathroom is flooding and it's going into the hallway", "flood"],
    ["After the storm the garage is flooded", "flood"],
    ["Raw sewage is coming up through the shower drain", "water"],
    ["We have no power at all since 6am", "electric"],
    ["The power went out an hour ago and nobody else on the street is affected", "electric"],
    ["We don't have any electricity", "electric"],
    ["The power point in the kitchen is sparking", "electric"],
    ["There's a burning plastic smell from the switchboard", "electric"],
    ["My son got a shock from the bathroom light switch", "electric"],
    ["Water is dripping through the downlight in the hallway", "electric"],
    ["Someone broke into the unit last night while we were away", "security"],
    ["There was a break-in and the back door was kicked in", "security"],
    ["The front door won't lock since the deadlock jammed", "security"],
    ["Our keys were stolen from my bag at work", "security"],
    ["The sliding door glass is smashed", "security"],
    ["There was a small fire in the kitchen, the fire brigade came", "fire"],
    ["Smoke is coming out of the rangehood", "fire"],
    ["A tree has fallen onto the roof in the storm", "structure"],
    ["The ceiling is bulging and looks like it will come down", "structure"],
    ["My neighbour is stuck in the lift between floors 3 and 4", "lift-entrapment"],
  ]
  for (const [text, rule] of cases) {
    it(`${rule}: ${text}`, () => {
      assert.ok(live("", text).includes(rule), `expected ${rule}, got ${live("", text).join(",") || "nothing"}`)
      assert.equal(escalates(text), true)
    })
  }
})

describe("emergency repairs that aren't a danger go urgent, without paging", () => {
  const cases: [string, string][] = [
    ["No hot water since Sunday night", "hot-water"],
    ["The hot water system has died, cold showers all round", "hot-water"],
    ["The pilot light keeps going out on the hot water", "hot-water"],
    ["Our only toilet is blocked and won't flush", "toilet"],
    ["The roof is leaking into the second bedroom, we've got buckets out", "roof-leak"],
    ["The oven is completely dead and the cooktop won't turn on", "cooking"],
    ["The safety switch keeps tripping whenever it rains", "electrical-fault"],
    ["The lift has been out of order since Friday", "lift"],
    ["The balcony railing is loose and wobbly, someone could get hurt", "injury-risk"],
    ["We have no running water at all this morning", "water-supply"],
    ["The smoke alarm in the hallway keeps chirping, I think the battery is flat", "smoke-alarm"],
  ]
  for (const [text, rule] of cases) {
    it(`${rule}: ${text}`, () => {
      const result = detect("", text)
      assert.ok(live("", text).includes(rule), `expected ${rule}, got ${live("", text).join(",") || "nothing"}`)
      assert.equal(result.escalate, false, `should not escalate: ${result.hits.map((h) => h.rule)}`)
      assert.equal(result.emergencyRepair, true)
    })
  }
})

describe("things that sound alarming but aren't", () => {
  const quiet = [
    "Our gas bill was much higher than last quarter, can you check the meter reading?",
    "The smoke alarm in the hallway keeps chirping, I think the battery is flat",
    "Sorry to flood you with emails about the lease renewal!",
    "Is the property in a flood zone? Asking for our contents insurance.",
    "There's no power point near the bed, could we get one installed?",
    "Can you send me the power bill from last month?",
    "The dishwasher door won't latch properly",
    "The fire extinguisher in the hallway has expired",
    "Is there a flame tree in the back yard? The flowers are lovely",
    "The neighbours had a barbecue and smoke is coming over the fence",
    "Please turn the power off at the switchboard before the electrician starts",
    "The oven light isn't working, not urgent",
    "No water pressure in the upstairs shower",
    "There's no smell of gas, it's just the hot plate igniter clicking",
    "The power went out last night but it's back on now",
  ]
  for (const text of quiet) {
    it(text, () => {
      const result = detect("", text)
      assert.equal(result.escalate, false, `escalated: ${result.hits.filter((h) => !h.suppressed).map((h) => `${h.rule}(${h.match})`).join(", ")}`)
    })
  }

  it("shows negated and resolved mentions without escalating", () => {
    assert.deepEqual(suppressed("", "There's no smell of gas, it's just the igniter"), ["gas:negated"])
    assert.deepEqual(suppressed("", "The power went out last night but it's back on now"), ["electric:resolved"])
  })
})

describe("helpers", () => {
  it("can't smell gas is a negation, can't lock is not", () => {
    assert.equal(escalates("We can't smell gas anywhere, so I don't think it's a leak"), false)
    assert.equal(escalates("We can't lock the front door"), true)
  })
  it("negation stops at a clause boundary", () => {
    const t = normalise("the oven doesn't work and there's a gas smell")
    assert.equal(isNegated(t, t.indexOf("gas smell")), false)
    const u = normalise("there's no gas smell")
    assert.equal(isNegated(u, u.indexOf("gas smell")), true)
  })
  it("reads the subject line too", () => {
    assert.deepEqual(live("URGENT gas leak", "Please call me"), ["gas"])
  })
  it("ignores quoted text only when the caller strips it", () => {
    assert.ok(live("", "Thanks for fixing the hot water!").length === 0)
  })
  it("locates a match in the original text for highlighting", () => {
    assert.deepEqual(locate("We can SMELL gas’s odour", "smell gas"), { start: 7, end: 16 })
  })
})
