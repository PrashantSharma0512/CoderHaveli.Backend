const adminController = require('../controllers/adminController');
const Authenicated = require('../middlewares/Auth');
const adminAuth = require('../middlewares/adminAuth');

const router = require('express').Router();
router.use(Authenicated, adminAuth);

router.get('/dashboard', Authenicated, adminController.Dashboard)
router.get('/questions', Authenicated, adminController.Questions)
router.get('/submissions', Authenicated, adminController.AllSubmissions);
router.get('/users', Authenicated, adminController.AllUsers);
router.get('/approaches', Authenicated, adminController.Approaches);
router.get('/get-approach', Authenicated, adminController.getApproach);
router.post('/save-approach', Authenicated, adminController.saveApproach);
router.delete('/delete-approach', Authenicated, adminController.deleteApproach);
router.get('/coins/overview', Authenicated, adminController.getCoinsOverview);
router.post('/coins/adjust', Authenicated, adminController.adjustUserCoins);
router.put('/coins/config', Authenicated, adminController.updateCoinsConfig);
router.get('/privacy-policy', Authenicated, adminController.getPrivacyPolicy);
router.put('/privacy-policy', Authenicated, adminController.updatePrivacyPolicy);

// Course & Content Management
router.get('/courses', Authenicated, adminController.getCourses);
router.get('/courses/:id', Authenicated, adminController.getCourseById);
router.post('/courses', Authenicated, adminController.createCourse);
router.put('/courses/:id', Authenicated, adminController.updateCourse);
router.delete('/courses/:id', Authenicated, adminController.deleteCourse);

// Question Bank Management (Independent & Reusable Across Courses)
router.get('/question-bank', Authenicated, adminController.getQuestionBank);
router.post('/question-bank', Authenicated, adminController.createQuestionBankItem);
router.put('/question-bank/:id', Authenicated, adminController.updateQuestionBankItem);
router.delete('/question-bank/:id', Authenicated, adminController.deleteQuestionBankItem);

// Super Admin: College Admin Management
router.get('/college-admins', Authenicated, adminController.getCollegeAdmins);
router.post('/college-admins', Authenicated, adminController.createCollegeAdmin);
router.delete('/college-admins/:id', Authenicated, adminController.removeCollegeAdmin);

module.exports = router