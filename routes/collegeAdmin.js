const router = require('express').Router();
const Authenicated = require('../middlewares/Auth');
const collegeAdminAuth = require('../middlewares/collegeAdminAuth');
const { requireCollegeAdmin } = collegeAdminAuth;
const collegeAdminController = require('../controllers/collegeAdminController');

// Allows Super Admin ('admin'), College Admin ('college_admin'), and Teacher ('teacher')
router.use(Authenicated, collegeAdminAuth);

// College Profile Setup / Link (College Admin & Super Admin only)
router.post('/setup', requireCollegeAdmin, collegeAdminController.setupCollege);

// Teacher Management (College Admin & Super Admin only)
router.get('/teachers', requireCollegeAdmin, collegeAdminController.getTeachers);
router.post('/teachers', requireCollegeAdmin, collegeAdminController.createTeacher);
router.delete('/teachers/:teacherId', requireCollegeAdmin, collegeAdminController.removeTeacher);

// College Overview & Top Students (Viewable by Teacher, College Admin, Super Admin)
router.get('/overview', collegeAdminController.getOverview);

// College-Scoped Contests (Teachers can view; only College Admin & Super Admin can create/edit/remove)
router.get('/contests', collegeAdminController.getContests);
router.post('/contests', requireCollegeAdmin, collegeAdminController.createContest);
router.put('/contests/:contestId', requireCollegeAdmin, collegeAdminController.updateContest);
router.delete('/contests/:contestId', requireCollegeAdmin, collegeAdminController.deleteContest);

// Contest Report, KPIs, Leaderboard & Student Code Submissions (Viewable by Teacher, College Admin, Super Admin)
router.get('/contests/:contestId/report', collegeAdminController.getContestReport);
router.get('/contests/:contestId/submissions', collegeAdminController.getContestSubmissions);

// Manual Grading, Code Evaluation & Anti-Cheat Disqualification (Allowed for Teacher, College Admin, Super Admin)
router.patch('/submissions/:submissionId/grade', collegeAdminController.gradeSubmission);

module.exports = router;

