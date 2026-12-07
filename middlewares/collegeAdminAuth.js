const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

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

        if (role !== 'admin' && role !== 'college_admin') {
            return res.status(403).json({
                success: false,
                message: 'Forbidden: College Admin or Super Admin access required'
            });
        }

        const User = mongoose.model('User');
        const dbUser = await User.findById(userId).select('_id role college name email').populate('college', 'name code emailDomains city');
        if (!dbUser) {
            return res.status(401).json({ success: false, message: 'User not found' });
        }

        if (dbUser.role !== 'admin' && dbUser.role !== 'college_admin') {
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

module.exports = collegeAdminAuth;

