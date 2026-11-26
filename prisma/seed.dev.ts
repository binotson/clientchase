/**
 * OPTIONAL, DEVELOPMENT-ONLY sample data.
 *
 *   npm run db:seed:dev -- you@example.com
 *
 * Adds a few sample clients, proposals, invoices and follow-ups to an EXISTING local account
 * (sign up in the app first). It refuses to run when NODE_ENV=production and is never run
 * automatically — new users always start with a clean account.
 */
import { PrismaClient } from "@prisma/client";

if (process.env.NODE_ENV === "production") {
  console.error("Refusing to seed: NODE_ENV is production.");
  process.exit(1);
}

const prisma = new PrismaClient();

function iso(offsetDays: number) {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return d.toISOString().slice(0, 10);
}

async function main() {
  const email = process.argv[2];
  if (!email) throw new Error("Pass the email of an existing local account: npm run db:seed:dev -- you@example.com");
  const user = await prisma.user.findFirst({ where: { email }, include: { settings: true } });
  if (!user) throw new Error(`No local account for ${email}. Sign up in the app first.`);
  const currency = user.settings?.currency ?? "USD";
  const k = (major: number) => BigInt(Math.round(major * 100));

  const acme = await prisma.client.create({
    data: { userId: user.id, name: "Sample: Ada Lovelace", company: "Analytical Engines Ltd", email: "ada@example.com", status: "ACTIVE", country: "United Kingdom" },
  });
  const lead = await prisma.client.create({ data: { userId: user.id, name: "Sample: Grace Hopper", company: "Compiler Co", email: "grace@example.com", status: "LEAD" } });

  await prisma.proposal.create({
    data: { userId: user.id, clientId: lead.id, title: "Sample: Website redesign", amountMinor: k(2500), currency, status: "SENT", expiresOn: iso(14), followUpOn: iso(3) },
  });
  await prisma.proposal.create({ data: { userId: user.id, clientId: acme.id, title: "Sample: Annual retainer", amountMinor: k(12000), currency, status: "ACCEPTED" } });

  const paidInv = await prisma.invoice.create({
    data: {
      userId: user.id,
      clientId: acme.id,
      number: "SAMPLE-0001",
      title: "Sample: Discovery workshop",
      amountMinor: k(1200),
      amountPaidMinor: k(1200),
      balanceMinor: 0n,
      currency,
      status: "SENT",
      issueDate: iso(-40),
      dueDate: iso(-26),
      paidDate: iso(-30),
    },
  });
  await prisma.payment.create({ data: { userId: user.id, invoiceId: paidInv.id, amountMinor: k(1200), currency, paidOn: iso(-30), method: "BANK_TRANSFER", reference: "SAMPLE" } });

  const partInv = await prisma.invoice.create({
    data: {
      userId: user.id,
      clientId: acme.id,
      number: "SAMPLE-0002",
      title: "Sample: Retainer – month 1",
      amountMinor: k(1000),
      amountPaidMinor: k(400),
      balanceMinor: k(600),
      currency,
      status: "SENT",
      issueDate: iso(-20),
      dueDate: iso(-5),
    },
  });
  await prisma.payment.create({ data: { userId: user.id, invoiceId: partInv.id, amountMinor: k(400), currency, paidOn: iso(-10), method: "CARD" } });

  await prisma.followUp.create({
    data: { userId: user.id, clientId: acme.id, invoiceId: partInv.id, category: "INVOICE", priority: "HIGH", title: "Sample: Chase SAMPLE-0002", dueAt: new Date() },
  });
  console.log(`Seeded sample records for ${email}. Records are prefixed with "Sample:" so you can delete them.`);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
