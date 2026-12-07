const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
require('../models')(mongoose);
const connection = require('../connection');

const COLLEGE_PLANS = [
  {
    name: 'College Event Plan',
    slug: 'college-event-plan',
    price: 1499,
    currency: 'INR',
    participantLimit: 250,
    validityDays: 30,
    planScope: 'college',
    isActive: true,
    isDefaultFree: false,
    displayOrder: 10,
    description: 'Host college-scoped coding fests, hackathons, and placement mock tests for up to 250 students.',
    features: [
      'Up to 250 participants per contest',
      '30-day college host validity',
      'Invite Code + Optional College Email Domain lock',
      'Full Code Viewer, Anti-Cheat Flags & Manual Grading',
      'Top College Students & CSV Placement Reports',
    ],
  },
  {
    name: 'College Campus Pro',
    slug: 'college-campus-pro',
    price: 3999,
    currency: 'INR',
    participantLimit: 1000,
    validityDays: 90,
    planScope: 'college',
    isActive: true,
    isDefaultFree: false,
    displayOrder: 11,
    description: 'Full semester campus license for labs, coding clubs, and multi-department placement drives.',
    features: [
      'Up to 1,000 participants per contest',
      '90-day semester validity',
      'Unlimited college-scoped contests',
      'Invite Code + College Email Domain restriction',
      'Full Code Viewer, Manual Grading & Disqualification Audit',
      'Multi-Contest Top Talent Index & CSV Export',
    ],
  },
];

async function seedCollegePlans() {
  const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
  await connection(mongoUri);
  const ContestPassPlan = mongoose.model('ContestPassPlan');

  for (const plan of COLLEGE_PLANS) {
    const doc = await ContestPassPlan.findOneAndUpdate(
      { slug: plan.slug },
      { $set: plan },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    console.log(`✅ Seeded College Plan: ${doc.name} (₹${doc.price}, limit: ${doc.participantLimit}, ${doc.validityDays}d)`);
  }

  await mongoose.disconnect();
}

seedCollegePlans().catch((err) => {
  console.error('❌ College plans seed failed:', err);
  process.exit(1);
});

