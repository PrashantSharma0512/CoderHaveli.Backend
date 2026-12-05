/**
 * seed/systemDesignCourse.seed.js
 * Seeds the comprehensive 20-lesson text-based course:
 * "System Design Masterclass: Crack Any Interview"
 *
 * Usage:
 *   node seed/systemDesignCourse.seed.js
 */

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
require('../models')(mongoose);
const connection = require('../connection');
const connectRedis = require('../utils/redis');

const module1 = require('./data/module1');
const module2 = require('./data/module2');
const module3 = require('./data/module3');
const module4 = require('./data/module4');

const COURSE_TITLE = 'System Design Masterclass: Crack Any Interview';
const IMAGE_NAME = 'system-design-banner';
const IMAGE_URL = '/courses/system-design-banner.jpg';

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
  const nextImageId = maxImg && typeof maxImg.imageId === 'number' ? maxImg.imageId + 1 : 9100;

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
    bio: 'Principal Systems Architects & Distributed Systems Engineers.',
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

async function seedSystemDesignMasterclass() {
  const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error('MONGO_URI is not set in CoderHaveliB.com/.env');
  }

  await connection(mongoUri);
  console.log('✅ Connected to MongoDB');

  const Course = mongoose.model('Course');
  const Image = mongoose.model('Image');
  const Instructor = mongoose.model('Instructor');

  const lessons = [...module1, ...module2, ...module3, ...module4];
  const stats = summarizeLessons(lessons);

  const bannerImage = await ensureBannerImage(Image);
  const instructor = await ensureInstructor(Instructor);

  const existing = await Course.findOne({ title: COURSE_TITLE, isDeleted: false });
  if (existing) {
    console.log(`ℹ️  Course already exists: "${existing.title}" (${existing._id})`);
    console.log(
      `📊 Existing Course Stats -> Lessons: ${existing.lessons?.length || 0} | Quizzes: ${summarizeLessons(existing.lessons || []).quizCount} | Diagrams: ${summarizeLessons(existing.lessons || []).diagramCount}`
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
      'The only free course you need to crack FAANG-level system design interviews—mastering interview frameworks, back-of-envelope math, distributed primitives, and 8 real-world case studies.',
    about:
      'Built for Senior and Staff engineering interviews, this 30-hour masterclass takes you from foundational internet & database internals to 8 complete FAANG case studies (URL Shortener, Twitter/X, WhatsApp, Uber, YouTube/Netflix, Notification System, BookMyShow, and DynamoDB) with production code snippets, architecture diagrams, flowcharts, and ~90 interview-grade quiz questions.',
    duration: '30 hours',
    category: 'System Design',
    price: null,
    originalPrice: null,
    image: bannerImage._id,
    instructor: instructor._id,
    whatYouWillLearn: [
      'Execute the 45-minute FAANG System Design Interview Framework with confidence',
      'Perform rapid back-of-envelope QPS, storage, bandwidth, and cache estimations',
      'Architect caching, sharding, consistent hashing, Kafka pipelines, and Saga workflows',
      'Solve 8 classic real-world case studies including concurrency-heavy ticket booking and DynamoDB',
    ],
    requirements: [
      'Basic familiarity with HTTP, REST APIs, and relational/NoSQL databases',
      '1+ year of backend or full-stack software engineering experience recommended',
    ],
    courseIncludes: [
      '20 comprehensive, structured deep-dive lessons',
      '25+ interactive architecture diagrams and request flowcharts',
      '15+ production-grade code & configuration blocks',
      '~90 conceptual and scenario-based interview quiz questions with full explanations',
    ],
    lessons,
    isDeleted: false,
  });

  console.log(`🎉 Inserted Course: "${courseDoc.title}" (${courseDoc._id})`);
  console.log(
    `📊 Seeded Counts -> Lessons: ${stats.lessonCount} | Quizzes: ${stats.quizCount} | Diagrams: ${stats.diagramCount} | Code Blocks: ${stats.codeBlockCount}`
  );

  // Best-effort Redis cache invalidation
  try {
    const redis = await connectRedis();
    if (redis) {
      const keys = await redis.keys('tutorial:*');
      if (keys.length) await redis.del(keys);
      console.log(`🧹 Cleared ${keys.length} Redis courses cache key(s)`);
      await redis.quit();
    }
  } catch (err) {
    console.log('ℹ️  Redis cache clear skipped:', err.message);
  }

  await mongoose.disconnect();
  console.log('🔌 Disconnected from MongoDB');
}

seedSystemDesignMasterclass().catch((err) => {
  console.error('❌ Seeding failed:', err);
  process.exit(1);
});

