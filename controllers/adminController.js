const adminController = {}
const mongoose = require('mongoose')

const parsePagination = (query, defaultLimit = 15, maxLimit = 100) => {
    const page = Math.max(1, parseInt(query?.page, 10) || 1);
    const limit = Math.min(maxLimit, Math.max(1, parseInt(query?.limit, 10) || defaultLimit));
    const skip = (page - 1) * limit;
    return { page, limit, skip };
};

const escapeRegex = (str = '') => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

adminController.Dashboard = async (req, res) => {
    try {
        const User = mongoose.model('User');
        const ProblemList = mongoose.model('ProblemList');
        const Submission = mongoose.model('Submission');

        const [
            userCount,
            submissionCount,
            acceptedCount,
            questionCount,
            difficultyAgg,
            languageAgg
        ] = await Promise.all([
            User.countDocuments(),
            Submission.countDocuments(),
            Submission.countDocuments({ status: "Accepted" }),
            ProblemList.countDocuments(),
            ProblemList.aggregate([
                { $group: { _id: { $ifNull: ["$difficulty", "unknown"] }, count: { $sum: 1 } } }
            ]),
            Submission.aggregate([
                { $group: { _id: { $ifNull: ["$codelanguage", "unknown"] }, count: { $sum: 1 } } }
            ])
        ]);

        const difficultyStats = difficultyAgg.reduce((acc, item) => {
            acc[item._id] = item.count;
            return acc;
        }, {});

        const languageStats = languageAgg.reduce((acc, item) => {
            acc[item._id] = item.count;
            return acc;
        }, {});
        const RecentSubmission = await Submission.aggregate([
            { $sort: { createdAt: -1 } },
            { $limit: 5 },
            {
                $lookup: {
                    from: "users",          // MongoDB collection name (lowercase plural)
                    localField: "userId",
                    foreignField: "_id",
                    as: "user"
                }
            },
            { $unwind: "$user" },
            {
                $lookup: {
                    from: "problemlists",   // MongoDB collection name
                    localField: "quesId",
                    foreignField: "quesId", // because you reference quesId, NOT _id
                    as: "question"
                }
            },
            { $unwind: "$question" },

            // Select only required fields
            {
                $project: {
                    _id: 1,
                    status: 1,
                    codelanguage: 1,
                    createdAt: 1,
                    user: "$user.name",
                    question: "$question.quesName"
                }
            }
        ]);


        const submissionSuccessPercentage =
            submissionCount === 0
                ? 0
                : ((acceptedCount / submissionCount) * 100).toFixed(2);

        return res.status(200).json({
            success: true,
            data: {
                totalUsers: userCount,
                totalQuestions: questionCount,
                totalSubmissions: submissionCount,
                acceptedSubmissions: acceptedCount,
                submissionSuccessPercentage,
                difficultyStats,
                languageStats,
                RecentSubmission
            }
        });

    } catch (error) {
        console.error("Error while fetching admin dashboard", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message
        });
    }
};

adminController.Questions = async (req, res) => {
    try {
        const ProblemList = mongoose.model('ProblemList');

        if (req.query.all === 'true') {
            const lightweight = await ProblemList.aggregate([
                { $addFields: { quesIdNum: { $convert: { input: "$quesId", to: "int", onError: 0, onNull: 0 } } } },
                { $sort: { quesIdNum: 1 } },
                { $project: { _id: 1, quesId: 1, quesName: 1, difficulty: 1 } }
            ]);
            return res.status(200).json({
                success: true,
                data: lightweight,
                pagination: { total: lightweight.length, page: 1, limit: lightweight.length || 1, pages: 1 }
            });
        }

        const { page, limit, skip } = parsePagination(req.query, 10, 100);
        const search = (req.query.search || '').trim();
        const difficulty = (req.query.difficulty || '').trim();

        const matchStage = {};
        if (difficulty && difficulty !== 'all') {
            matchStage.difficulty = difficulty;
        }
        if (search) {
            const safeRegex = new RegExp(escapeRegex(search), 'i');
            matchStage.$or = [
                { quesName: safeRegex },
                { quesId: safeRegex },
                { tags: safeRegex }
            ];
        }

        const [result] = await ProblemList.aggregate([
            { $match: matchStage },
            {
                $addFields: {
                    quesIdNum: { $convert: { input: "$quesId", to: "int", onError: 0, onNull: 0 } }
                }
            },
            { $sort: { quesIdNum: 1 } },
            {
                $facet: {
                    items: [
                        { $skip: skip },
                        { $limit: limit },
                        {
                            $project: {
                                _id: 1,
                                quesId: 1,
                                quesName: 1,
                                quesDesc: 1,
                                difficulty: 1,
                                tags: 1,
                                problemExample: 1,
                                constraints: 1,
                                languages: {
                                    $ifNull: [
                                        "$languages",
                                        ["javascript", "python", "java", "cpp"]
                                    ]
                                },
                                createdAt: 1,
                                modifiedAt: 1
                            }
                        }
                    ],
                    totalCount: [{ $count: "total" }]
                }
            }
        ]);

        const questions = result?.items || [];
        const total = result?.totalCount?.[0]?.total || 0;

        return res.status(200).json({
            success: true,
            data: questions,
            pagination: {
                total,
                page,
                limit,
                pages: Math.max(1, Math.ceil(total / limit))
            }
        });
    } catch (error) {
        console.error("Error while fetching questions", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message
        });
    }
};

adminController.AllSubmissions = async (req, res) => {
    try {
        const Submission = mongoose.model('Submission');
        const { page, limit, skip } = parsePagination(req.query, 15, 100);
        const search = (req.query.search || '').trim();
        const status = (req.query.status || '').trim();

        const matchStage = {};
        if (status && status !== 'all') {
            matchStage.status = status;
        }

        const lookupStages = [
            {
                $lookup: {
                    from: "users",
                    localField: "userId",
                    foreignField: "_id",
                    as: "user"
                }
            },
            { $unwind: "$user" },
            {
                $lookup: {
                    from: "problemlists",
                    localField: "quesId",
                    foreignField: "quesId",
                    as: "question"
                }
            },
            { $unwind: "$question" }
        ];

        const projectStage = {
            $project: {
                _id: 1,
                status: 1,
                codelanguage: 1,
                createdAt: 1,
                user: "$user.name",
                question: "$question.quesName",
                executionTime: "$execution_time",
            }
        };

        let allSubmission = [];
        let total = 0;

        if (!search) {
            const [items, count] = await Promise.all([
                Submission.aggregate([
                    { $match: matchStage },
                    { $sort: { createdAt: -1 } },
                    { $skip: skip },
                    { $limit: limit },
                    ...lookupStages,
                    projectStage
                ]),
                Submission.countDocuments(matchStage)
            ]);
            allSubmission = items;
            total = count;
        } else {
            const safeRegex = new RegExp(escapeRegex(search), 'i');
            const [facetRes] = await Submission.aggregate([
                { $match: matchStage },
                { $sort: { createdAt: -1 } },
                ...lookupStages,
                {
                    $match: {
                        $or: [
                            { "user.name": safeRegex },
                            { "user.email": safeRegex },
                            { "question.quesName": safeRegex }
                        ]
                    }
                },
                {
                    $facet: {
                        items: [
                            { $skip: skip },
                            { $limit: limit },
                            projectStage
                        ],
                        totalCount: [{ $count: "total" }]
                    }
                }
            ]);
            allSubmission = facetRes?.items || [];
            total = facetRes?.totalCount?.[0]?.total || 0;
        }

        return res.status(200).json({
            success: true,
            data: allSubmission,
            pagination: {
                total,
                page,
                limit,
                pages: Math.max(1, Math.ceil(total / limit))
            }
        });
    } catch (error) {
        console.error("Error while fetching all submissions", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message
        });
    }
}
adminController.AllUsers = async (req, res) => {
    try {
        const User = mongoose.model("User");
        const { page, limit, skip } = parsePagination(req.query, 15, 100);
        const search = (req.query.search || '').trim();

        const matchStage = { isDeleted: false };
        if (search) {
            const safeRegex = new RegExp(escapeRegex(search), 'i');
            matchStage.$or = [
                { name: safeRegex },
                { email: safeRegex }
            ];
        }

        const [users, total] = await Promise.all([
            User.aggregate([
                { $match: matchStage },
                { $sort: { createdAt: -1 } },
                { $skip: skip },
                { $limit: limit },
                {
                    $lookup: {
                        from: "submissions",
                        localField: "_id",
                        foreignField: "userId",
                        as: "submissions"
                    }
                },
                {
                    $addFields: {
                        totalSubmissions: { $size: "$submissions" },
                        totalQuestionsAttempted: {
                            $size: {
                                $ifNull: [
                                    { $setUnion: "$submissions.quesId" },
                                    []
                                ]
                            }
                        }
                    }
                },
                {
                    $project: {
                        name: 1,
                        email: 1,
                        createdAt: 1,
                        totalSubmissions: 1,
                        totalQuestionsAttempted: 1,
                    }
                }
            ]),
            User.countDocuments(matchStage)
        ]);

        return res.status(200).json({
            success: true,
            data: users,
            pagination: {
                total,
                page,
                limit,
                pages: Math.max(1, Math.ceil(total / limit))
            }
        });

    } catch (error) {
        console.error("Error while fetching all users", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message
        });
    }
};

adminController.saveApproach = async (req, res) => {
    try {
        const Approaches = mongoose.model('Approaches');
        const ApproachesData = req.body;

        const newApproach = await Approaches.findOneAndUpdate(
            {
                quesId: ApproachesData.quesId,
                approachType: ApproachesData.approachType
            },
            { $set: ApproachesData },
            { upsert: true, new: true }
        );
        res.status(200).json({
            success: true,
            data: newApproach
        });
    } catch (error) {
        console.error("Error while saving approach", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message
        });
    }
}
adminController.Approaches = async (req, res) => {
    try {
        const Approaches = mongoose.model('Approaches');
        const { page, limit, skip } = parsePagination(req.query, 12, 100);
        const search = (req.query.search || '').trim();
        const quesId = (req.query.quesId || '').trim();

        const matchStage = {};
        if (quesId) {
            matchStage.quesId = quesId;
        }
        if (search) {
            const safeRegex = new RegExp(escapeRegex(search), 'i');
            matchStage.$or = [
                { approachName: safeRegex },
                { approachDesc: safeRegex },
                { approachType: safeRegex },
                { quesId: safeRegex }
            ];
        }

        const [result] = await Approaches.aggregate([
            { $match: matchStage },
            {
                $addFields: {
                    quesIdNum: {
                        $convert: {
                            input: "$quesId",
                            to: "int",
                            onError: 0,
                            onNull: 0
                        }
                    }
                }
            },
            { $sort: { quesIdNum: 1 } },
            {
                $facet: {
                    items: [
                        { $skip: skip },
                        { $limit: limit },
                        {
                            $addFields: {
                                langAvailable: {
                                    $map: {
                                        input: { $objectToArray: "$code" },
                                        as: "lang",
                                        in: "$$lang.k"
                                    }
                                }
                            }
                        },
                        {
                            $project: {
                                quesId: 1,
                                approachName: 1,
                                approachType: 1,
                                approachDesc: 1,
                                langAvailable: 1,
                                time_complexity: 1,
                                space_complexity: 1,
                                code: 1,
                                videoUrl: 1,
                                createdAt: 1,
                                modifiedAt: 1
                            }
                        }
                    ],
                    totalCount: [{ $count: "total" }]
                }
            }
        ]);

        const approaches = result?.items || [];
        const total = result?.totalCount?.[0]?.total || 0;

        res.status(200).json({
            success: true,
            data: approaches,
            pagination: {
                total,
                page,
                limit,
                pages: Math.max(1, Math.ceil(total / limit))
            }
        });
    } catch (error) {
        console.error("Error while fetching approaches", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message
        });
    }
}
adminController.getApproach = async (req, res) => {
    try {
        const Approaches = mongoose.model('Approaches');
        const { id } = req.query;
        const approach = await Approaches.findById(id);
        res.status(200).json({
            success: true,
            data: approach
        });
    } catch (error) {
        console.error("Error while fetching approach", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message
        });
    }
}
adminController.saveApproach = async (req, res) => {
    try {
        const Approaches = mongoose.model('Approaches');
        const ApproachesData = req.body;

        const newApproach = await Approaches.findOneAndUpdate(
            {
                quesId: ApproachesData.quesId,
                approachType: ApproachesData.approachType
            },
            { $set: ApproachesData },
            { upsert: true, new: true }
        );
        res.status(200).json({
            success: true,
            data: newApproach
        });
    } catch (error) {
        console.error("Error while saving approach", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message
        });
    }
}
adminController.deleteApproach = async (req, res) => {
    try {
        const Approaches = mongoose.model('Approaches');
        const { id } = req.body;
        console.log(id);
        

        const deletedApproach = await Approaches.findOneAndDelete({
            _id: id
        });

        if (!deletedApproach) {
            return res.status(404).json({
                success: false,
                message: "Approach not found"
            });
        }

        res.status(200).json({
            success: true,
            message: "Approach deleted successfully"
        });
    } catch (error) {
        console.error("Error while deleting approach", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message
        });
    }
}

adminController.getCoinsOverview = async (req, res) => {
    try {
        if (req.user?.role !== 'admin') {
            return res.status(403).json({ success: false, message: 'Forbidden: Admin access required' });
        }

        const User = mongoose.model('User');
        const CoinTransaction = mongoose.model('CoinTransaction');
        const HaveliCoinService = require('../services/haveliCoin.service');

        const search = (req.query.search || '').trim();
        const usersPage = Math.max(1, parseInt(req.query.usersPage, 10) || 1);
        const usersLimit = Math.min(100, Math.max(1, parseInt(req.query.usersLimit, 10) || 15));
        const usersSkip = (usersPage - 1) * usersLimit;

        const txPage = Math.max(1, parseInt(req.query.txPage, 10) || 1);
        const txLimit = Math.min(100, Math.max(1, parseInt(req.query.txLimit, 10) || 15));
        const txSkip = (txPage - 1) * txLimit;

        const userFilter = search
            ? {
                $or: [
                    { name: { $regex: escapeRegex(search), $options: 'i' } },
                    { email: { $regex: escapeRegex(search), $options: 'i' } }
                ]
            }
            : {};

        const [config, users, totalUsers, transactions, totalTx, circulationAgg, activePersonalCount] = await Promise.all([
            HaveliCoinService.getConfig(),
            User.find(userFilter, { name: 1, email: 1, haveliCoins: 1, personalAajKaSawal: 1, role: 1, avatar: 1 })
                .sort({ haveliCoins: -1, createdAt: -1 })
                .skip(usersSkip)
                .limit(usersLimit)
                .lean(),
            User.countDocuments(userFilter),
            CoinTransaction.find({})
                .sort({ createdAt: -1 })
                .skip(txSkip)
                .limit(txLimit)
                .populate('userId', 'name email')
                .populate('adminId', 'name email')
                .lean(),
            CoinTransaction.countDocuments({}),
            User.aggregate([
                { $group: { _id: null, totalCoins: { $sum: { $ifNull: ['$haveliCoins', 0] } } } }
            ]),
            User.countDocuments({
                'personalAajKaSawal.isActive': true,
                'personalAajKaSawal.expiresAt': { $gt: new Date() }
            })
        ]);

        return res.status(200).json({
            success: true,
            data: {
                stats: {
                    totalCoinsInCirculation: circulationAgg[0]?.totalCoins || 0,
                    activePersonalPlans: activePersonalCount,
                    recentTransactionsCount: totalTx
                },
                config,
                users,
                usersPagination: {
                    total: totalUsers,
                    page: usersPage,
                    limit: usersLimit,
                    pages: Math.max(1, Math.ceil(totalUsers / usersLimit))
                },
                transactions,
                txPagination: {
                    total: totalTx,
                    page: txPage,
                    limit: txLimit,
                    pages: Math.max(1, Math.ceil(totalTx / txLimit))
                }
            }
        });
    } catch (error) {
        console.error('Error in getCoinsOverview:', error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

adminController.adjustUserCoins = async (req, res) => {
    try {
        if (req.user?.role !== 'admin') {
            return res.status(403).json({ success: false, message: 'Forbidden: Admin access required' });
        }

        const { userId, amount, action, reason } = req.body || {};
        if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ success: false, message: 'Valid userId is required' });
        }

        const numAmount = Math.floor(Number(amount));
        if (!numAmount || numAmount <= 0) {
            return res.status(400).json({ success: false, message: 'Amount must be a positive integer' });
        }

        const HaveliCoinService = require('../services/haveliCoin.service');
        let result;
        if (action === 'debit') {
            result = await HaveliCoinService.debitCoins(
                userId,
                numAmount,
                'admin_deduct',
                reason || 'Admin deduction',
                { adminAction: 'debit' },
                req.user._id
            );
        } else {
            result = await HaveliCoinService.creditCoins(
                userId,
                numAmount,
                'admin_grant',
                reason || 'Admin grant',
                { adminAction: 'credit' },
                req.user._id
            );
        }

        return res.status(200).json({
            success: true,
            message: `Successfully ${action === 'debit' ? 'deducted' : 'credited'} ${numAmount} Haveli Coins`,
            data: result
        });
    } catch (error) {
        const status = error.message.includes('Insufficient') || error.message.includes('not found') ? 400 : 500;
        return res.status(status).json({ success: false, message: error.message });
    }
};

adminController.updateCoinsConfig = async (req, res) => {
    try {
        if (req.user?.role !== 'admin') {
            return res.status(403).json({ success: false, message: 'Forbidden: Admin access required' });
        }

        const HaveliCoinService = require('../services/haveliCoin.service');
        const updated = await HaveliCoinService.updateConfig(req.body || {}, req.user._id);

        return res.status(200).json({
            success: true,
            message: 'Haveli Coin settings updated successfully',
            data: updated
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

adminController.getPrivacyPolicy = async (req, res) => {
    try {
        if (req.user?.role !== 'admin') {
            return res.status(403).json({ success: false, message: 'Forbidden: Admin access required' });
        }
        const PrivacyPolicyService = require('../services/privacyPolicy.service');
        const data = await PrivacyPolicyService.getAdminOverview();
        return res.status(200).json({ success: true, data });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

adminController.updatePrivacyPolicy = async (req, res) => {
    try {
        if (req.user?.role !== 'admin') {
            return res.status(403).json({ success: false, message: 'Forbidden: Admin access required' });
        }
        const PrivacyPolicyService = require('../services/privacyPolicy.service');
        const { title, content } = req.body || {};
        const updated = await PrivacyPolicyService.updatePolicy({ title, content }, req.user._id);
        return res.status(200).json({
            success: true,
            message: `Privacy Policy updated to v${updated.version}. All users will be prompted to accept the new policy.`,
            data: updated
        });
    } catch (error) {
        const status = error.message.includes('required') ? 400 : 500;
        return res.status(status).json({ success: false, message: error.message });
    }
};

// ==================== ADMIN COURSE & CONTENT MANAGEMENT ====================

async function invalidateCourseCaches() {
    try {
        const connectRedis = require('../utils/redis');
        const redis = await connectRedis();
        if (redis) {
            const keys = [
                ...(await redis.keys('tutorial:*')),
                ...(await redis.keys('courses:*'))
            ];
            if (keys.length) await redis.del(keys);
            await redis.quit();
        }
    } catch (err) {
        console.warn('Redis cache invalidation skipped:', err.message);
    }
}

async function resolveCourseImage(Image, imageUrl, title, imageType = 'tutorial') {
    const cleanUrl = (imageUrl || '').trim() || '/courses/system-design-banner.jpg';
    let existing = await Image.findOne({ url: cleanUrl, imageType });
    if (existing) return existing._id;

    const maxImg = await Image.findOne().sort({ imageId: -1 }).select('imageId');
    const nextImageId = maxImg && typeof maxImg.imageId === 'number' ? maxImg.imageId + 1 : 9500;
    const created = await Image.create({
        imageId: nextImageId,
        url: cleanUrl,
        name: `${title || 'course'}-banner-${nextImageId}`,
        imageType
    });
    return created._id;
}

adminController.getCourses = async (req, res) => {
    try {
        const Course = mongoose.model('Course');
        const { search = '', format = 'all', includeDeleted = 'false' } = req.query;

        const filter = {};
        if (includeDeleted !== 'true') {
            filter.isDeleted = false;
        }
        if (format === 'text') filter.courseFormat = 'text';
        else if (format === 'video') filter.courseFormat = { $ne: 'text' };

        if (search && String(search).trim()) {
            const regex = new RegExp(String(search).trim(), 'i');
            filter.$or = [{ title: regex }, { category: regex }, { description: regex }];
        }

        const courses = await Course.find(filter)
            .populate('image', 'url name imageType')
            .populate('instructor', 'name email')
            .sort({ modifiedAt: -1, createdAt: -1 })
            .lean();

        const enriched = courses.map((c) => {
            const lessons = Array.isArray(c.lessons) ? c.lessons : [];
            const quizCount = lessons.reduce((sum, l) => sum + (Array.isArray(l.quiz) ? l.quiz.length : 0), 0);
            const diagramCount = lessons.reduce((sum, l) => sum + (Array.isArray(l.diagrams) ? l.diagrams.length : 0), 0);
            return {
                ...c,
                lessonCount: lessons.length,
                quizCount,
                diagramCount,
            };
        });

        return res.status(200).json({ success: true, data: enriched });
    } catch (error) {
        console.error('Admin getCourses error:', error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

adminController.getCourseById = async (req, res) => {
    try {
        const Course = mongoose.model('Course');
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: 'Invalid course ID' });
        }

        const course = await Course.findById(id)
            .populate('image', 'url name imageType')
            .populate('instructor', 'name email')
            .populate('lessons.quiz', 'question options correctIndex explanation category difficulty tags')
            .lean();

        if (!course) {
            return res.status(404).json({ success: false, message: 'Course not found' });
        }

        return res.status(200).json({ success: true, data: course });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

async function resolveLessonQuizzes(lessons, category, userId) {
    if (!Array.isArray(lessons)) return [];
    const QuestionBank = mongoose.model('QuestionBank');

    const resolvedLessons = [];
    for (const lesson of lessons) {
        const rawQuiz = Array.isArray(lesson.quiz) ? lesson.quiz : [];
        const quizIds = [];

        for (const item of rawQuiz) {
            if (!item) continue;
            if (typeof item === 'string' && mongoose.Types.ObjectId.isValid(item)) {
                quizIds.push(new mongoose.Types.ObjectId(item));
                continue;
            }
            if (typeof item === 'object') {
                const existingId = item._id && mongoose.Types.ObjectId.isValid(String(item._id))
                    ? new mongoose.Types.ObjectId(String(item._id))
                    : null;

                if (existingId && item.question && Array.isArray(item.options)) {
                    await QuestionBank.findByIdAndUpdate(existingId, {
                        $set: {
                            question: String(item.question).trim(),
                            options: item.options,
                            correctIndex: Number(item.correctIndex) || 0,
                            explanation: item.explanation || '',
                            category: item.category || category || 'General',
                            modifiedAt: new Date(),
                        },
                    });
                    quizIds.push(existingId);
                } else if (existingId) {
                    quizIds.push(existingId);
                } else if (item.question && Array.isArray(item.options) && item.options.length >= 2) {
                    const qText = String(item.question).trim();
                    let qb = await QuestionBank.findOne({ question: qText, isDeleted: false });
                    if (!qb) {
                        qb = await QuestionBank.create({
                            legacyId: item.id || undefined,
                            question: qText,
                            options: item.options,
                            correctIndex: Number(item.correctIndex) || 0,
                            explanation: item.explanation || '',
                            category: item.category || category || 'General',
                            createdBy: userId || undefined,
                        });
                    }
                    quizIds.push(qb._id);
                }
            }
        }

        resolvedLessons.push({
            ...lesson,
            quiz: quizIds,
        });
    }
    return resolvedLessons;
}

adminController.createCourse = async (req, res) => {
    try {
        const Course = mongoose.model('Course');
        const Image = mongoose.model('Image');
        const Instructor = mongoose.model('Instructor');

        const {
            title,
            description,
            about = '',
            category = 'General',
            duration = '1 hour',
            courseFormat = 'text',
            imageUrl,
            whatYouWillLearn = [],
            requirements = [],
            courseIncludes = [],
            lessons = [],
        } = req.body || {};

        if (!title || !description) {
            return res.status(400).json({ success: false, message: 'Title and description are required' });
        }

        const imageId = await resolveCourseImage(Image, imageUrl, title, 'tutorial');
        let instructor = await Instructor.findOne({ name: 'CoderHaveli Editorial Team' });
        if (!instructor) {
            instructor = await Instructor.create({
                name: 'CoderHaveli Editorial Team',
                email: 'editorial@coderhaveli.com',
                bio: 'CoderHaveli Curriculum Team',
            });
        }

        const resolvedLessons = await resolveLessonQuizzes(lessons, category, req.user?._id);

        const isTextBased = courseFormat === 'text';
        const created = await Course.create({
            type: 'tutorial',
            courseFormat: isTextBased ? 'text' : 'video',
            isTextBased,
            title: String(title).trim(),
            description: String(description).trim(),
            about: String(about || ''),
            category: String(category || 'General').trim(),
            duration: String(duration || '1 hour').trim(),
            price: null,
            originalPrice: null,
            image: imageId,
            instructor: instructor._id,
            whatYouWillLearn: Array.isArray(whatYouWillLearn) ? whatYouWillLearn : [],
            requirements: Array.isArray(requirements) ? requirements : [],
            courseIncludes: Array.isArray(courseIncludes) ? courseIncludes : [],
            lessons: resolvedLessons,
            isDeleted: false,
        });

        await invalidateCourseCaches();
        return res.status(201).json({ success: true, message: 'Course created successfully', data: created });
    } catch (error) {
        console.error('Admin createCourse error:', error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

adminController.updateCourse = async (req, res) => {
    try {
        const Course = mongoose.model('Course');
        const Image = mongoose.model('Image');
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: 'Invalid course ID' });
        }

        const existing = await Course.findById(id);
        if (!existing) {
            return res.status(404).json({ success: false, message: 'Course not found' });
        }

        const {
            title,
            description,
            about,
            category,
            duration,
            courseFormat,
            imageUrl,
            whatYouWillLearn,
            requirements,
            courseIncludes,
            lessons,
            isDeleted,
        } = req.body || {};

        const updates = { modifiedAt: new Date() };
        if (title !== undefined) updates.title = String(title).trim();
        if (description !== undefined) updates.description = String(description).trim();
        if (about !== undefined) updates.about = String(about);
        if (category !== undefined) updates.category = String(category).trim();
        if (duration !== undefined) updates.duration = String(duration).trim();
        if (courseFormat !== undefined) {
            updates.courseFormat = courseFormat === 'text' ? 'text' : 'video';
            updates.isTextBased = courseFormat === 'text';
        }
        if (Array.isArray(whatYouWillLearn)) updates.whatYouWillLearn = whatYouWillLearn;
        if (Array.isArray(requirements)) updates.requirements = requirements;
        if (Array.isArray(courseIncludes)) updates.courseIncludes = courseIncludes;
        if (Array.isArray(lessons)) {
            updates.lessons = await resolveLessonQuizzes(
                lessons,
                updates.category || existing.category,
                req.user?._id
            );
        }
        if (typeof isDeleted === 'boolean') updates.isDeleted = isDeleted;

        if (imageUrl && String(imageUrl).trim()) {
            updates.image = await resolveCourseImage(
                Image,
                imageUrl,
                updates.title || existing.title,
                existing.type === 'course' ? 'course' : 'tutorial'
            );
        }

        const updated = await Course.findByIdAndUpdate(
            id,
            { $set: updates },
            { new: true, runValidators: true }
        )
            .populate('image', 'url name imageType')
            .populate('instructor', 'name email');

        await invalidateCourseCaches();
        return res.status(200).json({ success: true, message: 'Course updated successfully', data: updated });
    } catch (error) {
        console.error('Admin updateCourse error:', error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

adminController.deleteCourse = async (req, res) => {
    try {
        const Course = mongoose.model('Course');
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: 'Invalid course ID' });
        }

        const deleted = await Course.findByIdAndUpdate(
            id,
            { $set: { isDeleted: true, modifiedAt: new Date() } },
            { new: true }
        );
        if (!deleted) {
            return res.status(404).json({ success: false, message: 'Course not found' });
        }

        await invalidateCourseCaches();
        return res.status(200).json({ success: true, message: 'Course deleted successfully' });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

// ==================== ADMIN QUESTION BANK MANAGEMENT ====================

adminController.getQuestionBank = async (req, res) => {
    try {
        const QuestionBank = mongoose.model('QuestionBank');
        const { search = '', category = '', difficulty = '' } = req.query;
        const filter = { isDeleted: false };

        if (category && category !== 'all') filter.category = category;
        if (difficulty && difficulty !== 'all') filter.difficulty = difficulty;
        if (search && String(search).trim()) {
            const regex = new RegExp(String(search).trim(), 'i');
            filter.$or = [{ question: regex }, { category: regex }, { tags: regex }];
        }

        const questions = await QuestionBank.find(filter)
            .sort({ modifiedAt: -1, createdAt: -1 })
            .lean();

        return res.status(200).json({ success: true, data: questions });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

adminController.createQuestionBankItem = async (req, res) => {
    try {
        const QuestionBank = mongoose.model('QuestionBank');
        const { question, options, correctIndex = 0, explanation = '', category = 'General', tags = [], difficulty = 'medium' } = req.body || {};

        if (!question || !Array.isArray(options) || options.length < 2) {
            return res.status(400).json({ success: false, message: 'Question and at least 2 options are required' });
        }

        const created = await QuestionBank.create({
            question: String(question).trim(),
            options,
            correctIndex: Number(correctIndex) || 0,
            explanation,
            category: String(category || 'General').trim(),
            tags: Array.isArray(tags) ? tags : [],
            difficulty,
            createdBy: req.user?._id,
        });

        return res.status(201).json({ success: true, message: 'Question added to Question Bank', data: created });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

adminController.updateQuestionBankItem = async (req, res) => {
    try {
        const QuestionBank = mongoose.model('QuestionBank');
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: 'Invalid question ID' });
        }

        const { question, options, correctIndex, explanation, category, tags, difficulty } = req.body || {};
        const updates = { modifiedAt: new Date() };
        if (question !== undefined) updates.question = String(question).trim();
        if (Array.isArray(options)) updates.options = options;
        if (correctIndex !== undefined) updates.correctIndex = Number(correctIndex);
        if (explanation !== undefined) updates.explanation = explanation;
        if (category !== undefined) updates.category = String(category).trim();
        if (Array.isArray(tags)) updates.tags = tags;
        if (difficulty !== undefined) updates.difficulty = difficulty;

        const updated = await QuestionBank.findByIdAndUpdate(id, { $set: updates }, { new: true, runValidators: true });
        if (!updated) return res.status(404).json({ success: false, message: 'Question not found' });

        await invalidateCourseCaches();
        return res.status(200).json({ success: true, message: 'Question updated', data: updated });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

adminController.deleteQuestionBankItem = async (req, res) => {
    try {
        const QuestionBank = mongoose.model('QuestionBank');
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: 'Invalid question ID' });
        }

        const deleted = await QuestionBank.findByIdAndUpdate(id, { $set: { isDeleted: true, modifiedAt: new Date() } }, { new: true });
        if (!deleted) return res.status(404).json({ success: false, message: 'Question not found' });

        return res.status(200).json({ success: true, message: 'Question removed from Question Bank' });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

// ==========================================================
// Super Admin: College Admin Management
// ==========================================================

adminController.getCollegeAdmins = async (req, res) => {
    try {
        const User = mongoose.model('User');
        const College = mongoose.model('College');

        const [collegeAdmins, colleges] = await Promise.all([
            User.find({ role: 'college_admin', isDeleted: false })
                .select('name email username phone college department isVerified createdAt')
                .populate('college', 'name code city emailDomains')
                .sort({ createdAt: -1 })
                .lean(),
            College.find({ isActive: { $ne: false } })
                .select('name code city emailDomains createdAt')
                .sort({ createdAt: -1 })
                .lean()
        ]);

        return res.status(200).json({
            success: true,
            data: { collegeAdmins, colleges }
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

adminController.createCollegeAdmin = async (req, res) => {
    try {
        const College = mongoose.model('College');
        const { createOrAssignCollegeRoleUser } = require('../utils/userCreation');
        const {
            name,
            email,
            password,
            phone,
            collegeId,
            collegeName,
            collegeCode,
            city = '',
            emailDomains = []
        } = req.body || {};

        let resolvedCollegeId = null;
        if (collegeId) {
            if (!mongoose.Types.ObjectId.isValid(collegeId)) {
                return res.status(400).json({ success: false, message: 'Invalid collegeId' });
            }
            const college = await College.findById(collegeId);
            if (!college) {
                return res.status(404).json({ success: false, message: 'College not found' });
            }
            resolvedCollegeId = college._id;
        } else if (collegeName && collegeCode) {
            const normalizedCode = String(collegeCode).trim().toUpperCase();
            let college = await College.findOne({ code: normalizedCode });
            if (!college) {
                college = await College.create({
                    name: String(collegeName).trim(),
                    code: normalizedCode,
                    city: String(city).trim(),
                    emailDomains: Array.isArray(emailDomains) ? emailDomains : [],
                    createdBy: req.user?._id
                });
            }
            resolvedCollegeId = college._id;
        }

        const { user, created } = await createOrAssignCollegeRoleUser({
            email,
            name,
            password,
            phone,
            role: 'college_admin',
            collegeId: resolvedCollegeId,
            allowPromoteFromRoles: ['user', 'teacher']
        });

        return res.status(created ? 201 : 200).json({
            success: true,
            message: created ? 'College Admin created successfully' : 'Existing user promoted to College Admin',
            data: user
        });
    } catch (error) {
        return res.status(error.status || 500).json({ success: false, message: error.message });
    }
};

adminController.removeCollegeAdmin = async (req, res) => {
    try {
        const User = mongoose.model('User');
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: 'Invalid user ID' });
        }

        const updated = await User.findOneAndUpdate(
            { _id: id, role: 'college_admin', isDeleted: false },
            { $set: { role: 'user', college: null, modifiedAt: new Date() } },
            { new: true }
        ).select('name email role college');

        if (!updated) {
            return res.status(404).json({ success: false, message: 'College Admin not found' });
        }

        return res.status(200).json({
            success: true,
            message: 'College Admin role removed',
            data: updated
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

module.exports = adminController;