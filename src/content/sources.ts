/** Every outside fact Lettertray relies on, where it came from, and when we read it. "copy" = a web.archive.org capture, because the site refuses automated fetches. */
export interface Source {
  what: string
  url: string
  read: "direct" | "copy" | "search"
  note?: string
}

export const CHECKED = "24 Dec 2026"

export const SOURCES: Source[] = [
  { what: "Residential Tenancies and Rooming Accommodation Act 2008 (Qld): s 214 emergency repairs, s 215 routine repairs, s 216 nominated repairer, ss 218-219 tenant arranging emergency repairs (up to 4 weeks' rent; 7-day notice), s 193 entry notice (48 hours), s 195 entry hours", url: "https://www.legislation.qld.gov.au/view/whole/html/inforce/current/act-2008-073", read: "direct", note: "Version in force from 17 Aug 2026." },
  { what: "RTA: emergency repairs (smoke alarms included; emergencies can be reported verbally)", url: "https://www.rta.qld.gov.au/during-a-tenancy/repairs/emergency-repairs", read: "direct" },
  { what: "RTA: routine repairs (report in writing; repaired in a reasonable timeframe)", url: "https://www.rta.qld.gov.au/during-a-tenancy/repairs/routine-repairs", read: "direct" },
  { what: "RTA: emergency repair cap raised to 4 weeks' rent from 1 Oct 2022", url: "https://www.rta.qld.gov.au/podcast/rental-law-changes-repair-orders-and-more", read: "direct" },
  { what: "RTA: minimum housing standards (all tenancies from 1 Sep 2024; repairs to meet them are emergency repairs in general tenancies)", url: "https://www.rta.qld.gov.au/during-a-tenancy/minimum-housing-standards", read: "direct" },
  { what: "RTA: entry notice 48 hours from 1 May 2025", url: "https://www.rta.qld.gov.au/news/2025/04/30/new-queensland-rental-laws-in-effect-from-1-may-2025-and-updated-rta-forms", read: "direct" },
  { what: "RTA: rental bonds are lodged with the RTA", url: "https://www.rta.qld.gov.au/renting/starting-a-tenancy/rental-bond", read: "search", note: "From search results, not a full read." },
  { what: "Queensland public holidays 2027 (including the Royal Queensland Show holiday for Brisbane)", url: "https://www.qld.gov.au/recreation/travel/holidays/public", read: "direct", note: "Page last updated 16 Jan 2026." },
  { what: "Standard Time Act 1894 (Qld) s 3: Queensland is 10 hours ahead of UTC (no daylight saving)", url: "https://www.legislation.qld.gov.au/view/whole/html/inforce/current/act-1894-014", read: "direct" },
  { what: "Queensland gas safety: if you can still smell gas after turning off the supply, call 000; supplier's emergency number on the gas bill", url: "https://www.qld.gov.au/emergency/safety/home/gas/gas-safety", read: "direct" },
  { what: "Energex: fallen powerlines, stay at least 10 metres away; emergencies 000 or 13 19 62; outages 13 62 62", url: "https://www.energex.com.au/safety/incidents-and-emergencies/report-fallen-powerlines", read: "copy" },
  { what: "Triple Zero (000)", url: "https://www.triplezero.gov.au/", read: "copy" },
  { what: "ACMA: phone numbers for use in fiction ((07) 5550 xxxx and 30 listed 0491 mobiles)", url: "https://www.acma.gov.au/phone-numbers-use-tv-shows-films-and-creative-works", read: "copy" },
  { what: "OAIC: APP 11, security of personal information", url: "https://www.oaic.gov.au/privacy/australian-privacy-principles/australian-privacy-principles-guidelines/chapter-11-app-11-security-of-personal-information", read: "copy" },
  { what: "Gmail API: users.messages.list/get (format=RAW), scopes gmail.readonly and gmail.compose, drafts.create", url: "https://developers.google.com/workspace/gmail/api/auth/scopes", read: "direct", note: "gmail.compose can also send; Lettertray never calls send." },
  { what: "Microsoft Graph: list inbox messages, $value MIME, createReply; Mail.Read and Mail.ReadWrite (can't send)", url: "https://learn.microsoft.com/en-us/graph/api/message-createreply?view=graph-rest-1.0", read: "direct" },
  { what: "ImapFlow: connect, getMailboxLock, fetch with source: true", url: "https://imapflow.com/docs/api/imapflow-client", read: "direct" },
]
