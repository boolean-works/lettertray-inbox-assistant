/**
 * The sample agency. Brushbox Property Management is fictional, and so is everyone in it: staff, tenants, owners and
 * repairers. Emails use example.com (reserved for documentation, RFC 2606). Phone numbers come from the ranges ACMA
 * keeps for use in fiction, and properties are named only down to the suburb.
 */

export type StaffId = "hannah" | "priya" | "tom" | "mia" | "josh" | "leila" | "desk"

export interface Staff {
  id: StaffId
  name: string
  role: string
  /** What lands with this person. */
  handles: string
}

export const STAFF: Record<StaffId, Staff> = {
  hannah: { id: "hannah", name: "Hannah Corliss", role: "Principal", handles: "Complaints and anything escalated" },
  priya: { id: "priya", name: "Priya Nand", role: "Property manager, north and west", handles: "Paddington, Red Hill, Ashgrove, Kelvin Grove, Toowong" },
  tom: { id: "tom", name: "Tom Akers", role: "Property manager, south and east", handles: "West End, Woolloongabba, Annerley, Coorparoo, Bulimba, New Farm" },
  mia: { id: "mia", name: "Mia Torrens", role: "Maintenance coordinator", handles: "Urgent and routine repairs" },
  josh: { id: "josh", name: "Josh Whitby", role: "Accounts", handles: "Rent, receipts and payment plans" },
  leila: { id: "leila", name: "Leila Haddad", role: "Leasing consultant", handles: "Renewals, applications, moving out and bonds" },
  desk: { id: "desk", name: "Front desk", role: "Shared queue", handles: "Anything that needs a person to sort it" },
}

/** Who answers the after-hours phone this week. Emergencies outside business hours go to them. */
export const ON_CALL: StaffId = "tom"

export interface Tenant {
  id: string
  name: string
  email: string
  mobile: string
}

export interface Property {
  id: string
  /** Area-level label: a unit or house and the suburb, never a street address. */
  label: string
  suburb: string
  kind: string
  manager: StaffId
  weeklyRent: number
  leaseEnds: string
  tenants: Tenant[]
  owner: { name: string; email: string }
  /** Words tenants use for this place, matched when the sender isn't on file. */
  aliases: string[]
  notes?: string
}

const t = (id: string, name: string, mobile: string): Tenant => ({
  id,
  name,
  email: `${name.toLowerCase().replace(/[^a-z ]/g, "").replace(/ +/g, ".")}@example.com`,
  mobile,
})

export const PROPERTIES: Property[] = [
  {
    id: "PAD-07", label: "Townhouse 7, Paddington", suburb: "Paddington", kind: "3-bed townhouse", manager: "priya", weeklyRent: 780, leaseEnds: "2027-06-30",
    tenants: [t("ella", "Ella Marsh", "0491 570 006"), t("sam", "Sam Okafor", "0491 570 156")],
    owner: { name: "Robert Lim", email: "robert.lim@example.com" }, aliases: ["townhouse 7", "paddington townhouse"],
  },
  {
    id: "RED-02", label: "House, Red Hill", suburb: "Red Hill", kind: "4-bed Queenslander", manager: "priya", weeklyRent: 950, leaseEnds: "2027-03-14",
    tenants: [t("arjun", "Arjun Mehta", "0491 570 157"), t("kavya", "Kavya Mehta", "0491 570 158")],
    owner: { name: "Diane Fraser", email: "diane.fraser@example.com" }, aliases: ["red hill house", "the queenslander"],
  },
  {
    id: "ASH-03", label: "Unit 3, Ashgrove", suburb: "Ashgrove", kind: "2-bed unit", manager: "priya", weeklyRent: 560, leaseEnds: "2027-09-01",
    tenants: [t("meilin", "Mei Lin Zhou", "0491 570 159")],
    owner: { name: "Peter Vass", email: "peter.vass@example.com" }, aliases: ["unit 3 ashgrove", "ashgrove unit", "unit 3"],
  },
  {
    id: "KG-12", label: "Apartment 12, Kelvin Grove", suburb: "Kelvin Grove", kind: "1-bed apartment, lift building", manager: "priya", weeklyRent: 520, leaseEnds: "2027-02-28",
    tenants: [t("daniel", "Daniel Okonkwo", "0491 570 110")],
    owner: { name: "Grace Whitlam", email: "grace.whitlam@example.com" }, aliases: ["apartment 12", "kelvin grove apartment"], notes: "Body corporate manages the lift.",
  },
  {
    id: "TOO-05", label: "Unit 5, Toowong", suburb: "Toowong", kind: "2-bed unit", manager: "priya", weeklyRent: 590, leaseEnds: "2027-11-20",
    tenants: [t("sophie", "Sophie Brennan", "0491 570 313"), t("liam", "Liam Kearney", "0491 570 737")],
    owner: { name: "Alan Cheng", email: "alan.cheng@example.com" }, aliases: ["unit 5 toowong", "toowong unit"],
  },
  {
    id: "WE-21", label: "Apartment 21, West End", suburb: "West End", kind: "2-bed apartment, lift building", manager: "tom", weeklyRent: 720, leaseEnds: "2027-05-09",
    tenants: [t("grace", "Grace Tupou", "0491 571 266")],
    owner: { name: "Marcus Bell", email: "marcus.bell@example.com" }, aliases: ["apartment 21", "west end apartment"],
  },
  {
    id: "WOO-04", label: "Unit 4, Woolloongabba", suburb: "Woolloongabba", kind: "2-bed unit", manager: "tom", weeklyRent: 610, leaseEnds: "2027-08-15",
    tenants: [t("hana", "Hana Sato", "0491 571 491")],
    owner: { name: "Ruth Ogilvie", email: "ruth.ogilvie@example.com" }, aliases: ["unit 4 woolloongabba", "the gabba unit", "unit 4"],
  },
  {
    id: "ANN-01", label: "House, Annerley", suburb: "Annerley", kind: "3-bed house", manager: "tom", weeklyRent: 690, leaseEnds: "2027-04-30",
    tenants: [t("marco", "Marco Ricci", "0491 571 804"), t("chloe", "Chloe Duval", "0491 572 549")],
    owner: { name: "Ian Prentice", email: "ian.prentice@example.com" }, aliases: ["annerley house"],
  },
  {
    id: "COO-09", label: "Unit 9, Coorparoo", suburb: "Coorparoo", kind: "1-bed unit", manager: "tom", weeklyRent: 480, leaseEnds: "2027-07-22",
    tenants: [t("ben", "Ben Ashworth", "0491 572 665")],
    owner: { name: "Nina Castellano", email: "nina.castellano@example.com" }, aliases: ["unit 9 coorparoo", "coorparoo unit", "unit 9"],
  },
  {
    id: "BUL-02", label: "Townhouse 2, Bulimba", suburb: "Bulimba", kind: "3-bed townhouse", manager: "tom", weeklyRent: 820, leaseEnds: "2027-10-03",
    tenants: [t("fatima", "Fatima Noor", "0491 572 983"), t("jack", "Jack Peel", "0491 573 770")],
    owner: { name: "Owen Hartley", email: "owen.hartley@example.com" }, aliases: ["townhouse 2", "bulimba townhouse"],
  },
  {
    id: "NF-15", label: "Apartment 15, New Farm", suburb: "New Farm", kind: "2-bed apartment", manager: "tom", weeklyRent: 760, leaseEnds: "2027-12-12",
    tenants: [t("olivia", "Olivia Grant", "0491 573 087")],
    owner: { name: "Sienna Ward", email: "sienna.ward@example.com" }, aliases: ["apartment 15", "new farm apartment"],
  },
  {
    id: "RED-06", label: "Cottage, Red Hill", suburb: "Red Hill", kind: "2-bed worker's cottage", manager: "priya", weeklyRent: 640, leaseEnds: "2027-01-31",
    tenants: [t("noah", "Noah Fitzgerald", "0491 574 118")],
    owner: { name: "Diane Fraser", email: "diane.fraser@example.com" }, aliases: ["red hill cottage", "the cottage"],
  },
]

export interface Repairer {
  trade: string
  name: string
  phone: string
}

/** Nominated repairers for emergency repairs, as listed in each tenancy agreement. */
export const REPAIRERS: Repairer[] = [
  { trade: "Plumbing and gas", name: "Brannock Plumbing & Gas", phone: "(07) 5550 0141" },
  { trade: "Electrical", name: "Cudworth Electrical", phone: "(07) 5550 0187" },
  { trade: "Locks and security", name: "Perrott Lock & Key", phone: "(07) 5550 0233" },
  { trade: "Glass", name: "Ingle Glass", phone: "(07) 5550 0278" },
  { trade: "Roofing and storm damage", name: "Fenby Roofing", phone: "(07) 5550 0312" },
  { trade: "Appliances", name: "Halloran Appliance Repairs", phone: "(07) 5550 0356" },
]

export const AGENCY = {
  name: "Brushbox Property Management",
  short: "Brushbox",
  area: "Paddington, Brisbane QLD",
  inbox: "info@example.com",
  phone: "(07) 5550 0100",
  afterHours: "(07) 5550 0199",
  hours: "Monday to Friday, 8:30 am to 5:00 pm",
  timeZone: "Australia/Brisbane",
} as const

export function findTenantByEmail(address: string): { tenant: Tenant; property: Property } | null {
  const a = address.trim().toLowerCase()
  for (const property of PROPERTIES) {
    const tenant = property.tenants.find((x) => x.email === a)
    if (tenant) return { tenant, property }
  }
  return null
}

export function findOwnerByEmail(address: string): Property[] {
  const a = address.trim().toLowerCase()
  return PROPERTIES.filter((p) => p.owner.email === a)
}

export function propertyById(id: string | null | undefined): Property | null {
  return PROPERTIES.find((p) => p.id === id) ?? null
}
