import { hashPassword } from "@/lib/auth/password";
import { normalizeEmail } from "@/lib/auth/types";
import { prisma } from "@/lib/prisma";

async function main() {
  const email =
    process.env.NEDA_ADMIN_EMAIL ??
    (process.env.NODE_ENV === "production" ? "" : "admin@neda.local");
  const password =
    process.env.NEDA_ADMIN_INITIAL_PASSWORD ??
    (process.env.NODE_ENV === "production" ? "" : "NedaAdmin123!");

  if (!email || !password) {
    throw new Error(
      "NEDA_ADMIN_EMAIL and NEDA_ADMIN_INITIAL_PASSWORD are required in production."
    );
  }

  const normalizedEmail = normalizeEmail(email);
  const existing = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (existing) {
    if (existing.role !== "ADMIN") {
      await prisma.user.update({
        where: { id: existing.id },
        data: { role: "ADMIN" },
      });
      console.log(`Promoted existing user to ADMIN: ${normalizedEmail}`);
    } else {
      console.log(`Admin user already exists: ${normalizedEmail}`);
    }
    return;
  }

  await prisma.user.create({
    data: {
      email: normalizedEmail,
      name: "NEDA Admin",
      passwordHash: await hashPassword(password),
      role: "ADMIN",
    },
  });

  console.log(`Created admin user: ${normalizedEmail}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
