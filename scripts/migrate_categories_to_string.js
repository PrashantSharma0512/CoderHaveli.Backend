const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const connectRedis = require('../utils/redis');

async function migrateCategories() {
  const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
  await mongoose.connect(mongoUri);
  const db = mongoose.connection.db;

  const cats = await db.collection('categories').find({}).toArray();
  const catMap = new Map(cats.map((c) => [String(c._id), c.name]));

  const courses = await db.collection('courses').find({}).toArray();
  let updatedCourses = 0;
  for (const c of courses) {
    if (c.category && typeof c.category !== 'string') {
      const name = catMap.get(String(c.category));
      if (name) {
        await db.collection('courses').updateOne({ _id: c._id }, { $set: { category: name } });
        updatedCourses++;
      }
    }
  }
  console.log('Migrated courses:', updatedCourses);

  const coupons = await db.collection('coupons').find({}).toArray();
  let updatedCoupons = 0;
  for (const cp of coupons) {
    if (cp.category && typeof cp.category !== 'string') {
      const name = catMap.get(String(cp.category));
      if (name) {
        await db.collection('coupons').updateOne({ _id: cp._id }, { $set: { category: name } });
        updatedCoupons++;
      }
    }
  }
  console.log('Migrated coupons:', updatedCoupons);

  try {
    const redis = await connectRedis();
    if (redis) {
      const keys = [...(await redis.keys('courses:*')), ...(await redis.keys('tutorial:*'))];
      if (keys.length) await redis.del(keys);
      console.log('Cleared Redis cache keys:', keys.length);
      await redis.quit();
    }
  } catch (err) {
    console.log('Redis cache clear skipped:', err.message);
  }

  const verified = await db
    .collection('courses')
    .find({}, { projection: { title: 1, type: 1, category: 1 } })
    .limit(8)
    .toArray();
  console.log('Sample courses after migration:', JSON.stringify(verified));

  await mongoose.disconnect();
}

migrateCategories().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});

