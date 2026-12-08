/**
 * migrate_problem_assets_to_cloudinary.js
 * Migrates all LeetCode image/diagram URLs (assets.leetcode.com / leetcode.com/uploads)
 * inside `problemlists.quesDesc` to Cloudinary (`problem_assets` folder) and updates MongoDB.
 *
 * Usage:
 *   node scripts/migrate_problem_assets_to_cloudinary.js
 *   node scripts/migrate_problem_assets_to_cloudinary.js --limit=5   (test run on 5 docs)
 */

require('dotenv').config();
const mongoose = require('mongoose');
const {
  uploadProblemAssetFromUrl,
  LEETCODE_ASSET_REGEX
} = require('../utils/Upload');

const CONCURRENCY = 10;

async function runWithPool(items, concurrency, worker) {
  const results = new Array(items.length);
  let nextIdx = 0;

  async function next() {
    while (nextIdx < items.length) {
      const idx = nextIdx++;
      results[idx] = await worker(items[idx], idx);
    }
  }

  const runners = Array.from({ length: Math.min(concurrency, items.length) }, () => next());
  await Promise.all(runners);
  return results;
}

async function main() {
  const limitArg = process.argv.find((a) => a.startsWith('--limit='));
  const docLimit = limitArg ? parseInt(limitArg.split('=')[1], 10) : 0;

  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected to MongoDB');

  const col = mongoose.connection.db.collection('problemlists');
  const query = { quesDesc: { $regex: 'assets\\.leetcode\\.com|leetcode\\.com/uploads', $options: 'i' } };

  let cursor = col.find(query, { projection: { _id: 1, quesName: 1, quesDesc: 1 } });
  if (docLimit > 0) cursor = cursor.limit(docLimit);
  const docs = await cursor.toArray();

  console.log(`Found ${docs.length} problem(s) with LeetCode asset URLs.`);
  if (docs.length === 0) {
    await mongoose.disconnect();
    return;
  }

  // Collect all unique asset URLs
  const uniqueUrlsSet = new Set();
  for (const doc of docs) {
    const matches = (doc.quesDesc || '').match(LEETCODE_ASSET_REGEX) || [];
    for (const u of matches) uniqueUrlsSet.add(u);
  }
  const uniqueUrls = [...uniqueUrlsSet];
  console.log(`Found ${uniqueUrls.length} unique asset URL(s) to upload to Cloudinary.`);

  const urlMap = new Map();
  let uploadedCount = 0;
  let failedCount = 0;

  await runWithPool(uniqueUrls, CONCURRENCY, async (url) => {
    try {
      const cloudUrl = await uploadProblemAssetFromUrl(url);
      urlMap.set(url, cloudUrl);
      uploadedCount++;
    } catch (err) {
      failedCount++;
      console.error(`Failed [${url}]:`, err.message);
    }

    const done = uploadedCount + failedCount;
    if (done % 50 === 0 || done === uniqueUrls.length) {
      console.log(`Progress: ${done}/${uniqueUrls.length} (uploaded: ${uploadedCount}, failed: ${failedCount})`);
    }
  });

  // Update MongoDB documents in batches
  const bulkOps = [];
  for (const doc of docs) {
    let updatedDesc = doc.quesDesc || '';
    let changed = false;
    const matches = updatedDesc.match(LEETCODE_ASSET_REGEX) || [];
    for (const oldUrl of new Set(matches)) {
      const newUrl = urlMap.get(oldUrl);
      if (newUrl && newUrl !== oldUrl) {
        updatedDesc = updatedDesc.split(oldUrl).join(newUrl);
        changed = true;
      }
    }
    if (changed) {
      bulkOps.push({
        updateOne: {
          filter: { _id: doc._id },
          update: { $set: { quesDesc: updatedDesc } }
        }
      });
    }
  }

  let modifiedTotal = 0;
  for (let i = 0; i < bulkOps.length; i += 100) {
    const batch = bulkOps.slice(i, i + 100);
    const res = await col.bulkWrite(batch);
    modifiedTotal += res.modifiedCount || 0;
  }

  console.log(`Done! Updated ${modifiedTotal} problem document(s) in MongoDB.`);
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});

