/**
 * PHASE 6/69 — seeds roles, permissions and the first SuperAdmin.
 *
 *   npm run seed
 *
 * Idempotent: re-running updates the system roles and leaves existing users
 * alone. It refuses to invent a production password — `SEED_SUPERADMIN_PASSWORD`
 * must be supplied, and the account is created with `mustChangePassword: true`.
 */

import 'dotenv/config';
import bcrypt from 'bcryptjs';

import { connectDatabase, disconnectDatabase, syncIndexes } from '../config/database.js';
import { ROLE_PRESETS, SUPERADMIN_ROLE } from '../config/permissions.js';
import { MIN_PASSWORD_LENGTH } from '../validators/authValidators.js';
import { Role } from '../models/Role.js';
import { User } from '../models/User.js';

async function main(): Promise<void> {
  await connectDatabase();

  console.log('\n  Seeding roles…');
  for (const preset of ROLE_PRESETS) {
    await Role.findOneAndUpdate(
      { name: preset.name },
      {
        $set: {
          description: preset.description,
          permissions: preset.permissions,
          isSystem: true,
          deletedAt: null,
        },
        $setOnInsert: { name: preset.name },
      },
      { upsert: true, setDefaultsOnInsert: true },
    );
    console.log(`    ✓ ${preset.name.padEnd(12)} (${preset.permissions.length} permission entries)`);
  }

  const email = process.env.SEED_SUPERADMIN_EMAIL;
  const password = process.env.SEED_SUPERADMIN_PASSWORD;

  if (!email || !password) {
    console.log('\n  SEED_SUPERADMIN_EMAIL / SEED_SUPERADMIN_PASSWORD not set — skipping admin creation.');
  } else if (password.length < MIN_PASSWORD_LENGTH) {
    console.error(
      `\n  SEED_SUPERADMIN_PASSWORD must be at least ${MIN_PASSWORD_LENGTH} characters. Admin not created.`,
    );
    process.exitCode = 1;
  } else {
    const superAdminRole = await Role.findOne({ name: SUPERADMIN_ROLE }).lean();
    const existing = await User.findOne({ email: email.toLowerCase() }).lean();

    if (existing) {
      console.log(`\n  SuperAdmin already exists: ${email} (password left unchanged)`);
    } else {
      await User.create({
        name: 'Codixa',
        surname: 'Administrator',
        email: email.toLowerCase(),
        passwordHash: await bcrypt.hash(password, 12),
        role: superAdminRole!._id,
        status: 'active',
        profileCompleted: false,
        // The seeded credential is a bootstrap secret, not a permanent one (§69).
        mustChangePassword: true,
      });
      console.log(`\n  ✓ SuperAdmin created: ${email}`);
      console.log('    This password must be changed at first sign-in.');
    }
  }

  console.log('\n  Syncing indexes…');
  await syncIndexes();

  const [roles, users] = await Promise.all([Role.countDocuments({}), User.countDocuments({})]);
  console.log(`\n  Done. Roles: ${roles} · Users: ${users}\n`);

  await disconnectDatabase();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
