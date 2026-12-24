/**
 * Queensland public holidays in 2027, from qld.gov.au/recreation/travel/holidays/public (read 24 Dec 2026; page last
 * updated 16 Jan 2026). The Royal Queensland Show holiday applies to the Brisbane area only, which is where the sample
 * agency is. Christmas Eve is a part-day holiday from 6 pm, after business hours, so it doesn't change business time.
 * Weekend holidays are listed for completeness; business hours already skip weekends.
 */
export interface Holiday {
  date: string
  name: string
}

export const HOLIDAYS: Holiday[] = [
  { date: "2027-01-01", name: "New Year's Day" },
  { date: "2027-01-26", name: "Australia Day" },
  { date: "2027-03-26", name: "Good Friday" },
  { date: "2027-03-27", name: "The day after Good Friday" },
  { date: "2027-03-28", name: "Easter Sunday" },
  { date: "2027-03-29", name: "Easter Monday" },
  { date: "2027-04-26", name: "Anzac Day (observed)" },
  { date: "2027-05-03", name: "Labour Day" },
  { date: "2027-08-11", name: "Royal Queensland Show (Brisbane area)" },
  { date: "2027-10-04", name: "King's Birthday" },
  { date: "2027-12-25", name: "Christmas Day" },
  { date: "2027-12-26", name: "Boxing Day" },
  { date: "2027-12-27", name: "Christmas Day (additional)" },
  { date: "2027-12-28", name: "Boxing Day (additional)" },
]

export const HOLIDAYS_COVER = { from: "2027-01-01", to: "2027-12-31" }
