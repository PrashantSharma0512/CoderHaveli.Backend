const mongoose = require('mongoose');

const collegeAdminController = {};

function buildCollegeScopeFilter(req) {
    if (req.user.role === 'admin') {
        return { college: { $ne: null } };
    }
    return { college: req.user.college };
}

async function assertContestAccess(req, contestId) {
    if (!mongoose.Types.ObjectId.isValid(contestId)) {
        const err = new Error('Invalid contest ID');
        err.status = 400;
        throw err;
    }
    const Contest = mongoose.model('Contest');
    const contest = await Contest.findById(contestId);
    if (!contest) {
        const err = new Error('Contest not found');
        err.status = 404;
        throw err;
    }
    if (req.user.role !== 'admin') {
        if (!req.user.college || String(contest.college) !== String(req.user.college)) {
            const err = new Error('Forbidden: You can only manage contests for your own college');
            err.status = 403;
            throw err;
        }
    }
    return contest;
}

async function getActiveCollegeParticipantLimit(userId, role) {
    if (role === 'admin') return 10000;
    const ContestPassPurchase = mongoose.model('ContestPassPurchase');
    const now = new Date();
    const activePass = await ContestPassPurchase.findOne({
        user: userId,
        status: 'active',
        $or: [{ validUntil: null }, { validUntil: { $gt: now } }]
    })
        .populate('plan')
        .sort({ createdAt: -1 });

    if (activePass?.plan?.participantLimit) {
        return activePass.plan.participantLimit;
    }
    // Default college coordinator cap if assigned directly by Super Admin
    return 250;
}

/**
 * Setup or link a College for the authenticated college_admin / admin
 */
collegeAdminController.setupCollege = async (req, res) => {
    try {
        const College = mongoose.model('College');
        const User = mongoose.model('User');
        const { name, code, city = '', emailDomains = [] } = req.body || {};

        if (!name || !code) {
            return res.status(400).json({ success: false, message: 'College name and code are required' });
        }

        const normalizedCode = String(code).trim().toUpperCase();
        let college = await College.findOne({ code: normalizedCode });
        if (!college) {
            college = await College.create({
                name: String(name).trim(),
                code: normalizedCode,
                city: String(city).trim(),
                emailDomains: Array.isArray(emailDomains) ? emailDomains : [],
                createdBy: req.user._id
            });
        }

        await User.findByIdAndUpdate(req.user._id, {
            $set: { college: college._id }
        });

        return res.status(200).json({ success: true, message: 'College linked successfully', data: college });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

/**
 * GET /api/college-admin/overview
 * Returns college info, plan quota, aggregate KPIs, and Top College Students across all college contests.
 */
collegeAdminController.getOverview = async (req, res) => {
    try {
        const Contest = mongoose.model('Contest');
        const ContestRegistration = mongoose.model('ContestRegistration');
        const ContestSubmission = mongoose.model('ContestSubmission');
        const ContestScore = mongoose.model('ContestScore');

        if ((req.user.role === 'college_admin' || req.user.role === 'teacher') && !req.user.college) {
            return res.status(200).json({
                success: true,
                needsCollegeSetup: req.user.role === 'college_admin',
                data: {
                    college: null,
                    participantLimit: await getActiveCollegeParticipantLimit(req.user._id, req.user.role),
                    stats: { totalContests: 0, totalRegistrations: 0, totalSubmissions: 0, flaggedSubmissions: 0 },
                    topStudents: []
                }
            });
        }

        const scopeFilter = buildCollegeScopeFilter(req);
        const contests = await Contest.find({ ...scopeFilter, status: { $ne: 'disabled' } }).select('_id title status startTime endTime').lean();
        const contestIds = contests.map((c) => c._id);

        const [totalRegistrations, totalSubmissions, flaggedSubmissions, topStudentsAgg] = await Promise.all([
            ContestRegistration.countDocuments({ contest: { $in: contestIds } }),
            ContestSubmission.countDocuments({ contest: { $in: contestIds } }),
            ContestSubmission.countDocuments({ contest: { $in: contestIds }, isCheatingFlagged: true }),
            ContestScore.aggregate([
                { $match: { contest: { $in: contestIds }, disqualified: { $ne: true } } },
                {
                    $group: {
                        _id: '$user',
                        totalScore: { $sum: '$totalScore' },
                        totalSolved: { $sum: '$problemsSolved' },
                        contestsPlayed: { $sum: 1 },
                        avgPenalty: { $avg: '$penaltyTime' }
                    }
                },
                { $sort: { totalScore: -1, totalSolved: -1, avgPenalty: 1 } },
                { $limit: 10 },
                {
                    $lookup: {
                        from: 'users',
                        localField: '_id',
                        foreignField: '_id',
                        as: 'user'
                    }
                },
                { $unwind: '$user' },
                {
                    $project: {
                        _id: 0,
                        userId: '$_id',
                        name: '$user.name',
                        email: '$user.email',
                        username: '$user.username',
                        rollNumber: '$user.rollNumber',
                        department: '$user.department',
                        avatar: '$user.avatar',
                        totalScore: 1,
                        totalSolved: 1,
                        contestsPlayed: 1
                    }
                }
            ])
        ]);

        const participantLimit = await getActiveCollegeParticipantLimit(req.user._id, req.user.role);

        return res.status(200).json({
            success: true,
            needsCollegeSetup: false,
            data: {
                college: req.user.collegeInfo,
                participantLimit,
                stats: {
                    totalContests: contests.length,
                    totalRegistrations,
                    totalSubmissions,
                    flaggedSubmissions
                },
                topStudents: topStudentsAgg
            }
        });
    } catch (error) {
        console.error('College admin overview error:', error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

/**
 * GET /api/college-admin/contests
 */
collegeAdminController.getContests = async (req, res) => {
    try {
        if (req.user.role === 'college_admin' && !req.user.college) {
            return res.status(200).json({ success: true, data: [] });
        }
        const Contest = mongoose.model('Contest');
        const ContestRegistration = mongoose.model('ContestRegistration');
        const scopeFilter = buildCollegeScopeFilter(req);

        const contests = await Contest.find({ ...scopeFilter, status: { $ne: 'disabled' } })
            .populate('college', 'name code')
            .sort({ startTime: -1 })
            .lean();

        const enriched = await Promise.all(
            contests.map(async (c) => {
                const registeredCount = await ContestRegistration.countDocuments({ contest: c._id });
                return { ...c, registeredCount };
            })
        );

        return res.status(200).json({ success: true, data: enriched });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

/**
 * POST /api/college-admin/contests
 */
collegeAdminController.createContest = async (req, res) => {
    try {
        if (!req.user.college && req.user.role !== 'admin') {
            return res.status(400).json({ success: false, message: 'Please link your college profile first' });
        }

        const Contest = mongoose.model('Contest');
        const {
            title,
            description,
            detailedDescription = '',
            difficulty = 'All Levels',
            startTime,
            endTime,
            accessCode = '',
            allowedEmailDomains = [],
            maxParticipants = 0,
            problems = [],
            rules,
            collegeId
        } = req.body || {};

        if (!title || !description || !startTime || !endTime) {
            return res.status(400).json({ success: false, message: 'Title, description, startTime, and endTime are required' });
        }

        const targetCollege = req.user.role === 'admin' && collegeId ? collegeId : req.user.college;
        if (!targetCollege) {
            return res.status(400).json({ success: false, message: 'College ID is required for college contests' });
        }

        const planLimit = await getActiveCollegeParticipantLimit(req.user._id, req.user.role);
        const requestedLimit = Number(maxParticipants) || planLimit;
        const effectiveLimit = Math.min(requestedLimit, planLimit);

        const slugBase = String(title)
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/(^-|-$)/g, '');
        const slug = `${slugBase}-${Date.now().toString(36)}`;

        const now = new Date();
        const start = new Date(startTime);
        const end = new Date(endTime);
        const status = now >= start && now <= end ? 'live' : now < start ? 'scheduled' : 'ended';

        const created = await Contest.create({
            title: String(title).trim(),
            slug,
            description: String(description).trim(),
            detailedDescription,
            contestType: 'private',
            visibility: 'private',
            difficulty,
            status,
            startTime: start,
            endTime: end,
            accessCode: accessCode ? String(accessCode).trim() : null,
            college: targetCollege,
            allowedEmailDomains: Array.isArray(allowedEmailDomains)
                ? allowedEmailDomains.map((d) => String(d).trim().toLowerCase()).filter(Boolean)
                : [],
            maxParticipants: effectiveLimit,
            participantLimit: effectiveLimit,
            problems: Array.isArray(problems) ? problems : [],
            ...(rules ? { rules } : {}),
            createdBy: req.user._id,
            host: req.user._id,
            generatedBy: 'college_admin'
        });

        return res.status(201).json({ success: true, message: 'College contest created', data: created });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

/**
 * PUT /api/college-admin/contests/:contestId
 */
collegeAdminController.updateContest = async (req, res) => {
    try {
        const contest = await assertContestAccess(req, req.params.contestId);
        const { title, description, startTime, endTime, accessCode, allowedEmailDomains, maxParticipants, status, problems } = req.body || {};

        if (title !== undefined) contest.title = String(title).trim();
        if (description !== undefined) contest.description = String(description).trim();
        if (startTime !== undefined) contest.startTime = new Date(startTime);
        if (endTime !== undefined) contest.endTime = new Date(endTime);
        if (accessCode !== undefined) contest.accessCode = accessCode ? String(accessCode).trim() : null;
        if (Array.isArray(allowedEmailDomains)) contest.allowedEmailDomains = allowedEmailDomains;
        if (status !== undefined) contest.status = status;
        if (Array.isArray(problems)) contest.problems = problems;
        if (maxParticipants !== undefined) {
            const planLimit = await getActiveCollegeParticipantLimit(req.user._id, req.user.role);
            contest.maxParticipants = Math.min(Number(maxParticipants) || planLimit, planLimit);
            contest.participantLimit = contest.maxParticipants;
        }

        await contest.save();
        return res.status(200).json({ success: true, message: 'Contest updated', data: contest });
    } catch (error) {
        return res.status(error.status || 500).json({ success: false, message: error.message });
    }
};

/**
 * DELETE /api/college-admin/contests/:contestId
 */
collegeAdminController.deleteContest = async (req, res) => {
    try {
        const contest = await assertContestAccess(req, req.params.contestId);
        contest.status = 'disabled';
        contest.disabledAt = new Date();
        await contest.save();
        return res.status(200).json({ success: true, message: 'Contest removed' });
    } catch (error) {
        return res.status(error.status || 500).json({ success: false, message: error.message });
    }
};

/**
 * GET /api/college-admin/contests/:contestId/report
 * Detailed KPIs, problem solve rates, language breakdown, and top students for this college contest.
 */
collegeAdminController.getContestReport = async (req, res) => {
    try {
        const contest = await assertContestAccess(req, req.params.contestId);
        await contest.populate('problems.problem', 'quesId quesName difficulty');

        const ContestRegistration = mongoose.model('ContestRegistration');
        const ContestSubmission = mongoose.model('ContestSubmission');
        const ContestScore = mongoose.model('ContestScore');

        const [registrations, submissions, scores] = await Promise.all([
            ContestRegistration.find({ contest: contest._id }).populate('user', 'name email rollNumber department').lean(),
            ContestSubmission.find({ contest: contest._id }).lean(),
            ContestScore.find({ contest: contest._id })
                .populate('user', 'name email username rollNumber department')
                .sort({ disqualified: 1, totalScore: -1, penaltyTime: 1, lastAcceptedAt: 1 })
                .lean()
        ]);

        const totalRegistered = registrations.length;
        const activeUserIds = new Set(submissions.map((s) => String(s.user)));
        const activeParticipants = activeUserIds.size;
        const participationRate = totalRegistered > 0 ? Math.round((activeParticipants / totalRegistered) * 100) : 0;

        const acceptedSubmissions = submissions.filter((s) => s.verdict === 'Accepted').length;
        const acceptanceRate = submissions.length > 0 ? Math.round((acceptedSubmissions / submissions.length) * 100) : 0;
        const flaggedCount = submissions.filter((s) => s.isCheatingFlagged).length;
        const disqualifiedCount = scores.filter((s) => s.disqualified).length;

        const validScores = scores.filter((s) => !s.disqualified).map((s) => s.totalScore || 0);
        const highestScore = validScores.length ? Math.max(...validScores) : 0;
        const averageScore = validScores.length
            ? Math.round((validScores.reduce((a, b) => a + b, 0) / validScores.length) * 10) / 10
            : 0;
        const sortedScores = [...validScores].sort((a, b) => a - b);
        const medianScore = sortedScores.length ? sortedScores[Math.floor(sortedScores.length / 2)] : 0;

        // Problem-wise solve rate
        const problemStats = (contest.problems || []).map((p) => {
            const probId = String(p.problem?._id || p.problem);
            const probSubs = submissions.filter((s) => String(s.problem) === probId);
            const solvers = new Set(probSubs.filter((s) => s.verdict === 'Accepted').map((s) => String(s.user)));
            return {
                problemId: probId,
                title: p.problem?.quesName || 'Problem',
                difficulty: p.problem?.difficulty || 'Medium',
                points: p.points || 100,
                attempts: probSubs.length,
                solvedCount: solvers.size,
                solveRate: activeParticipants > 0 ? Math.round((solvers.size / activeParticipants) * 100) : 0
            };
        });

        // Language breakdown
        const languageMap = {};
        for (const s of submissions) {
            const lang = s.language || 'unknown';
            if (!languageMap[lang]) languageMap[lang] = { language: lang, total: 0, accepted: 0 };
            languageMap[lang].total++;
            if (s.verdict === 'Accepted') languageMap[lang].accepted++;
        }

        const regMap = new Map(registrations.map((r) => [String(r.user?._id), r]));
        const leaderboardRows = scores.map((sc, idx) => {
            const reg = regMap.get(String(sc.user?._id));
            return {
                rank: sc.disqualified ? null : idx + 1,
                userId: sc.user?._id,
                name: sc.user?.name || 'Student',
                email: sc.user?.email || '',
                rollNumber: reg?.rollNumber || sc.user?.rollNumber || '-',
                department: reg?.department || sc.user?.department || '-',
                totalScore: sc.totalScore || 0,
                problemsSolved: sc.problemsSolved || 0,
                penaltyTime: sc.penaltyTime || 0,
                manualAdjustment: sc.manualAdjustment || 0,
                disqualified: Boolean(sc.disqualified),
                disqualificationReason: sc.disqualificationReason || ''
            };
        });

        return res.status(200).json({
            success: true,
            data: {
                contest: {
                    _id: contest._id,
                    title: contest.title,
                    status: contest.status,
                    startTime: contest.startTime,
                    endTime: contest.endTime,
                    accessCode: contest.accessCode,
                    maxParticipants: contest.maxParticipants
                },
                kpis: {
                    totalRegistered,
                    activeParticipants,
                    participationRate,
                    totalSubmissions: submissions.length,
                    acceptedSubmissions,
                    acceptanceRate,
                    highestScore,
                    averageScore,
                    medianScore,
                    flaggedCount,
                    disqualifiedCount
                },
                problemStats,
                languageBreakdown: Object.values(languageMap),
                leaderboard: leaderboardRows,
                topStudents: leaderboardRows.filter((r) => !r.disqualified).slice(0, 5)
            }
        });
    } catch (error) {
        return res.status(error.status || 500).json({ success: false, message: error.message });
    }
};

/**
 * GET /api/college-admin/contests/:contestId/submissions
 * Returns all submissions (including sourceCode & integrity flags) for code review and manual grading.
 */
collegeAdminController.getContestSubmissions = async (req, res) => {
    try {
        const contest = await assertContestAccess(req, req.params.contestId);
        const ContestSubmission = mongoose.model('ContestSubmission');

        const { verdict = '', flaggedOnly = 'false' } = req.query;
        const filter = { contest: contest._id };
        if (verdict && verdict !== 'all') filter.verdict = verdict;
        if (flaggedOnly === 'true') filter.isCheatingFlagged = true;

        const submissions = await ContestSubmission.find(filter)
            .populate('user', 'name email username rollNumber department')
            .populate('problem', 'quesId quesName difficulty')
            .sort({ submittedAt: -1 })
            .limit(300)
            .lean();

        return res.status(200).json({ success: true, data: submissions });
    } catch (error) {
        return res.status(error.status || 500).json({ success: false, message: error.message });
    }
};

/**
 * PATCH /api/college-admin/submissions/:submissionId/grade
 * Manual grading / cheating flag / disqualification with automatic ContestScore & AuditLog update.
 */
collegeAdminController.gradeSubmission = async (req, res) => {
    try {
        const { submissionId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(submissionId)) {
            return res.status(400).json({ success: false, message: 'Invalid submission ID' });
        }

        const ContestSubmission = mongoose.model('ContestSubmission');
        const ContestScore = mongoose.model('ContestScore');
        const ContestAuditLog = mongoose.model('ContestAuditLog');

        const submission = await ContestSubmission.findById(submissionId);
        if (!submission) {
            return res.status(404).json({ success: false, message: 'Submission not found' });
        }

        // Verify college ownership
        const contest = await assertContestAccess(req, submission.contest);

        const {
            manualScore,
            isCheatingFlagged,
            isDisqualified,
            gradingNote = ''
        } = req.body || {};

        const prevScore = submission.manualScore !== null && submission.manualScore !== undefined
            ? submission.manualScore
            : submission.score;

        if (manualScore !== undefined && manualScore !== null) {
            submission.manualScore = Number(manualScore);
        }
        if (typeof isCheatingFlagged === 'boolean') {
            submission.isCheatingFlagged = isCheatingFlagged;
        }
        if (typeof isDisqualified === 'boolean') {
            submission.isDisqualified = isDisqualified;
            if (isDisqualified) {
                submission.manualScore = 0;
                submission.isCheatingFlagged = true;
            }
        }
        submission.gradingNote = String(gradingNote || '');
        submission.gradedBy = req.user._id;
        submission.gradedAt = new Date();
        await submission.save();

        // Update ContestScore for this user in this contest
        let scoreDoc = await ContestScore.findOne({ contest: contest._id, user: submission.user });
        if (!scoreDoc) {
            scoreDoc = new ContestScore({
                contest: contest._id,
                user: submission.user,
                totalScore: 0,
                problemsSolved: 0,
                penaltyTime: 0,
                problemScores: []
            });
        }

        if (typeof isDisqualified === 'boolean') {
            scoreDoc.disqualified = isDisqualified;
            scoreDoc.disqualificationReason = isDisqualified ? (gradingNote || 'Disqualified for malpractice') : null;
            if (isDisqualified) {
                scoreDoc.totalScore = 0;
            }
        }

        if (!scoreDoc.disqualified && manualScore !== undefined && manualScore !== null) {
            const delta = Number(manualScore) - Number(prevScore || 0);
            scoreDoc.manualAdjustment = (scoreDoc.manualAdjustment || 0) + delta;
            scoreDoc.totalScore = Math.max(0, (scoreDoc.totalScore || 0) + delta);
        }

        scoreDoc.gradedBy = req.user._id;
        scoreDoc.gradedAt = new Date();
        await scoreDoc.save();

        // Audit trail
        try {
            await ContestAuditLog.create({
                contest: contest._id,
                actor: req.user._id,
                action: isDisqualified ? 'DISQUALIFY_PARTICIPANT' : 'MANUAL_GRADE_SUBMISSION',
                details: {
                    submissionId: submission._id,
                    targetUser: submission.user,
                    manualScore: submission.manualScore,
                    isCheatingFlagged: submission.isCheatingFlagged,
                    isDisqualified: submission.isDisqualified,
                    gradingNote: submission.gradingNote
                }
            });
        } catch (auditErr) {
            console.warn('Audit log write skipped:', auditErr.message);
        }

        return res.status(200).json({
            success: true,
            message: isDisqualified ? 'Participant disqualified and leaderboard updated' : 'Submission graded and score updated',
            data: { submission, score: scoreDoc }
        });
    } catch (error) {
        return res.status(error.status || 500).json({ success: false, message: error.message });
    }
};

/**
 * GET /api/college-admin/teachers
 * Lists all teachers belonging to the college admin's college (or all/filtered for Super Admin).
 */
collegeAdminController.getTeachers = async (req, res) => {
    try {
        const User = mongoose.model('User');
        const filter = { role: 'teacher', isDeleted: false };

        if (req.user.role !== 'admin') {
            if (!req.user.college) {
                return res.status(400).json({ success: false, message: 'Please setup your college profile first' });
            }
            filter.college = req.user.college;
        } else if (req.query.collegeId && mongoose.Types.ObjectId.isValid(req.query.collegeId)) {
            filter.college = req.query.collegeId;
        }

        const teachers = await User.find(filter)
            .select('name email username phone department college isVerified createdAt')
            .populate('college', 'name code')
            .sort({ createdAt: -1 })
            .lean();

        return res.status(200).json({ success: true, data: teachers });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

/**
 * POST /api/college-admin/teachers
 * College Admin (or Super Admin) creates a new teacher or promotes an existing user to teacher for their college.
 */
collegeAdminController.createTeacher = async (req, res) => {
    try {
        const { createOrAssignCollegeRoleUser } = require('../utils/userCreation');
        const { name, email, password, phone, department = '', collegeId } = req.body || {};

        let targetCollegeId = req.user.college;
        if (req.user.role === 'admin' && collegeId) {
            if (!mongoose.Types.ObjectId.isValid(collegeId)) {
                return res.status(400).json({ success: false, message: 'Invalid collegeId' });
            }
            targetCollegeId = new mongoose.Types.ObjectId(collegeId);
        }

        if (!targetCollegeId) {
            return res.status(400).json({
                success: false,
                message: 'Please setup/link your college before adding teachers'
            });
        }

        const { user, created } = await createOrAssignCollegeRoleUser({
            email,
            name,
            password,
            phone,
            department,
            role: 'teacher',
            collegeId: targetCollegeId,
            allowPromoteFromRoles: ['user']
        });

        return res.status(created ? 201 : 200).json({
            success: true,
            message: created ? 'Teacher created successfully' : 'Existing user assigned as Teacher',
            data: user
        });
    } catch (error) {
        return res.status(error.status || 500).json({ success: false, message: error.message });
    }
};

/**
 * DELETE /api/college-admin/teachers/:teacherId
 * Removes the teacher role from a user within the college admin's college.
 */
collegeAdminController.removeTeacher = async (req, res) => {
    try {
        const User = mongoose.model('User');
        const { teacherId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(teacherId)) {
            return res.status(400).json({ success: false, message: 'Invalid teacher ID' });
        }

        const filter = { _id: teacherId, role: 'teacher', isDeleted: false };
        if (req.user.role !== 'admin') {
            if (!req.user.college) {
                return res.status(403).json({ success: false, message: 'Forbidden: College not linked' });
            }
            filter.college = req.user.college;
        }

        const updated = await User.findOneAndUpdate(
            filter,
            { $set: { role: 'user', college: null, modifiedAt: new Date() } },
            { new: true }
        ).select('name email role college');

        if (!updated) {
            return res.status(404).json({ success: false, message: 'Teacher not found in your college' });
        }

        return res.status(200).json({
            success: true,
            message: 'Teacher removed successfully',
            data: updated
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

module.exports = collegeAdminController;

