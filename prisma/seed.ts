import 'dotenv/config'
import { randomBytes } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3'
import { PrismaClient } from '../src/generated/prisma/client'
import { hashPassword } from '../src/lib/password'

const adapter = new PrismaBetterSqlite3({
  url: process.env.DATABASE_URL ?? 'file:./dev.db',
})
const prisma = new PrismaClient({ adapter })

const COMPANIES = [
  {
    login: 'client@northwind.example',
    profile: {
      name: 'Northwind Courier',
      slug: 'northwind-courier',
      description:
        'Same-day and next-day courier service across Mumbai, Pune and Nashik. Founded 2019.',
      website: 'https://northwind.example',
      supportEmail: 'help@northwind.example',
      supportPhone: '+91 22 4000 1234',
      timezone: 'Asia/Kolkata',
      agentName: 'Riya',
      tone: 'warm, efficient, never pushy',
      languages: 'English, Hindi',
      greeting:
        'Hi! This is Riya from Northwind Courier. How can I help you today?',
      handoffNote:
        'Let me check this with the team and get back to you shortly.',
    },
    knowledge: [
    {
      title: 'Opening hours',
      category: 'hours',
      tags: 'hours, open, timing, closed, sunday',
      priority: 1,
      body: 'Pickup and drop: Monday to Saturday, 8:00 AM to 9:00 PM IST. Closed on Sundays and national holidays. The support line answers Monday to Saturday, 9:00 AM to 7:00 PM.',
    },
    {
      title: 'Delivery timelines',
      category: 'product',
      tags: 'delivery, how long, eta, same day, next day, speed',
      priority: 0,
      body: 'Same-day delivery within Mumbai city limits for parcels booked before 12:00 PM. Mumbai to Pune or Nashik is next-day by 6:00 PM. We do not currently deliver outside Maharashtra.',
    },
    {
      title: 'Pricing',
      category: 'pricing',
      tags: 'price, cost, charges, rate, fee',
      priority: 0,
      body: 'Within Mumbai: Rs 90 for parcels up to 2 kg, then Rs 25 per additional kg. Mumbai to Pune or Nashik: Rs 180 up to 2 kg, then Rs 40 per additional kg. Same-day service adds Rs 60. Prices exclude GST.',
    },
    {
      title: 'Tracking a parcel',
      category: 'faq',
      tags: 'track, tracking, where is my order, status, awb',
      priority: 0,
      body: 'Every booking gets a 10-character AWB number by SMS. Customers can track it at northwind.example/track. If a parcel has not moved for more than 24 hours, the support team needs to open a trace request — a human must handle that.',
    },
    {
      title: 'Damaged or lost parcels',
      category: 'policy',
      tags: 'damaged, broken, lost, missing, claim, compensation',
      priority: 0,
      body: 'Claims must be raised within 48 hours of the delivery scan. Compensation is capped at Rs 5,000 unless the parcel was insured at booking. All claims are processed by the support team — the agent cannot approve or estimate a claim amount.',
    },
    {
      title: 'What we do not carry',
      category: 'policy',
      tags: 'prohibited, banned, restricted, cannot ship, illegal',
      priority: 1,
      body: 'We do not carry cash, jewellery, firearms, live animals, perishable food, flammable liquids, or anything prohibited under Indian law. Fragile items must be marked at booking.',
    },
  ],
  },
  {
    login: 'client@glowstudio.example',
    profile: {
      name: 'Glow Studio Salon',
      slug: 'glow-studio',
      description: 'Unisex hair and beauty salon in Koregaon Park, Pune.',
      website: 'https://glowstudio.example',
      supportEmail: 'hello@glowstudio.example',
      supportPhone: '+91 20 4000 5678',
      timezone: 'Asia/Kolkata',
      agentName: 'Meera',
      tone: 'friendly, stylish, helpful',
      languages: 'English, Hindi',
      greeting: 'Hi! This is Meera from Glow Studio. How can I help you today?',
      handoffNote: 'Let me check this with the salon team and get back to you shortly.',
    },
    knowledge: [
      {
        title: 'Opening hours and address',
        category: 'hours',
        tags: 'hours, open, timing, closed, tuesday, address, location, where',
        priority: 1,
        body: 'Open Wednesday to Monday, 10:00 AM to 8:30 PM. Closed on Tuesdays. Address: Lane 6, Koregaon Park, Pune. Last appointment starts at 7:30 PM.',
      },
      {
        title: 'Hair services pricing',
        category: 'pricing',
        tags: 'price, cost, haircut, colour, color, spa, rate',
        priority: 0,
        body: "Women's haircut: Rs 800. Men's haircut: Rs 450. Hair spa: Rs 1,200. Root touch-up: Rs 1,500. Global colour starts at Rs 3,500 and depends on hair length. Prices include GST.",
      },
      {
        title: 'Bookings and cancellation',
        category: 'policy',
        tags: 'book, booking, appointment, cancel, reschedule, late',
        priority: 0,
        body: 'The salon team confirms every appointment, so the agent cannot confirm a slot. Ask for the service, preferred day and time, then hand over to the team. Free cancellation up to 4 hours before the appointment. Arriving more than 15 minutes late may mean rescheduling.',
      },
      {
        title: 'Bridal packages',
        category: 'product',
        tags: 'bridal, wedding, bride, makeup, package',
        priority: 0,
        body: 'Bridal makeup starts at Rs 15,000 and includes hairstyling and draping. A trial costs Rs 2,500. Book at least 3 weeks ahead. Custom quotes come from the salon team.',
      },
    ],
  },
  {
    login: 'client@brightminds.example',
    profile: {
      name: 'Bright Minds Coaching',
      slug: 'bright-minds',
      description: 'Maths and science coaching for classes 8 to 12 in Indore.',
      website: 'https://brightminds.example',
      supportEmail: 'admissions@brightminds.example',
      supportPhone: '+91 731 400 9012',
      timezone: 'Asia/Kolkata',
      agentName: 'Arjun',
      tone: 'polite, clear, encouraging',
      languages: 'English, Hindi',
      greeting: 'Hello! This is Arjun from Bright Minds Coaching. How can I help you today?',
      handoffNote: 'Let me check this with the admissions team and get back to you shortly.',
    },
    knowledge: [
      {
        title: 'Batches and timings',
        category: 'hours',
        tags: 'batch, timing, schedule, class, weekend, morning, evening',
        priority: 1,
        body: 'Classes 8 to 10: Monday to Friday, 4:00 PM to 6:00 PM. Classes 11 and 12: Monday to Friday, 6:15 PM to 8:45 PM. Weekend doubt sessions: Saturday, 10:00 AM to 1:00 PM. Closed on Sundays. Maximum 25 students per batch.',
      },
      {
        title: 'Fees',
        category: 'pricing',
        tags: 'fees, fee, price, cost, instalment, discount, sibling',
        priority: 0,
        body: 'Classes 8 to 10: Rs 2,500 per month. Classes 11 and 12: Rs 4,000 per month. One-time registration fee: Rs 500. Paying for a full year gives 10% off the monthly fees. Any other discount must be decided by the admissions team.',
      },
      {
        title: 'Free demo class',
        category: 'faq',
        tags: 'demo, trial, free, visit, join',
        priority: 0,
        body: 'New students can attend 2 free demo classes before joining. To arrange one, ask for the student name, class and subject, then hand over to the admissions team, who confirm the date.',
      },
      {
        title: 'Refunds and leaving',
        category: 'policy',
        tags: 'refund, leave, cancel, money back, stop',
        priority: 0,
        body: 'The registration fee is not refundable. Monthly fees are not refunded once the month has started. Yearly fees are refunded for unused full months; the admissions team processes this.',
      },
    ],
  },
]

const ADMIN_EMAIL = 'admin@relay.example'

/** Give an account a fresh random password and log out its old sessions. */
async function setLogin(email: string, role: string, companyId: string | null) {
  const password = randomBytes(9).toString('base64url')
  const passwordHash = await hashPassword(password)
  await prisma.user.upsert({
    where: { email },
    update: { passwordHash, role, companyId, sessions: { deleteMany: {} } },
    create: { email, passwordHash, role, companyId },
  })
  return password
}

/**
 * Three demo companies, a client login for each, and one admin. Safe to re-run:
 * company data is left alone, but the four demo passwords are replaced and
 * CREDENTIALS.md is rewritten to match.
 */
async function main() {
  const rows = [
    `| Admin (all companies) | ${ADMIN_EMAIL} | \`${await setLogin(ADMIN_EMAIL, 'admin', null)}\` |`,
  ]

  for (const { login, profile, knowledge } of COMPANIES) {
    const company = await prisma.company.upsert({
      where: { slug: profile.slug },
      update: {},
      create: profile,
    })
    for (const entry of knowledge) {
      const existing = await prisma.knowledgeItem.findFirst({
        where: { companyId: company.id, title: entry.title },
      })
      if (existing) continue
      await prisma.knowledgeItem.create({ data: { ...entry, companyId: company.id } })
    }
    const password = await setLogin(login, 'client', company.id)
    rows.push(`| ${company.name} | ${login} | \`${password}\` |`)
  }

  writeFileSync(
    'CREDENTIALS.md',
    `# Test logins

Log in at <http://localhost:3000/login>.

| Panel | Email | Password |
| --- | --- | --- |
${rows.join('\n')}

- Git ignores this file, so the passwords can't be pushed by accident.
- \`npm run seed\` replaces these four passwords and rewrites this file.
- These are test accounts. Don't give them to real clients.
`,
    { mode: 0o600 },
  )
  console.log(`Seeded ${COMPANIES.length} companies. Logins are in CREDENTIALS.md`)
}

main()
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
