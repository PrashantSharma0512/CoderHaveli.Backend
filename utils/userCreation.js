const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');

async function generateUniqueUsername(name) {
    const User = mongoose.model('User');
    const baseRaw = String(name || 'user').toLowerCase().replace(/[^a-z0-9]/g, '');
    const baseUsername = baseRaw || 'user';
    const regex = new RegExp(`^${baseUsername}\\d*$`, 'i');
    const existingUsers = await User.find({ username: regex }).select('username').lean();
    const existingUsernames = new Set(
        existingUsers.map((u) => (u.username || '').toLowerCase()).filter(Boolean)
    );

    if (!existingUsernames.has(baseUsername)) return baseUsername;

    let counter = 1;
    while (existingUsernames.has(`${baseUsername}${counter}`)) counter++;
    return `${baseUsername}${counter}`;
}

/**
 * Creates a new user with the target college role, or promotes an existing user
 * if their current role is in `allowPromoteFromRoles`.
 */
async function createOrAssignCollegeRoleUser({
    email,
    name,
    password,
    phone,
    department = '',
    role,
    collegeId,
    allowPromoteFromRoles = ['user']
}) {
    const User = mongoose.model('User');
    const normalizedEmail = String(email || '').trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        const err = new Error('Valid email is required');
        err.status = 400;
        throw err;
    }

    const existing = await User.findOne({ email: normalizedEmail, isDeleted: false });
    if (existing) {
        if (!allowPromoteFromRoles.includes(existing.role)) {
            const err = new Error(`User already exists with role "${existing.role}" and cannot be reassigned`);
            err.status = 409;
            throw err;
        }

        existing.role = role;
        existing.college = collegeId || null;
        if (department) existing.department = String(department).trim();
        existing.modifiedAt = new Date();
        await existing.save();

        const sanitized = existing.toObject();
        delete sanitized.password;
        delete sanitized.refreshToken;
        return { user: sanitized, created: false };
    }

    if (!name || !String(name).trim()) {
        const err = new Error('Name is required when creating a new user');
        err.status = 400;
        throw err;
    }
    if (!password || String(password).length < 6) {
        const err = new Error('Password (minimum 6 characters) is required when creating a new user');
        err.status = 400;
        throw err;
    }

    const trimmedName = String(name).trim();
    const username = await generateUniqueUsername(trimmedName);
    const hashedPassword = await bcrypt.hash(String(password), 10);

    const newUser = await User.create({
        name: trimmedName,
        email: normalizedEmail,
        password: hashedPassword,
        ...(phone ? { phone: Number(phone) } : {}),
        department: String(department || '').trim(),
        role,
        college: collegeId || null,
        username,
        isVerified: true
    });

    const sanitized = newUser.toObject();
    delete sanitized.password;
    delete sanitized.refreshToken;
    return { user: sanitized, created: true };
}

module.exports = {
    generateUniqueUsername,
    createOrAssignCollegeRoleUser
};

