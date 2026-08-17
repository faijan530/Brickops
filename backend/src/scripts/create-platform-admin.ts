import { prisma } from "../core/prisma/client";
import { hashPassword } from "../modules/auth/utils/password";
import { encryptMfaSecret } from "../modules/platform-admin-auth/utils/platform-admin-mfa";

function required(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is required`);
  return value;
}

function strongPassword(value: string) {
  return value.length >= 14 && /[A-Z]/.test(value) && /[a-z]/.test(value) && /\d/.test(value) && /[^A-Za-z0-9]/.test(value);
}

async function main() {
  const email = required("PLATFORM_ADMIN_BOOTSTRAP_EMAIL").toLowerCase();
  const fullName = required("PLATFORM_ADMIN_BOOTSTRAP_NAME");
  const password = required("PLATFORM_ADMIN_BOOTSTRAP_PASSWORD");
  if (!strongPassword(password)) throw new Error("Bootstrap password must be 14+ characters with upper, lower, number and special character");
  const existing = await prisma.platformAdmin.findUnique({ where: { email } });
  if (existing) throw new Error("Platform admin already exists; bootstrap script will not overwrite credentials");

  const mfaSecret = process.env.PLATFORM_ADMIN_BOOTSTRAP_TOTP_SECRET?.trim();
  const production = process.env.NODE_ENV === "production";
  if (production && !mfaSecret) throw new Error("PLATFORM_ADMIN_BOOTSTRAP_TOTP_SECRET is required in production");

  const admin = await prisma.platformAdmin.create({
    data: {
      fullName,
      email,
      passwordHash: await hashPassword(password),
      role: "SUPER_ADMIN",
      permissions: ["*"],
      mfaEnabled: Boolean(mfaSecret),
      mfaSecretEncrypted: mfaSecret ? encryptMfaSecret(mfaSecret) : null
    },
    select: { id: true, email: true, role: true, mfaEnabled: true }
  });
  console.log(JSON.stringify(admin, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}).finally(async () => prisma.$disconnect());
