/**
 * seed/javascriptMasteryCourse.seed.js
 * Seeds the comprehensive 17-lesson text-based tutorial course:
 * "JavaScript Mastery: Crack Any Interview"
 *
 * Usage:
 *   node seed/javascriptMasteryCourse.seed.js
 */

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
require('../models')(mongoose);
const connection = require('../connection');
const connectRedis = require('../utils/redis');

const jsModule1 = require('./data/jsModule1');
const jsModule2 = require('./data/jsModule2');
const jsModule3 = require('./data/jsModule3');
const jsModule4 = require('./data/jsModule4');
const jsModule5 = require('./data/jsModule5');

const COURSE_TITLE = 'JavaScript Mastery: Crack Any Interview';
const IMAGE_NAME = 'javascript-mastery-banner';
const IMAGE_URL = '/courses/javascript-mastery-banner.jpg';

async function ensureBannerImage(Image) {
  let banner = await Image.findOne({ name: IMAGE_NAME });
  if (banner) {
    if (banner.url !== IMAGE_URL || banner.imageType !== 'tutorial') {
      banner.url = IMAGE_URL;
      banner.imageType = 'tutorial';
      await banner.save();
    }
    return banner;
  }

  const maxImg = await Image.findOne().sort({ imageId: -1 }).select('imageId');
  const nextImageId = maxImg && typeof maxImg.imageId === 'number' ? maxImg.imageId + 1 : 9200;

  banner = await Image.create({
    imageId: nextImageId,
    url: IMAGE_URL,
    name: IMAGE_NAME,
    imageType: 'tutorial',
  });
  console.log(`🖼️  Created Image document "${IMAGE_NAME}" (${banner._id})`);
  return banner;
}

async function ensureInstructor(Instructor) {
  let instructor = await Instructor.findOne({ name: 'CoderHaveli Editorial Team' });
  if (instructor) return instructor;

  instructor = await Instructor.create({
    name: 'CoderHaveli Editorial Team',
    email: 'editorial@coderhaveli.com',
    bio: 'Principal Systems Architects & Senior Frontend/Full-Stack Engineers.',
    rating: '4.9',
  });
  return instructor;
}

function summarizeLessons(lessons) {
  const lessonCount = lessons.length;
  const quizCount = lessons.reduce((sum, l) => sum + (Array.isArray(l.quiz) ? l.quiz.length : 0), 0);
  const diagramCount = lessons.reduce((sum, l) => sum + (Array.isArray(l.diagrams) ? l.diagrams.length : 0), 0);
  const codeBlockCount = lessons.reduce(
    (sum, l) =>
      sum +
      (Array.isArray(l.sections) ? l.sections.filter((s) => Boolean(s.codeBlock)).length : 0),
    0
  );
  return { lessonCount, quizCount, diagramCount, codeBlockCount };
}

async function seedJavascriptMastery() {
  const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error('MONGO_URI is not set in CoderHaveliB.com/.env');
  }

  await connection(mongoUri);
  console.log('✅ Connected to MongoDB');

  const Course = mongoose.model('Course');
  const Image = mongoose.model('Image');
  const Instructor = mongoose.model('Instructor');

  const lessons = [...jsModule1, ...jsModule2, ...jsModule3, ...jsModule4, ...jsModule5];
  const stats = summarizeLessons(lessons);

  const bannerImage = await ensureBannerImage(Image);
  const instructor = await ensureInstructor(Instructor);

  const existing = await Course.findOne({ title: COURSE_TITLE, isDeleted: false });
  if (existing) {
    console.log(`ℹ️  Course already exists: "${existing.title}" (${existing._id})`);
    const existingStats = summarizeLessons(existing.lessons || []);
    console.log(
      `📊 Existing Course Stats -> Lessons: ${existingStats.lessonCount} | Quizzes: ${existingStats.quizCount} | Diagrams: ${existingStats.diagramCount} | Code Blocks: ${existingStats.codeBlockCount}`
    );
    await mongoose.disconnect();
    return;
  }

  const courseDoc = await Course.create({
    type: 'tutorial',
    courseFormat: 'text',
    isTextBased: true,
    title: COURSE_TITLE,
    description:
      'The complete JavaScript interview course—from V8 internals, closures, and the Event Loop to polyfills, machine coding, and tricky output questions.',
    about:
      'Designed for FAANG, product startups, and senior frontend/full-stack interviews, this 25-hour masterclass covers V8 engine mechanics, execution contexts, closures, `this`/bind, Event Loop microtasks vs macrotasks, Promises/async-await, prototypes, polyfills, machine coding (LRU, EventEmitter, concurrency limiter), and 25+ tricky output puzzles.',
    duration: '25 hours',
    category: 'JavaScript',
    price: null,
    originalPrice: null,
    image: bannerImage._id,
    instructor: instructor._id,
    whatYouWillLearn: [
      'Master V8 engine internals, hoisting/TDZ, closures, and all 4 `this` binding rules',
      'Predict any Event Loop, Promise, or async/await output puzzle step by step',
      'Write production polyfills (map, filter, reduce, bind, Promise.all) from scratch',
      'Ace senior machine-coding rounds (EventEmitter, LRU Cache, Concurrency Limiter, Deep Clone)',
    ],
    requirements: [
      'Basic familiarity with JavaScript syntax (variables, functions, arrays, objects)',
    ],
    courseIncludes: [
      '17 code-heavy deep-dive lessons across 5 structured modules',
      '17+ interactive runtime & execution flowcharts',
      '30+ runnable production JavaScript code blocks',
      '~75 predict-the-output, conceptual, and scenario quiz questions',
    ],
    lessons,
    isDeleted: false,
  });

  console.log(`🎉 Inserted Tutorial Course: "${courseDoc.title}" (${courseDoc._id})`);
  console.log(
    `📊 Seeded Counts -> Lessons: ${stats.lessonCount} | Quizzes: ${stats.quizCount} | Diagrams: ${stats.diagramCount} | Code Blocks: ${stats.codeBlockCount}`
  );

  // Best-effort Redis cache invalidation
  try {
    const redis = await connectRedis();
    if (redis) {
      const keys = await redis.keys('tutorial:*');
      if (keys.length) await redis.del(keys);
      console.log(`🧹 Cleared ${keys.length} Redis tutorial cache key(s)`);
      await redis.quit();
    }
  } catch (err) {
    console.log('ℹ️  Redis cache clear skipped:', err.message);
  }

  await mongoose.disconnect();
  console.log('🔌 Disconnected from MongoDB');
}

seedJavascriptMastery().catch((err) => {
  console.error('❌ Seeding failed:', err);
  process.exit(1);
});

