/**
 * Brushbox's tenant communication and repairs policy: the document every draft reply cites. It is sample content
 * written for this demo, not legal advice. Statements about Queensland law are limited to what we checked on official
 * sources on 24 Dec 2026 (listed in content/sources.ts); everything else is the sample agency's own practice.
 */
export interface Section {
  id: string
  title: string
  text: string
}

export interface Part {
  id: string
  title: string
  sections: Section[]
}

export const POLICY_TITLE = "Tenant communication and repairs policy"
export const POLICY_VERSION = "Version 3, February 2027 (sample)"

export const POLICY: Part[] = [
  {
    id: "1",
    title: "Contacting us",
    sections: [
      {
        id: "1.1",
        title: "Office hours",
        text: "Our office is open Monday to Friday, 8:30 am to 5:00 pm, except Queensland public holidays. Email info@example.com or call (07) 5550 0100. We read the shared inbox throughout business hours.",
      },
      {
        id: "1.2",
        title: "After hours",
        text: "Outside office hours, call our after-hours line on (07) 5550 0199 for emergencies only. Emails sent after hours are read from 8:30 am on the next business day, except that emergency emails are flagged to the on-call property manager straight away.",
      },
      {
        id: "1.3",
        title: "How quickly we reply",
        text: "We aim to acknowledge an emergency within 15 minutes, at any time. We reply to urgent repairs within 2 business hours, acknowledge complaints within 4 business hours, and reply to routine repairs, rent and lease questions within 1 business day. Other enquiries get a reply within 2 business days.",
      },
    ],
  },
  {
    id: "2",
    title: "Emergencies and emergency repairs",
    sections: [
      {
        id: "2.1",
        title: "If anyone is in danger",
        text: "If anyone is seriously injured, or your life or property is being threatened, call Triple Zero (000) first. If you smell gas, turn off the gas supply if it is safe to do so. If you can still smell gas after turning off the supply, call 000. Your gas supplier's emergency number is in the top right-hand corner of your gas bill. If you get a shock or tingle, or see fallen powerlines, stay at least 10 metres away from fallen lines and call 000 or Energex on 13 19 62.",
      },
      {
        id: "2.2",
        title: "What counts as an emergency repair",
        text: "Queensland law (section 214 of the Residential Tenancies and Rooming Accommodation Act 2008) lists emergency repairs. They include a burst water service or a serious water service leak; a blocked or broken toilet system; a serious roof leak; a gas leak; a dangerous electrical fault; flooding or serious flood damage; serious storm, fire or impact damage; the gas, electricity or water supply failing; the hot water, cooking or heating failing; a fault or damage that makes the home unsafe or insecure; a fault likely to injure someone, damage property or unduly inconvenience you; and a serious fault in a staircase, lift or other common area. Repairs needed for the home to meet the minimum housing standards are emergency repairs too. Every other repair is a routine repair.",
      },
      {
        id: "2.3",
        title: "Our nominated repairers",
        text: "Your tenancy agreement names our nominated repairers for emergency repairs, with their phone numbers, and you can call them directly at any time: Brannock Plumbing & Gas on (07) 5550 0141, Cudworth Electrical on (07) 5550 0187, Perrott Lock & Key on (07) 5550 0233, Ingle Glass on (07) 5550 0278, Fenby Roofing on (07) 5550 0312 and Halloran Appliance Repairs on (07) 5550 0356. Please let us know too. You don't have to report an emergency repair in writing, but a short email afterwards helps us keep a record.",
      },
      {
        id: "2.4",
        title: "If you can't reach us",
        text: "If you can't reach us or the nominated repairer, or the repair isn't made within a reasonable time after you've told us, the law lets you arrange the emergency repair yourself, up to an amount equal to 4 weeks' rent. Send us the invoices or receipts in writing. We reimburse within 7 days of receiving them, which is the time the law allows before you can apply to the tribunal.",
      },
      {
        id: "2.5",
        title: "Smoke alarms",
        text: "The Residential Tenancies Authority (RTA) includes smoke alarms in its list of emergency repairs. If a smoke alarm is beeping, chirping or not working, tell us straight away and we'll arrange for it to be checked. Please don't remove it.",
      },
    ],
  },
  {
    id: "3",
    title: "Routine repairs",
    sections: [
      {
        id: "3.1",
        title: "Reporting a repair",
        text: "Routine repairs are repairs that aren't emergency repairs. Please tell us in writing as soon as possible, by email to info@example.com, with a photo if you can. Please don't arrange a routine repair yourself without our written permission.",
      },
      {
        id: "3.2",
        title: "What happens next",
        text: "We acknowledge every routine repair within 1 business day. If the owner needs to approve the cost, we ask them the same day. We then book a tradesperson and confirm the time with you. Repairs must be made within a reasonable time, and for most routine repairs we aim to have a tradesperson booked within 5 business days.",
      },
      {
        id: "3.3",
        title: "Letting tradespeople in",
        text: "If you can't be home, we'll arrange access with you. We give at least 48 hours' notice of entry, and unless you agree otherwise, nobody will enter on a Sunday or public holiday, or before 8 am or after 6 pm. No notice is needed in an emergency.",
      },
      {
        id: "3.4",
        title: "Air conditioning",
        text: "Air conditioning isn't on the list of emergency repairs. In hot weather we still treat a broken air conditioner as a priority routine repair and aim to have it looked at within 2 business days.",
      },
    ],
  },
  {
    id: "4",
    title: "Rent",
    sections: [
      {
        id: "4.1",
        title: "Paying rent",
        text: "Rent is paid in advance by direct debit or bank transfer, using your tenancy reference. To change the account your direct debit comes from, send us a new direct debit form; the change applies from the first payment after we receive it. You can ask for a copy of your rent ledger at any time.",
      },
      {
        id: "4.2",
        title: "If you're going to be late",
        text: "If you're going to be late with rent, tell us as early as you can and let us know when you'll pay. Talking to us early helps us work out a plan with you and the owner.",
      },
      {
        id: "4.3",
        title: "Hardship",
        text: "If you're in financial hardship, ask our accounts team about a payment plan. Any arrangement is confirmed in writing.",
      },
      {
        id: "4.4",
        title: "Rent increases",
        text: "Rent increases follow Queensland tenancy law, including the rules on how often rent can go up and how much notice you must get. If you have a question about a rent increase notice, we'll explain how the new rent was set and tell you the date of the last increase. The RTA website also explains the rules.",
      },
    ],
  },
  {
    id: "5",
    title: "Your lease",
    sections: [
      {
        id: "5.1",
        title: "Renewals",
        text: "We contact you and the owner about renewing about 3 months before a fixed-term lease ends. If you'd like to start earlier, just ask and we'll check with the owner.",
      },
      {
        id: "5.2",
        title: "Moving out",
        text: "When you're ready to move out, tell us in writing. We'll confirm the notice period that applies to your lease and the RTA form to use, and book the exit inspection.",
      },
      {
        id: "5.3",
        title: "Breaking a lease",
        text: "If you need to leave before a fixed-term lease ends, contact us as early as possible. We'll explain the costs that may apply under your agreement and work with you to find a new tenant, and we'll confirm everything in writing.",
      },
      {
        id: "5.4",
        title: "Bond",
        text: "Your bond is lodged with the RTA. At the end of the tenancy we compare the exit condition report with the entry condition report, agree any deductions with you, and then lodge the refund request. We only ask for professional carpet cleaning if your agreement requires it, or if the carpets need it to go back to their condition at the start, allowing for fair wear and tear.",
      },
      {
        id: "5.5",
        title: "Pets",
        text: "To ask for approval for a pet, email us with the type of pet and a short description. We pass every request to the owner and reply in writing.",
      },
      {
        id: "5.6",
        title: "Applications",
        text: "To apply for a property you've viewed, use the application link on the listing, and we'll confirm when we've received it. For questions about flooding, we'll share what we know about the property and suggest checking the council's flood information for the address.",
      },
    ],
  },
  {
    id: "6",
    title: "Complaints",
    sections: [
      {
        id: "6.1",
        title: "How we handle complaints",
        text: "Every complaint goes to our principal, Hannah Corliss. We acknowledge it within 4 business hours and aim to give you a full response within 5 business days, telling you what we found and what we'll do.",
      },
      {
        id: "6.2",
        title: "Neighbours and noise",
        text: "If the problem is with a neighbour, we'll contact them if they're our tenant, or pass it to the body corporate or their property manager if they're not. We can't share another tenant's details with you.",
      },
      {
        id: "6.3",
        title: "Tradespeople",
        text: "If you're unhappy with a tradesperson we sent, tell us what happened. We pass all feedback to the trade and keep a record of it when choosing who to send next time.",
      },
      {
        id: "6.4",
        title: "If you're still not satisfied",
        text: "If you're not satisfied with our response, the Residential Tenancies Authority (RTA) has a dispute resolution service.",
      },
    ],
  },
  {
    id: "7",
    title: "Your information",
    sections: [
      {
        id: "7.1",
        title: "Privacy",
        text: "We use your details only to manage your tenancy. We take reasonable steps to protect personal information from misuse, loss and unauthorised access, and we only share your contact details with the owner and the tradespeople who need them to do a repair.",
      },
    ],
  },
]

const ALL = POLICY.flatMap((p) => p.sections)

export function sectionById(id: string): Section | null {
  return ALL.find((s) => s.id === id) ?? null
}

export function policyAsText(): string {
  return POLICY.map((p) => [`${p.id}. ${p.title}`, ...p.sections.map((s) => `[${s.id}] ${s.title}\n${s.text}`)].join("\n\n")).join("\n\n")
}
