import { PrismaClient } from "@prisma/client";
import { PrismaLibSql } from "@prisma/adapter-libsql";
import bcrypt from "bcrypt";
import * as dotenv from "dotenv";
dotenv.config();

const url = process.env.DATABASE_URL ?? "file:./prisma/dev.db";
const authToken = process.env.DATABASE_AUTH_TOKEN;
const adapter = new PrismaLibSql({ url, authToken });
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const prisma = new PrismaClient({ adapter } as any);

async function main() {
  const password = await bcrypt.hash("admin123", 10);

  await prisma.user.upsert({
    where: { email: "admin@clinic.com" },
    update: {},
    create: {
      name: "Admin",
      email: "admin@clinic.com",
      password,
      site: "ALL",
      authLevel: "SUPER_ADMIN",
    },
  });

  for (const site of ["NEWTON", "CAMBRIDGE", "BROOKLINE", "WOBURN"]) {
    await prisma.user.upsert({
      where: { email: `md.${site.toLowerCase()}@clinic.com` },
      update: {},
      create: {
        name: `${site} Site Admin`,
        email: `md.${site.toLowerCase()}@clinic.com`,
        password,
        site,
        authLevel: "SITE_ADMIN",
      },
    });
  }

  console.log("Seeded admin and site admin accounts.");
  console.log("Admin: admin@clinic.com / admin123");
  console.log("Newton MD: md.newton@clinic.com / admin123");
}

main().catch(console.error).finally(() => prisma.$disconnect());
