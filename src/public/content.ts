import { dateLabel, observerFee, price, summit as e, teamSize } from "../event";

export const navLinks = [
  ["About", "about"],
  ["Itinerary", "itinerary"],
  ["Study Resources", "study"],
  ["FAQs", "faqs"],
  ["Our Team", "team"],
] as const;

export interface CommitteeMember {
  name: string;
  position: string;
  portrait: string;
}
interface Sponsor {
  name: string;
  logo?: string;
}
export const publication: {
  committee: CommitteeMember[];
  sponsors: Sponsor[];
} = { committee: [], sponsors: [
  { name: "Balochistan Board of Investment and Trade (BBoIT)", logo: "/brand/bboit.svg" },
  { name: "Chief Minister’s Office, Balochistan" },
] };

export const policies = {
  ageDocuments: ["CNIC", "B-form", "passport"],
  ageBasis: "Age is calculated on the application submission date.",
  eligibility: "Mixed-institution teams and private candidates are welcome.",
  capacity: `Places are allocated first come, first served, subject to an approximate capacity of ${e.capacity} participants.`,
  feeBasis:
    "The application submission date determines the fee, regardless of when payment is made.",
  refunds: "Refunds are available only in exceptional circumstances.",
  changes: "Team members cannot be changed after registration is confirmed.",
} as const;

export const ageDocumentsLabel = new Intl.ListFormat("en-GB", {
  style: "long",
  type: "disjunction",
}).format(policies.ageDocuments);
export const registrationSteps = [
  ["Form your team", `Gather ${teamSize} participants, including one team leader.`],
  ["Apply with Google", "Only the leader signs in with Google and submits one application for everyone."],
  ["Check the portal", "Registration officers verify eligibility. If they request corrections, update your application and resubmit it."],
  ["Pay as one team", "Once approved, follow the payment instructions in the portal. Make one combined bank transfer and submit the receipt and transfer details."],
  ["Get confirmation", "Finance checks the transfer against bank records. Once verified, your team receives its registration confirmation."],
  ["Check in at BYES", "Bring your confirmation to the summit. Present it at check-in to collect your participant ID cards."],
] as const;

export const faqs = [
  [
    "Who can participate?",
    `Young people aged ${e.maxAge} or younger can apply as a team. There is no screening assessment. ${policies.capacity}`,
  ],
  [
    "Can I attend on my own?",
    `Yes. Register as a solo observer for ${price(observerFee)} to watch the summit without competing. You don’t need a team or an account. We’ll email you payment instructions and send your pass by email once we verify your payment.`,
  ],
  [
    "How is the age limit calculated?",
    `The maximum age is ${e.maxAge} inclusive. ${policies.ageBasis}`,
  ],
  [
    "How many people can join a team?",
    `Each team has ${teamSize} participants in total, including the leader.`,
  ],
  [
    "Can we apply from different institutions?",
    "Yes. Participants from different institutions can form one team.",
  ],
  [
    "Can private candidates participate?",
    "Yes. Private candidates can participate as team members or leaders.",
  ],
  [
    "What are the registration fees?",
    `Solo observer passes cost ${price(observerFee)}. For teams, early bird registration costs ${price(e.fees.early)} per participant. The regular fee is ${price(e.fees.regular)} per participant. ${policies.feeBasis}`,
  ],
  [
    "When does early bird pricing end?",
    `The early bird deadline is ${dateLabel(e.deadlines.early)} (PKT).`,
  ],
  [
    "Which documents are accepted for age verification?",
    `Accepted documents are a ${ageDocumentsLabel}.`,
  ],
  [
    "How will our team pay?",
    "After eligibility approval, the leader receives an IBAN and makes one combined bank transfer. BYES manually verifies the payment before confirming registration.",
  ],
  ["Are payments refundable?", policies.refunds],
  ["Can we change team members after confirmation?", policies.changes],
  [
    "When does registration close?",
    `The final registration date is ${dateLabel(e.deadlines.close)} (PKT).`,
  ],
] as const;
