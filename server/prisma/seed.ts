import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  // ── Clinics ────────────────────────────────────────────────────────────────
  const pawsClinic = await prisma.clinic.upsert({
    where:  { id: 'seed_clinic_paws' },
    update: {},
    create: {
      id:          'seed_clinic_paws',
      name:        'Paws & Claws Veterinary Clinic',
      kind:        'both',
      rating:      4.8,
      reviewCount: 312,
      addressLine: 'Rruga e Kavajës 21',
      city:        'Tirana',
      phone:       '+355 4 222 1234',
    },
  });

  const fluffyClinic = await prisma.clinic.upsert({
    where:  { id: 'seed_clinic_fluffy' },
    update: {},
    create: {
      id:          'seed_clinic_fluffy',
      name:        'Fluffy Tails Grooming Studio',
      kind:        'grooming',
      rating:      4.7,
      reviewCount: 189,
      addressLine: 'Bulevardi Bajram Curri 5',
      city:        'Tirana',
    },
  });

  // ── Services ───────────────────────────────────────────────────────────────
  await prisma.service.upsert({
    where:  { id: 'seed_svc_consult' },
    update: {},
    create: {
      id:          'seed_svc_consult',
      clinicId:    pawsClinic.id,
      name:        'General Consultation',
      category:    'consultation',
      durationMin: 30,
      priceCents:  250000,
      currency:    'ALL',
    },
  });

  await prisma.service.upsert({
    where:  { id: 'seed_svc_dental' },
    update: {},
    create: {
      id:          'seed_svc_dental',
      clinicId:    pawsClinic.id,
      name:        'Dental Check-up',
      category:    'dental',
      durationMin: 45,
      priceCents:  400000,
      currency:    'ALL',
    },
  });

  await prisma.service.upsert({
    where:  { id: 'seed_svc_full_groom' },
    update: {},
    create: {
      id:          'seed_svc_full_groom',
      clinicId:    fluffyClinic.id,
      name:        'Full Grooming',
      category:    'grooming-full',
      durationMin: 90,
      priceCents:  350000,
      currency:    'ALL',
    },
  });

  console.log('✅ Seed complete');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
