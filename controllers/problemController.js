const problemController = {}
const axios = require('axios')
const codeDriver = require('../services/codeDriver.service')
const mongoose = require('mongoose')
const getAllProblems = async (req, res) => {
    try {
        const Problem = mongoose.model('ProblemList');
        const { difficulty, topic, tag, search, page, limit } = req.query;

        // Build MongoDB filter
        const query = {};

        // Difficulty filter (case-insensitive)
        if (difficulty && difficulty.toLowerCase() !== 'all') {
            query.difficulty = { $regex: new RegExp(`^${difficulty}$`, 'i') };
        }

        // Topic / tag filter (case-insensitive inside tags array)
        const selectedTopic = topic || tag;
        if (selectedTopic && selectedTopic.toLowerCase() !== 'all') {
            const escapedTopic = selectedTopic.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            query.tags = { $regex: new RegExp(`^${escapedTopic}$`, 'i') };
        }

        // Search filter (by title, quesId, or tag)
        if (search && search.trim() !== '') {
            const escapedSearch = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const searchRegex = new RegExp(escapedSearch, 'i');
            query.$or = [
                { quesName: searchRegex },
                { quesId: searchRegex },
                { tags: searchRegex }
            ];
        }

        const projection = { _id: 1, quesId: 1, quesName: 1, difficulty: 1, tags: 1 };

        // Check if pagination was requested or if format=object/filters are present
        const isPaginated = page !== undefined || limit !== undefined;
        const wantsObject = isPaginated || req.query.paginated === 'true' || req.query.format === 'object' || difficulty || selectedTopic || search;

        if (wantsObject) {
            const pageNum = Math.max(1, parseInt(page, 10) || 1);
            const pageSize = Math.max(1, Math.min(100, parseInt(limit, 10) || 20));
            const skip = (pageNum - 1) * pageSize;

            const [problems, total, distinctTags] = await Promise.all([
                Problem.find(query, projection)
                    .collation({ locale: "en_US", numericOrdering: true })
                    .sort({ quesId: 1 })
                    .skip(skip)
                    .limit(pageSize)
                    .lean(),
                Problem.countDocuments(query),
                Problem.distinct('tags')
            ]);

            const cleanTopics = Array.from(new Set((distinctTags || []).filter(Boolean))).sort((a, b) => a.localeCompare(b));

            return res.json({
                success: true,
                problems,
                total,
                page: pageNum,
                totalPages: Math.ceil(total / pageSize) || 1,
                limit: pageSize,
                topics: cleanTopics
            });
        }

        // Default legacy fallback: return array directly
        const problems = await Problem.find(query, projection)
            .collation({ locale: "en_US", numericOrdering: true })
            .sort({ quesId: 1 })
            .lean();

        res.json(problems);
    } catch (error) {
        console.error('Error fetching problems:', error);
        return res.status(500).json({ error: error.message });
    }
};

const getProblemTopics = async (req, res) => {
    try {
        const Problem = mongoose.model('ProblemList');
        const [topicCounts, stats] = await Promise.all([
            Problem.aggregate([
                { $unwind: "$tags" },
                { $match: { tags: { $nin: [null, ""] } } },
                { $group: { _id: "$tags", count: { $sum: 1 } } },
                { $sort: { count: -1, _id: 1 } }
            ]),
            Problem.aggregate([
                {
                    $group: {
                        _id: { $toLower: "$difficulty" },
                        count: { $sum: 1 }
                    }
                }
            ])
        ]);

        const topics = topicCounts.map(t => ({ name: t._id, count: t.count }));
        const difficultyCounts = {
            all: 0,
            easy: 0,
            medium: 0,
            hard: 0
        };
        stats.forEach(s => {
            const diff = s._id?.toLowerCase();
            if (diff && difficultyCounts.hasOwnProperty(diff)) {
                difficultyCounts[diff] = s.count;
            }
            difficultyCounts.all += s.count;
        });

        res.json({
            success: true,
            topics,
            counts: difficultyCounts
        });
    } catch (error) {
        console.error('Error fetching problem topics:', error);
        return res.status(500).json({ error: error.message });
    }
};

const getProblemById = async (req, res) => {
    try {
        const Problem = mongoose.model('ProblemList');
        const { id } = req.query;

        if (!id) {
            return res.status(400).json({ error: "Problem ID is required" });
        }

        // Support lookup by MongoDB _id OR quesId (number / string)
        let problem = null;
        if (mongoose.Types.ObjectId.isValid(id)) {
            problem = await Problem.findById(id).lean();
        }
        if (!problem) {
            problem = await Problem.findOne({ quesId: isNaN(id) ? id : Number(id) }).lean()
                   || await Problem.findOne({ quesId: String(id) }).lean();
        }

        if (!problem) {
            return res.status(404).json({ error: "Problem not found" });
        }

        // Use denormalized embedded fields directly
        let constraints = (Array.isArray(problem.constraints) && problem.constraints.length > 0)
            ? problem.constraints
            : [];
        let hints = (Array.isArray(problem.hints) && problem.hints.length > 0)
            ? problem.hints
            : [];
        let examples = (Array.isArray(problem.examples) && problem.examples.length > 0)
            ? problem.examples
            : [];

        // Pre-migration safety fallback
        if ((!hints || hints.length === 0) || (!examples || examples.length === 0)) {
            const Hint = mongoose.model('Hint');
            const TestCase = mongoose.model('TestCase');

            const [hDoc, tcDocs] = await Promise.all([
                (!hints || hints.length === 0) ? Hint.findOne({ quesId: problem.quesId }).lean() : null,
                (!examples || examples.length === 0) ? TestCase.find({ quesId: problem.quesId }, { input: 1, output: 1, explaination: 1 }).limit(3).lean() : null
            ]);

            if ((!hints || hints.length === 0) && hDoc) {
                hints = hDoc.hints || [];
            }
            if ((!examples || examples.length === 0) && tcDocs) {
                examples = tcDocs;
            }
        }

        const formattedProblem = {
            _id: problem._id,
            quesId: problem.quesId,
            quesName: problem.quesName,
            quesDesc: problem.quesDesc,
            difficulty: problem.difficulty,
            tags: problem.tags || [],
            languages: problem.languages || ['javascript', 'python', 'java', 'cpp'],
            problemExample: examples.slice(0, 3).map(ex => ({
                input: ex.input || '',
                output: ex.output || '',
                explaination: ex.explaination || ''
            })),
            examples: examples.slice(0, 3),
            hints: hints,
            constraints: constraints,
            starterCodes: problem.starterCodes || {}
        };

        // Returned as an array with 1 item for 100% frontend backwards compatibility (frontend uses problemList[0])
        return res.json([formattedProblem]);
    } catch (error) {
        console.error('Error fetching problem:', error);
        return res.status(500).json({ error: error.message });
    }
};

const getEditorialById = async (req, res) => {
    try {
        const { id } = req.params;
        const ProblemList = mongoose.model('ProblemList');
        const Approaches = mongoose.model('Approaches');

        let quesIndex = null;
        if (mongoose.Types.ObjectId.isValid(id)) {
            quesIndex = await ProblemList.findOne({ _id: id });
        }
        if (!quesIndex) {
            quesIndex = await ProblemList.findOne({ quesId: Number(id) || id });
        }
        if (!quesIndex) {
            return res.status(404).json({ message: "Problem not found" });
        }

        let data = await Approaches.find(
            { quesId: quesIndex.quesId },
            {
                approachDesc: 1,
                approachName: 1,
                approachType: 1,
                code: 1,
                time_complexity: 1,
                space_complexity: 1,
                videoUrl: 1,
                order: 1,
            }
        ).sort({ order: 1 });

        if (!data || data.length === 0) {
            const { generateFallbackEditorial } = require('../services/editorial.service');
            data = generateFallbackEditorial(quesIndex);
        }

        res.status(200).json(data);
    } catch (error) {
        console.error('Error in getEditorialById:', error);
        res.status(500).json({ message: error.message });
    }
};

const run = async (req, res) => {
    try {
        const Submission = mongoose.model('Submission')
        const Code = mongoose.model('Code')
        const { lang, code, testcases, } = req.body;
        if (!lang || typeof lang !== 'string') {
            return res.status(400).json({ error: 'Missing or invalid language' });
        }

        if (!code || typeof code !== 'string') {
            return res.status(400).json({ error: 'Missing or invalid code' });
        }

        if (!testcases?.length) {
            return res.status(400).json({ error: 'No test cases provided' });
        }

        const compilerUrl = process.env.COMPILER;
        const config = {
            headers: {
                'Content-Type': 'application/json',
            },
            timeout: 60000, // 60 seconds timeout (Render free tier has 90s limit)
        };
        const batchWrapped = codeDriver.wrapBatch(code, lang);
        const batchMode = Boolean(batchWrapped);
        const executableCode = batchWrapped || codeDriver.wrap(code, lang);
        const response = await axios.post(
            `${compilerUrl}/api/batch`,
            {
                language: lang,
                code: executableCode,
                testcases: testcases,
                fastCompile: true,
                batchMode
            },
            config
        );


        return res.json({
            ...response.data,
            code
        });

    } catch (err) {
        console.error('Compiler service error:', err);

        if (err.response) {
            // The request was made and the server responded with a status code
            console.error('Response data:', err.response.data);
            console.error('Response status:', err.response.status);

            if (err.response.status === 502) {
                return res.status(503).json({
                    error: 'Compiler service unavailable',
                    details: 'The compiler service returned a 502 Bad Gateway error. Please check if it is running.'
                });
            }

            return res.status(err.response.status).json({
                error: 'Compiler service error',
                details: err.response.data
            });
        } else if (err.request) {
            // The request was made but no response was received
            return res.status(504).json({
                error: 'Compiler service timeout',
                details: 'The compiler service did not respond in time'
            });
        } else {
            // Something happened in setting up the request
            return res.status(500).json({
                error: 'Internal server error',
                details: err.message
            });
        }
    }
};

const submit = async (req, res) => {
    try {
        const { quesId, lang, code, userId } = req.body;

        // Validate required fields
        if (!quesId || !lang || !code || !userId) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        const Testcase = mongoose.model('TestCase');
        const Submission = mongoose.model('Submission');
        const Code = mongoose.model('Code');

        // Get test cases
        const testcases = await Testcase.find({ quesId }, { input: 1, output: 1 }).lean();
        if (!testcases?.length) {
            return res.status(400).json({ error: 'No test cases found for this question' });
        }

        // Compile and test the code
        const compilerUrl = process.env.COMPILER;
        const config = {
            headers: { 'Content-Type': 'application/json' },
            timeout: 85000,
        };

        const batchWrapped = codeDriver.wrapBatch(code, lang);
        const batchMode = Boolean(batchWrapped);
        const executableCode = batchWrapped || codeDriver.wrap(code, lang);
        const response = await axios.post(
            `${compilerUrl}/api/batch`,
            {
                language: lang,
                code: executableCode,
                testcases,
                failFast: true,
                batchMode
            },
            config
        );

        // Determine submission status
        const status = response.data.isFullyPassed ? 'Accepted' : 'Wrong Answer';
        const executionTime = response.data.totalExecutionTime || 0;

        // Create new Code document
        const newCode = new Code({
            userId,
            quesId,
            code,
            codelanguage: lang,
            createdAt: new Date(),
            modifiedAt: new Date()
        });
        const savedCode = await newCode.save();

        // Create new Submission document
        const newSubmission = new Submission({
            userId,
            quesId,
            code: new mongoose.Types.ObjectId(savedCode._id),
            sourceCode: code,
            codelanguage: lang,
            status,
            execution_time: executionTime,
            createdAt: new Date(),
            modifiedAt: new Date()
        });
        const savedSubmission = await newSubmission.save();

        // Process daily streak for AajKaSawal on accepted submission
        let dailyStreakResult = null;
        if (status === 'Accepted') {
            try {
                const DailyProblemService = require('../services/dailyProblem.service');
                dailyStreakResult = await DailyProblemService.handleAcceptedSubmission(userId, quesId);
            } catch (streakErr) {
                console.error('Error updating daily streak on submission:', streakErr);
            }
        }

        // Incrementally refresh this user's denormalized leaderboard stats (<2ms)
        try {
            const LeaderboardService = require('../services/leaderboard.service');
            await LeaderboardService.refreshUserStats(userId);
        } catch (lbErr) {
            console.error('Error refreshing user leaderboard stats:', lbErr.message);
        }

        return res.json({
            ...response.data,
            code,
            submissionId: savedSubmission._id,
            codeId: savedCode._id,
            dailyStreak: dailyStreakResult
        });

    } catch (err) {
        console.error('Submission error:', err);

        // Handle specific error cases
        if (err instanceof mongoose.Error.ValidationError) {
            return res.status(400).json({
                error: 'Validation error',
                details: err.message
            });
        }

        if (err.response) {
            // Compiler service responded with error
            const status = err.response.status === 502 ? 503 : err.response.status;
            return res.status(status).json({
                error: 'Compiler service error',
                details: err.response.data || 'Unknown compiler error'
            });
        }

        if (err.request) {
            // No response from compiler
            return res.status(504).json({
                error: 'Compiler service timeout',
                details: 'The compiler service did not respond in time'
            });
        }

        // Other errors
        return res.status(500).json({
            error: 'Internal server error',
            details: err.message
        });
    }
};

const getSubmission = async (req, res) => {
    try {
        const { userId, quesId } = req.params;

        const Submission = mongoose.model('Submission');

        const submissions = await Submission.aggregate([
            {
                $match: {
                    userId: new mongoose.Types.ObjectId(userId),
                    quesId: String(quesId)
                }
            },
            { $sort: { createdAt: -1 } },
            { $limit: 50 },
            {
                $project: {
                    _id: 1,
                    Language: "$codelanguage",
                    Status: "$status",
                    "Execution Time": "$execution_time",
                    "Submission Time": "$createdAt",
                    sourceCode: "$sourceCode"
                }
            }
        ]);

        res.status(200).json(submissions);
    } catch (error) {
        console.error("Error in getting submission", error);
        res.status(500).send('Internal server error');
    }
}

const getStarterCode = async (req, res) => {
    try {
        const { quesId, language } = req.query;

        // ✅ Validate presence
        if (!quesId || !language) {
            return res.status(400).json({
                error: "Missing required query parameters: 'quesId' and 'language'."
            });
        }

        // ✅ Validate allowed languages
        const allowedLanguages = ['javascript', 'python', 'java', 'cpp'];
        if (!allowedLanguages.includes(language.toLowerCase())) {
            return res.status(400).json({
                error: `Invalid language. Allowed values are: ${allowedLanguages.join(', ')}.`
            });
        }

        // ✅ Optional: Validate quesId format (if ObjectId is expected elsewhere)
        if (typeof quesId !== 'string') {
            return res.status(400).json({
                error: "Invalid 'quesId'. It must be a string."
            });
        }

        const langKey = language.toLowerCase();
        const ProblemList = mongoose.model('ProblemList');
        const problem = await ProblemList.findOne({ quesId }, { starterCodes: 1 }).lean();
        if (problem?.starterCodes?.[langKey]) {
            return res.status(200).json({ code: problem.starterCodes[langKey] });
        }

        // Fallback to StarterCode collection
        const StarterCode = mongoose.model('StarterCode');
        const skeleton = await StarterCode.findOne({ quesId, language: langKey }).lean();
        if (skeleton?.code) {
            return res.status(200).json({ code: skeleton.code });
        }

        // Dynamic fallback generation
        const generatedCode = codeDriver.generateStarterCode(problem?.quesName || quesId, langKey);
        ProblemList.updateOne(
            { quesId },
            { $set: { [`starterCodes.${langKey}`]: generatedCode } }
        ).catch(() => {});

        return res.status(200).json({ code: generatedCode });
    } catch (error) {
        console.error("Error getting starter code:", error);
        return res.status(500).json({
            error: "Internal server error",
            details: error.message
        });
    }
};

const fetchComment = async (req, res) => {
    try {
        const { quesId, userId } = req.query;
        if (!quesId) {
            return res.status(400).json({ error: "Missing quesId in query" });
        }
        if (!userId) {
            return res.status(400).json({ error: "Missing userId in query" });
        }

        const Comment = mongoose.model("Comment");
        const User = mongoose.model("User");

        // Fetch logged-in user's minimal info (if needed separately)
        const userData = await User.findById(userId, { avatar: 1, name: 1 });

        // Fetch comments & populate author with name + avatar
        const comments = await Comment.find({ quesId, isDeleted: false })
            .populate("author", "avatar name") // populate correct field
            .sort({ createdAt: -1 });

        res.status(200).json({ success: true, comments, userData });
    } catch (error) {
        console.error("Error in fetchComment:", error);
        res.status(500).json({ error: "Server error while fetching comments" });
    }
};


const addComment = async (req, res) => {
    try {
        const { quesId, content, commentType, author, parentComment } = req.body;
        const Comment = mongoose.model("Comment");


        if (!quesId || !content || !commentType || !author) {
            return res.status(400).json({ error: "Missing required fields" });
        }

        const newComment = new Comment({
            quesId,
            content,
            type: commentType,
            author: author,
            parentComment: parentComment || null,
        });

        await newComment.save();

        res.status(201).json({ success: true, comment: 'comment add sucessfully' });
    } catch (error) {
        console.error("Error in addComment:", error);
        res.status(500).json({ error: "Server error while adding comment" });
    }
};
const editComment = async (req, res) => {
    try {
        const Comment = mongoose.model('Comment');
        const { id, content, type } = req.body;

        if (!id || !content) {
            return res.status(400).json({ error: "Missing required fields" });
        }

        const updated = await Comment.findOneAndUpdate(
            { _id: new mongoose.Types.ObjectId(id), isDeleted: false },
            { $set: { content, type: type, updatedAt: new Date() } },
            { new: true }
        );

        if (!updated) {
            return res.status(404).json({ error: "Comment not found" });
        }

        res.status(200).json({ success: true, updated });
    } catch (error) {
        console.error("Error editing comment:", error);
        res.status(500).json({ error: "Server error" });
    }
};

const deleteComment = async (req, res) => {
    try {
        const Comment = mongoose.model("Comment");
        const { id } = req.body;

        if (!id) {
            return res.status(400).json({ error: "Comment Id not found" });
        }
        const deletedComment = await Comment.findOneAndUpdate(
            { _id: id },
            { $set: { isDeleted: true } },
            { new: true }
        );

        if (!deletedComment) {
            return res.status(404).json({ error: "Comment not found" });
        }

        res.status(200).json({ message: "Comment deleted successfully", deletedComment });
    } catch (error) {
        console.error("Error deleting comment:", error);
        res.status(500).json({ error: "Server error" });
    }
};

const addLike = async (req, res) => {
    try {
        const Comment = mongoose.model("Comment");
        const { id, userId } = req.body;

        const comment = await Comment.findById(id);
        if (!comment) {
            return res.status(404).json({
                success: false,
                message: "Comment not found"
            });
        }

        const alreadyLiked = comment.likes.includes(userId);

        if (alreadyLiked) {
            // Remove like if already liked (toggle functionality)
            await Comment.findByIdAndUpdate(
                id,
                { $pull: { likes: userId } },
                { new: true }
            );

            return res.status(200).json({
                success: true,
                message: "Like removed",
                liked: false
            });
        } else {
            // Add like if not already liked
            await Comment.findByIdAndUpdate(
                id,
                { $addToSet: { likes: userId } }, // Using $addToSet to prevent duplicates
                { new: true }
            );

            return res.status(200).json({
                success: true,
                message: "Like added",
                liked: true
            });
        }
    } catch (error) {
        console.error("Error adding like:", error);
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

// admin

const addQuestion = async (req, res) => {
    try {
        const { question } = req.body;
        const { quesId, quesName, quesDesc, languages, hints, testcases, difficulty, tags, code, constraints } = question;
        if (!quesId || !quesName || !quesDesc || !languages || !hints || !testcases || !difficulty || !tags || !code || !constraints) {
            return res.status(400).json({ success: false, error: "Missing required fields" });
        }
        const ProblemList = mongoose.model('ProblemList');
        const TestCase = mongoose.model('TestCase');
        const Hint = mongoose.model('Hint');
        const StarterCode = mongoose.model('StarterCode');
        const starterCodesObj = {
            javascript: (code && code.javascript) || '',
            python: (code && code.python) || '',
            java: (code && code.java) || '',
            cpp: (code && code.cpp) || ''
        };
        const sampleExamples = (Array.isArray(testcases) ? testcases : []).slice(0, 3).map(tc => ({
            input: tc.input || '',
            output: tc.output || '',
            explaination: tc.explaination || ''
        }));
        const constraintsList = Array.isArray(constraints) ? constraints : (constraints ? [constraints] : []);
        const hintsList = Array.isArray(hints) ? hints : (hints ? [hints] : []);
        const { migrateHtmlAssetsToCloudinary } = require('../utils/Upload');
        const cleanedQuesDesc = await migrateHtmlAssetsToCloudinary(quesDesc);

        await ProblemList.findOneAndUpdate(
            { quesId: quesId },
            {
                $set: {
                    quesId: quesId,
                    quesName: quesName,
                    quesDesc: cleanedQuesDesc,
                    languages: languages,
                    difficulty: difficulty,
                    tags: tags,
                    constraints: constraintsList,
                    hints: hintsList,
                    starterCodes: starterCodesObj,
                    examples: sampleExamples,
                    createdAt: new Date(),
                    modifiedAt: new Date()
                }
            },
            { upsert: true, new: true }
        );

        await Hint.findOneAndUpdate(
            { quesId: quesId },
            {
                $set: {
                    quesId: quesId,
                    hints: hints,
                    createdAt: new Date(),
                }
            },
            {
                upsert: true, new: true
            }
        );
                await TestCase.deleteMany({ quesId: quesId });
        if (Array.isArray(testcases) && testcases.length > 0) {
            const tcDocs = testcases.map(tc => ({
                quesId: quesId,
                input: tc.input || '',
                output: tc.output || '',
                explaination: tc.explaination || '',
                memoryLimit: tc.memoryLimit || 256,
                timeLimit: tc.timeLimit || 1000
            }));
            await TestCase.insertMany(tcDocs);
        }
        for (const [language, starterCode] of Object.entries(code)) {
            await StarterCode.findOneAndUpdate(
                { quesId: quesId, language: language },
                {
                    $set: {
                        quesId: quesId,
                        language: language,
                        code: starterCode
                    }
                },
                { upsert: true, new: true }
            );
        }

        res.status(201).json({ success: true, message: "Question added successfully" });
    } catch (error) {
        console.error("error while adding question", error);
        res.status(500).json({ success: false, error: error.message });
    }
}


const saveCode = async (req, res) => {
    try {
        const userId = req.user?._id || req.body?.userId;
        const { quesId, language, code } = req.body || {};

        if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(401).json({ success: false, message: 'Unauthorized' });
        }
        if (!quesId || !language || typeof code !== 'string') {
            return res.status(400).json({ success: false, message: 'quesId, language, and code are required' });
        }

        const Code = mongoose.model('Code');
        const now = new Date();
        const saved = await Code.findOneAndUpdate(
            {
                userId: new mongoose.Types.ObjectId(userId),
                quesId: String(quesId),
                codelanguage: String(language).toLowerCase()
            },
            {
                $set: { code, modifiedAt: now },
                $setOnInsert: { createdAt: now }
            },
            { upsert: true, new: true }
        );

        return res.status(200).json({
            success: true,
            modifiedAt: saved.modifiedAt
        });
    } catch (error) {
        console.error('Error saving user code:', error);
        return res.status(500).json({ success: false, message: 'Failed to save code' });
    }
};

const getSavedCode = async (req, res) => {
    try {
        const userId = req.user?._id || req.query?.userId;
        const { quesId } = req.params;
        const language = String(req.query?.language || '').toLowerCase();

        if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(401).json({ success: false, message: 'Unauthorized' });
        }
        if (!quesId) {
            return res.status(400).json({ success: false, message: 'quesId is required' });
        }

        const Code = mongoose.model('Code');
        const filter = {
            userId: new mongoose.Types.ObjectId(userId),
            quesId: String(quesId)
        };
        if (language) {
            filter.codelanguage = language;
        }

        const saved = await Code.findOne(filter).sort({ modifiedAt: -1 }).lean();

        return res.status(200).json({
            success: true,
            code: saved ? saved.code : null,
            language: saved ? saved.codelanguage : null,
            modifiedAt: saved ? saved.modifiedAt : null
        });
    } catch (error) {
        console.error('Error fetching saved code:', error);
        return res.status(500).json({ success: false, message: 'Failed to load saved code' });
    }
};

const getUserProblemStats = async (req, res) => {
    try {
        const userId = req.user?._id || req.query?.userId;
        if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(401).json({ success: false, message: 'Unauthorized' });
        }

        const Submission = mongoose.model('Submission');
        const ProblemList = mongoose.model('ProblemList');
        const DailyStreak = mongoose.model('DailyStreak');

        const userObjId = new mongoose.Types.ObjectId(userId);

        const [subAgg, totalDiffAgg, streakDoc] = await Promise.all([
            Submission.aggregate([
                { $match: { userId: userObjId } },
                {
                    $group: {
                        _id: '$quesId',
                        hasAccepted: {
                            $max: { $cond: [{ $eq: ['$status', 'Accepted'] }, 1, 0] }
                        },
                        totalCount: { $sum: 1 },
                        acceptedCount: {
                            $sum: { $cond: [{ $eq: ['$status', 'Accepted'] }, 1, 0] }
                        }
                    }
                }
            ]),
            ProblemList.aggregate([
                {
                    $group: {
                        _id: { $toLower: '$difficulty' },
                        count: { $sum: 1 }
                    }
                }
            ]),
            DailyStreak.findOne({ userId: userObjId }, { currentStreak: 1, longestStreak: 1, totalDaysSolved: 1 }).lean()
        ]);

        const solvedQuesIds = [];
        const attemptedQuesIds = [];
        let totalSubmissions = 0;
        let acceptedSubmissions = 0;

        for (const row of subAgg) {
            totalSubmissions += row.totalCount || 0;
            acceptedSubmissions += row.acceptedCount || 0;
            if (row.hasAccepted === 1) {
                solvedQuesIds.push(String(row._id));
            } else {
                attemptedQuesIds.push(String(row._id));
            }
        }

        const totalByDiff = { easy: 0, medium: 0, hard: 0 };
        for (const d of totalDiffAgg) {
            if (d._id === 'easy' || d._id === 'medium' || d._id === 'hard') {
                totalByDiff[d._id] = d.count;
            }
        }
        const totalProblems = totalByDiff.easy + totalByDiff.medium + totalByDiff.hard;

        const solvedByDiff = { easy: 0, medium: 0, hard: 0 };
        if (solvedQuesIds.length > 0) {
            const solvedDiffAgg = await ProblemList.aggregate([
                { $match: { quesId: { $in: solvedQuesIds } } },
                {
                    $group: {
                        _id: { $toLower: '$difficulty' },
                        count: { $sum: 1 }
                    }
                }
            ]);
            for (const d of solvedDiffAgg) {
                if (d._id === 'easy' || d._id === 'medium' || d._id === 'hard') {
                    solvedByDiff[d._id] = d.count;
                }
            }
        }

        const acceptanceRate = totalSubmissions > 0
            ? Number(((acceptedSubmissions / totalSubmissions) * 100).toFixed(1))
            : 0;

        let rankInfo = null;
        try {
            const LeaderboardService = require('../services/leaderboard.service');
            rankInfo = await LeaderboardService.getUserRank(userId);
        } catch (rankErr) {
            console.error('Error computing user rank:', rankErr.message);
        }

        return res.status(200).json({
            success: true,
            data: {
                solvedCount: solvedQuesIds.length,
                totalProblems,
                attemptingCount: attemptedQuesIds.length,
                totalSubmissions,
                acceptedSubmissions,
                acceptanceRate,
                solvedQuesIds,
                attemptedQuesIds,
                rankInfo,
                difficulty: {
                    easy: { solved: solvedByDiff.easy, total: totalByDiff.easy },
                    medium: { solved: solvedByDiff.medium, total: totalByDiff.medium },
                    hard: { solved: solvedByDiff.hard, total: totalByDiff.hard }
                },
                streak: {
                    currentStreak: streakDoc?.currentStreak || 0,
                    longestStreak: streakDoc?.longestStreak || 0,
                    totalDaysSolved: streakDoc?.totalDaysSolved || 0
                }
            }
        });
    } catch (error) {
        console.error('Error fetching user problem stats:', error);
        return res.status(500).json({ success: false, message: 'Failed to load user problem stats' });
    }
};

problemController.getAllProblems = getAllProblems;
problemController.fetchComment = fetchComment
problemController.addComment = addComment
problemController.editComment = editComment
problemController.deleteComment = deleteComment
problemController.getEditorialById = getEditorialById;
problemController.run = run;
problemController.submit = submit;
problemController.getSubmission = getSubmission;
problemController.getStarterCode = getStarterCode;
problemController.saveCode = saveCode;
problemController.getSavedCode = getSavedCode;
problemController.getUserProblemStats = getUserProblemStats;
problemController.getProblemById = getProblemById;
problemController.addLike = addLike;
problemController.addQuestion = addQuestion;
problemController.getProblemTopics = getProblemTopics;

module.exports = problemController;