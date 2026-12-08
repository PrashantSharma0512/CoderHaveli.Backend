const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

const ALLOWED_ROLES = new Set(['admin', 'college_admin', 'teacher']);

/**
 * Authenticates Super Admin ('admin'), College Admin ('college_admin'), and Teacher ('teacher')
 * for college portal routes, attaching college scope to req.user.
 */
const collegeAdminAuth = async (req, res, next) => {
    try {
        let userId = req.user?._id || req.user?.userId;
        let role = req.user?.role;

        if (!userId) {
            const authHeader = req.headers['authorization'];
            const token = authHeader?.split(' ')[1];
            if (!token) {
                return res.status(401).json({ success: false, message: 'Authentication token required' });
            }
            const decoded = jwt.verify(token, process.env.ACCESS_SECRET);
            userId = decoded.userId;
            role = decoded.role;
        }

        if (!ALLOWED_ROLES.has(role)) {
            return res.status(403).json({
                success: false,
                message: 'Forbidden: College Admin, Teacher, or Super Admin access required'
            });
        }

        const User = mongoose.model('User');
        const dbUser = await User.findById(userId)
            .select('_id role college name email')
            .populate('college', 'name code emailDomains city');
        if (!dbUser) {
            return res.status(401).json({ success: false, message: 'User not found' });
        }

        if (!ALLOWED_ROLES.has(dbUser.role)) {
            return res.status(403).json({ success: false, message: 'Forbidden: Insufficient privileges' });
        }

        req.user = {
            _id: dbUser._id,
            role: dbUser.role,
            college: dbUser.college?._id || null,
            collegeInfo: dbUser.college || null,
            name: dbUser.name,
            email: dbUser.email
        };

        next();
    } catch (err) {
        return res.status(403).json({ success: false, message: 'Invalid or expired token' });
    }
};

/**
 * Restricts write/management actions (college setup, contest CRUD, teacher management)
 * to College Admin ('college_admin') and Super Admin ('admin'). Teachers are read/evaluate only.
 */
const requireCollegeAdmin = (req, res, next) => {
    if (!req.user || (req.user.role !== 'admin' && req.user.role !== 'college_admin')) {
        return res.status(403).json({
            success: false,
            message: 'Forbidden: Only College Admin or Super Admin can perform this action'
        });
    }
    next();
};

collegeAdminAuth.requireCollegeAdmin = requireCollegeAdmin;

module.exports = collegeAdminAuth;

