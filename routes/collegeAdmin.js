const router = require('express').Router();
const Authenicated = require('../middlewares/Auth');
const collegeAdminAuth = require('../middlewares/collegeAdminAuth');
const collegeAdminController = require('../controllers/collegeAdminController');

router.use(Authenicated, collegeAdminAuth);

// College Profile Setup / Link
router.post('/setup', collegeAdminController.setupCollege);

// College Overview & Top Students
router.get('/overview', collegeAdminController.getOverview);

// College-Scoped Contests CRUD
router.get('/contests', collegeAdminController.getContests);
router.post('/contests', collegeAdminController.createContest);
router.put('/contests/:contestId', collegeAdminController.updateContest);
router.delete('/contests/:contestId', collegeAdminController.deleteContest);

// Contest Report, KPIs, Leaderboard & Submissions
router.get('/contests/:contestId/report', collegeAdminController.getContestReport);
router.get('/contests/:contestId/submissions', collegeAdminController.getContestSubmissions);

// Manual Grading & Anti-Cheat Disqualification
router.patch('/submissions/:submissionId/grade', collegeAdminController.gradeSubmission);

module.exports = router;

