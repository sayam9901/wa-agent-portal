import 'dotenv/config'
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3'
import { PrismaClient } from '../src/generated/prisma/client'

const adapter = new PrismaBetterSqlite3({
  url: process.env.DATABASE_URL ?? 'file:./dev.db',
})
const prisma = new PrismaClient({ adapter })

/**
 * One realistic demo company so the portal isn't empty on first run. Safe to
 * re-run: it upserts on slug.
 */
async function main() {
  const company = await prisma.company.upsert({
    where: { slug: 'northwind-courier' },
    update: {},
    create: {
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
  })

  const entries = [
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
  ]

  for (const entry of entries) {
    const existing = await prisma.knowledgeItem.findFirst({
      where: { companyId: company.id, title: entry.title },
    })
    if (existing) continue
    await prisma.knowledgeItem.create({
      data: { ...entry, companyId: company.id },
    })
  }

  console.log(
    `Seeded "${company.name}" with ${entries.length} knowledge entries.\n` +
      `Open http://localhost:3000/companies/${company.id}`,
  )
}

main()
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
