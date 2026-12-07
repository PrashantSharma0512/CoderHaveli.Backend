const userSchema = require('./users.schema');
const imageSchema = require('./images.schema');
const courseSchema = require('./courses.schema');
const instructorSchema = require('./instructors.schema');
const codeSchema = require('./codes.schema');
const testcaseSchema = require('./testcases.schema');
const problemlistSchema = require('./problemlists.schema');
const hintSchema = require('./hints.schema');
const submissionSchema = require('./submissions.schema');
const approachesSchema = require('./approaches.schema');
const progessSchema = require('./progesses.schema');
const communitySchema = require('./communities.schema');
const startercodeSchema = require('./startercodes.schema');
const commentSchema = require('./comments.schema');
const subscriptionSchema = require('./subscriptions.schema');
const couponSchema = require('./coupons.schema');
const cartSchema = require('./carts.schema');
const analyticsSchema = require('./analytics.schema');
const newsSchema = require('./news.schema');
const newsletterSchema = require('./newsletters.schema');
const contestSchema = require('./contests.schema');
const contestRegistrationSchema = require('./contestRegistrations.schema');
const contestSubmissionSchema = require('./contestSubmissions.schema');
const contestScoreSchema = require('./contestScores.schema');
const contestAuditLogSchema = require('./contestAuditLogs.schema');
const contestInvitationSchema = require('./contestInvitations.schema');
const contestPassPlanSchema = require('./contestPassPlans.schema');
const contestPassPurchaseSchema = require('./contestPassPurchases.schema');
const weeklyContestConfigSchema = require('./weeklyContestConfigs.schema');
const dailyProblemSchema = require('./dailyProblems.schema');
const dailyStreakSchema = require('./dailyStreaks.schema');
const coinTransactionSchema = require('./coinTransactions.schema');
const coinConfigSchema = require('./coinConfigs.schema');
const personalDailyProblemSchema = require('./personalDailyProblems.schema');
const privacyPolicySchema = require('./privacyPolicies.schema');
const questionBankSchema = require('./questionBanks.schema');
const collegeSchema = require('./colleges.schema');

module.exports = (mongoose) => {
    const User = userSchema(mongoose);
    const Image = imageSchema(mongoose);
    const Course = courseSchema(mongoose);
    const Instructor = instructorSchema(mongoose);
    const Code = codeSchema(mongoose);
    const TestCase = testcaseSchema(mongoose);
    const ProblemList = problemlistSchema(mongoose);
    const Hint = hintSchema(mongoose);
    const Submission = submissionSchema(mongoose);
    const Approaches = approachesSchema(mongoose);
    const Progess = progessSchema(mongoose);
    const Community = communitySchema(mongoose);
    const StarterCode = startercodeSchema(mongoose);
    const Comment = commentSchema(mongoose);
    const Subscription = subscriptionSchema(mongoose);
    const Coupon = couponSchema(mongoose);
    const Cart = cartSchema(mongoose);
    const Analytics = analyticsSchema(mongoose);
    const News = newsSchema(mongoose);
    const NewsLetter = newsletterSchema(mongoose);
    const Contest = contestSchema(mongoose);
    const ContestRegistration = contestRegistrationSchema(mongoose);
    const ContestSubmission = contestSubmissionSchema(mongoose);
    const ContestScore = contestScoreSchema(mongoose);
    const ContestAuditLog = contestAuditLogSchema(mongoose);
    const ContestInvitation = contestInvitationSchema(mongoose);
    const ContestPassPlan = contestPassPlanSchema(mongoose);
    const ContestPassPurchase = contestPassPurchaseSchema(mongoose);
    const WeeklyContestConfig = weeklyContestConfigSchema(mongoose);
    const DailyProblem = dailyProblemSchema(mongoose);
    const DailyStreak = dailyStreakSchema(mongoose);
    const CoinTransaction = coinTransactionSchema(mongoose);
    const CoinConfig = coinConfigSchema(mongoose);
    const PersonalDailyProblem = personalDailyProblemSchema(mongoose);
    const PrivacyPolicy = privacyPolicySchema(mongoose);
    const QuestionBank = questionBankSchema(mongoose);
    const College = collegeSchema(mongoose);

    return {
        User,
        Image,
        Course,
        QuestionBank,
        College,
        Instructor,
        Code,
        TestCase,
        ProblemList,
        hint: Hint,
        Submissions: Submission,
        Approaches,
        Progess,
        Community,
        StarterCodeSchema: StarterCode,
        Comment,
        Subscription,
        Coupon,
        cartSchema: Cart,
        analyticsSchema: Analytics,
        NewsSchema: News,
        NewsletterSchema: NewsLetter,
        Contest,
        ContestRegistration,
        ContestSubmission,
        ContestScore,
        ContestAuditLog,
        ContestInvitation,
        ContestPassPlan,
        ContestPassPurchase,
        WeeklyContestConfig,
        DailyProblem,
        DailyStreak,
        CoinTransaction,
        CoinConfig,
        PersonalDailyProblem,
        PrivacyPolicy
    };
};

