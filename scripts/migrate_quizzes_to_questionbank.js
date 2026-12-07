/**
 * scripts/migrate_quizzes_to_questionbank.js
 * Migrates embedded lessons[].quiz[] objects in `courses` into the independent
 * `questionbanks` collection and replaces lesson.quiz with ObjectId references.
 */
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
require('../models')(mongoose);
const connection = require('../connection');

async function migrateQuizzes() {
  const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
  await connection(mongoUri);
  console.log('✅ Connected to MongoDB');

  const db = mongoose.connection.db;
  const QuestionBank = mongoose.model('QuestionBank');
  const coursesCol = db.collection('courses');

  const courses = await coursesCol.find({}).toArray();
  let migratedCourses = 0;
  let totalLinkedQuestions = 0;

  for (const course of courses) {
    if (!Array.isArray(course.lessons) || course.lessons.length === 0) continue;

    let courseChanged = false;
    const updatedLessons = [];

    for (const lesson of course.lessons) {
      const rawQuiz = Array.isArray(lesson.quiz) ? lesson.quiz : [];
      const newQuizIds = [];

      for (const item of rawQuiz) {
        if (!item) continue;

        // Already an ObjectId reference
        if (item instanceof mongoose.Types.ObjectId || (typeof item === 'string' && mongoose.Types.ObjectId.isValid(item))) {
          newQuizIds.push(new mongoose.Types.ObjectId(String(item)));
          continue;
        }

        if (typeof item === 'object' && item.question && Array.isArray(item.options)) {
          const qText = String(item.question).trim();
          let qb = await QuestionBank.findOne({ question: qText, isDeleted: false });
          if (!qb) {
            qb = await QuestionBank.create({
              legacyId: item.id || undefined,
              question: qText,
              options: item.options,
              correctIndex: Number(item.correctIndex) || 0,
              explanation: item.explanation || '',
              category: typeof course.category === 'string' ? course.category : 'General',
            });
          }
          newQuizIds.push(qb._id);
          totalLinkedQuestions++;
          courseChanged = true;
        }
      }

      updatedLessons.push({
        ...lesson,
        quiz: newQuizIds,
      });
    }

    if (courseChanged) {
      await coursesCol.updateOne(
        { _id: course._id },
        { $set: { lessons: updatedLessons, modifiedAt: new Date() } }
      );
      migratedCourses++;
      console.log(`🔄 Migrated "${course.title}" (${course._id})`);
    }
  }

  const qbCount = await QuestionBank.countDocuments({ isDeleted: false });
  console.log(`\n🎉 Migration complete! Courses updated: ${migratedCourses} | Linked refs: ${totalLinkedQuestions} | Total QuestionBank docs: ${qbCount}`);

  await mongoose.disconnect();
}

migrateQuizzes().catch((err) => {
  console.error('❌ Migration failed:', err);
  process.exit(1);
});

