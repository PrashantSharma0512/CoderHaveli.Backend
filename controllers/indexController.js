const indexController = {}
const mongoose = require('mongoose');
const { uploadDirectly } = require('../utils/Upload');
const connectRedis = require("../utils/redis");

const Profile = async (req, res) => {
    try {

        const { id } = req.query;

        // Validate ID
        if (!id) {
            return res.status(400).json({
                success: false,
                message: 'User ID is required'
            });
        }

        // Validate MongoDB ID format if needed
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid user ID format'
            });
        }

        const User = mongoose.model('User');
        const user = await User.findOne({ _id: id }).select('-password -refreshToken'); // Exclude sensitive fields

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        return res.status(200).json({
            success: true,
            user
        });

    } catch (error) {
        console.error('Profile API Error:', error);
        return res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
}

const updateProfile = async (req, res) => {
    try {
        const User = mongoose.model('User');
        const { name, bio, phone, id, avatar } = req.body;

        // Validate required fields
        if (!id) {
            return res.status(400).json({
                success: false,
                error: 'User ID is required',
                code: 'MISSING_USER_ID'
            });
        }

        const parsedPhone =
            phone !== undefined && phone !== null && String(phone).trim() !== ''
                ? Number(phone)
                : undefined;

        if (parsedPhone !== undefined && Number.isNaN(parsedPhone)) {
            return res.status(400).json({
                success: false,
                error: 'Invalid phone number format',
                code: 'INVALID_PHONE'
            });
        }

        const updateData = {
            ...(name && { name }),
            ...(bio !== undefined && { bio }),
            ...(parsedPhone !== undefined && { phone: parsedPhone }),
            modifiedAt: new Date()
        };


        // Process avatar if provided as base64
        if (avatar) {
            try {
                console.log('Starting Cloudinary upload...');

                // Validate base64 string format
                if (!avatar.startsWith('data:image/')) {
                    throw new Error('Invalid base64 image format');
                }

                const uploadResult = await uploadDirectly(avatar, {
                    folder: 'user_avatars',
                    transformation: [
                        { width: 300, height: 300, crop: 'fill' },
                        { quality: 'auto' }
                    ]
                });

                updateData.avatar = uploadResult.secure_url;
                console.log('Avatar upload successful');

            } catch (uploadError) {
                console.error('Cloudinary upload failed:', uploadError.message);
                return res.status(400).json({
                    success: false,
                    error: 'Invalid image upload',
                    code: 'INVALID_IMAGE',
                    details: uploadError.message
                });
            }
        }


        // Update user data
        const updatedUser = await User.findByIdAndUpdate(
            id,
            { $set: updateData },
            {
                new: true,
                runValidators: true,
                context: 'query'
            }
        ).select('-password -__v -resetPasswordToken');

        if (!updatedUser) {
            return res.status(404).json({
                success: false,
                error: 'User not found',
                code: 'USER_NOT_FOUND'
            });
        }

        return res.status(200).json({
            success: true,
            data: updatedUser,
            message: "Profile updated successfully"
        });

    } catch (error) {
        console.error('Profile update error:', error.message);

        if (error.code === 11000 && error.keyPattern?.phone) {
            return res.status(409).json({
                success: false,
                error: 'Phone number is already registered with another account',
                code: 'DUPLICATE_PHONE'
            });
        }

        // Handle specific error types
        if (error.name === 'ValidationError') {
            const errors = Object.values(error.errors).map(err => err.message);
            return res.status(400).json({
                success: false,
                error: 'Validation failed',
                details: errors,
                code: 'VALIDATION_ERROR'
            });
        }

        return res.status(500).json({
            success: false,
            error: 'Internal Server Error',
            code: 'SERVER_ERROR',
            ...(process.env.NODE_ENV === 'development' && {
                details: error.message
            })
        });
    }
};

const getCourseData = async (req, res) => {
    try {
        const Course = mongoose.model("Course");
        const Subscription = mongoose.model("Subscription");
        const { userId } = req.query;

        let client = null;
        let cacheKey = userId ? `courses:v3:user:${userId}` : "courses:v3:all";

        // ✅ Try connecting Redis (fail silently)
        try {
            client = await connectRedis();
        } catch (err) {
            console.warn("Redis not available, skipping cache...");
        }

        // ✅ Try fetching from Redis
        if (client) {
            try {
                const cached = await client.get(cacheKey);
                if (cached) {
                    console.info("Data coming from Redis");
                    return res.json(JSON.parse(cached));
                }
            } catch (err) {
                console.warn("Redis GET failed, fallback to DB");
            }
        }

        // 🔥 DB Logic (Always works)
        let excludeCourseIds = [];
        if (userId && mongoose.Types.ObjectId.isValid(userId)) {
            const subscriptions = await Subscription.find({
                user: userId,
                isDeleted: false,
                courseType: "course",
            }).select("course");

            excludeCourseIds = subscriptions.map((s) => s.course);
        }

        const courseData = await Course.aggregate([
            {
                $match: {
                    _id: { $nin: excludeCourseIds },
                    isDeleted: false,
                    type: "course",
                },
            },
            {
                $lookup: {
                    from: "images",
                    localField: "image",
                    foreignField: "_id",
                    as: "imageData",
                },
            },
            { $unwind: { path: "$imageData", preserveNullAndEmptyArrays: true } },
            {
                $lookup: {
                    from: "instructors",
                    localField: "instructor",
                    foreignField: "_id",
                    as: "instructorData",
                },
            },
            { $unwind: { path: "$instructorData", preserveNullAndEmptyArrays: true } },
            {
                $match: { "imageData.imageType": "course" },
            },
            {
                $project: {
                    title: 1,
                    description: 1,
                    price: 1,
                    duration: 1,
                    "image.url": "$imageData.url",
                    "image.imageId": "$imageData.imageId",
                    "instructor.name": "$instructorData.name",
                    category: 1,
                },
            },
        ]);

        // ✅ Try saving to Redis (fail silently)
        if (client) {
            try {
                await client.set(cacheKey, JSON.stringify(courseData), { EX: 6000 });
            } catch (err) {
                console.warn("Redis SET failed");
            }
        }

        return res.json(courseData);

    } catch (error) {
        console.error("Error fetching course data:", error);
        return res.status(500).json({ error: "Internal Server Error" });
    }
};

const getCarouselData = async (req, res) => {
    try {
        const Image = mongoose.model('Image');

        const carouselData = await Image.find({ imageType: 'carousel' }, { url: 1, _id: 0 });

        res.json(carouselData);
    } catch (error) {
        console.error('Error fetching carousel data:', error);
        return res.status(500).json({ error: 'Internal Server Error' });
    }
};

const getTutorialData = async (req, res) => {
    try {
        const { userId } = req.query;
        const Course = mongoose.model("Course");
        const Subscription = mongoose.model("Subscription");

        let client = null;
        const cacheKey = userId ? `tutorial:v6:user:${userId}` : "tutorial:v6:all";

        // ✅ Try Redis connection (fail silently)
        try {
            client = await connectRedis();
        } catch (err) {
            console.warn("Redis not available, skipping cache...");
        }

        // ✅ Try Redis GET
        if (client) {
            try {
                const cached = await client.get(cacheKey);
                if (cached) {
                    console.info("Tutorial data from Redis");
                    return res.json(JSON.parse(cached));
                }
            } catch (err) {
                console.warn("Redis GET failed, fallback to DB");
            }
        }

        // 🔥 DB Logic
        let excludeCourseIds = [];

        if (userId && mongoose.Types.ObjectId.isValid(userId)) {
            const subscriptions = await Subscription.find({
                user: userId,
                isDeleted: false,
                courseType: "tutorial"
            }).select("course");

            excludeCourseIds = subscriptions.map((s) => s.course);
        }

        const tutorialData = await Course.aggregate([
            {
                $match: {
                    type: "tutorial",
                    _id: { $nin: excludeCourseIds },
                    isDeleted: false
                },
            },
            {
                $lookup: {
                    from: "images",
                    localField: "image",
                    foreignField: "_id",
                    as: "imageData",
                },
            },
            { $unwind: { path: "$imageData", preserveNullAndEmptyArrays: true } },
            { $match: { "imageData.imageType": "tutorial" } },
            {
                $lookup: {
                    from: "instructors",
                    localField: "instructor",
                    foreignField: "_id",
                    as: "instructorData",
                },
            },
            { $unwind: { path: "$instructorData", preserveNullAndEmptyArrays: true } },
            {
                $project: {
                    title: 1,
                    description: 1,
                    price: 1,
                    duration: 1,
                    image: {
                        url: "$imageData.url",
                        imageId: "$imageData.imageId"
                    },
                    instructor: { name: "$instructorData.name" },
                    category: 1,
                },
            },
        ]);

        // ✅ Try Redis SET (fail silently)
        if (client) {
            try {
                await client.set(cacheKey, JSON.stringify(tutorialData), { EX: 6000 });
            } catch (err) {
                console.warn("Redis SET failed");
            }
        }

        return res.json(tutorialData);

    } catch (error) {
        console.error("Error fetching tutorial data:", error);
        return res.status(500).json({ error: error.message });
    }
};

const getProblemData = async (req, res) => {
    try {
        const ProblemList = mongoose.model('ProblemList');

        let client = null;
        const cacheKey = 'problem-data';

        // ✅ Try Redis connection
        try {
            client = await connectRedis();
        } catch (err) {
            console.warn("Redis not available, skipping cache...");
        }

        // ✅ Try Redis GET
        if (client) {
            try {
                const cached = await client.get(cacheKey);
                if (cached) {
                    console.info("Data coming from Redis");
                    return res.json(JSON.parse(cached));
                }
            } catch (err) {
                console.warn("Redis GET failed, fallback to DB");
            }
        }

        // 🔥 DB Query (source of truth)
        const problemData = await ProblemList.aggregate([
            {
                $lookup: {
                    from: 'codes',
                    localField: 'quesId',
                    foreignField: 'quesId',
                    as: 'codeData'
                }
            },
            {
                $lookup: {
                    from: 'problemexamples',
                    localField: 'quesId',
                    foreignField: 'quesId',
                    as: 'exampleData'
                }
            },
            {
                $lookup: {
                    from: 'constraints',
                    localField: 'quesId',
                    foreignField: 'quesId',
                    as: 'constraintsData'
                }
            },
            {
                $unwind: {
                    path: '$exampleData',
                    preserveNullAndEmptyArrays: true
                }
            },
            {
                $unwind: {
                    path: '$constraintsData',
                    preserveNullAndEmptyArrays: true
                }
            },
            {
                $project: {
                    quesId: 1,
                    quesName: 1,
                    quesDesc: 1,
                    difficulty: 1,
                    code: { $arrayElemAt: ['$codeData.code', 0] },
                    codeLanguage: { $arrayElemAt: ['$codeData.language', 0] },
                    exampleInput: '$exampleData.input',
                    exampleOutput: '$exampleData.output',
                    exampleExplanation: '$exampleData.explaination',
                    constraints: {
                        $ifNull: [
                            '$constraintsData.constraint',
                            { $ifNull: ['$constraintsData.constraints', '$constraintsData.contraints'] }
                        ]
                    },
                    createdAt: 1,
                    modifiedAt: 1
                }
            }
        ]);

        // ✅ Try Redis SET
        if (client) {
            try {
                await client.set(cacheKey, JSON.stringify(problemData), { EX: 600 });
            } catch (err) {
                console.warn("Redis SET failed");
            }
        }

        return res.json(problemData);

    } catch (error) {
        console.error('Error fetching problem data:', error);
        return res.status(500).json({ error: 'Internal Server Error' });
    }
};

const getInstructorData = async (req, res) => {
    try {
        const Instructor = mongoose.model('Instructor');
        const instructorData = await Instructor.find({}, { name: 1, email: 1, bio: 1 });
        res.json(instructorData);
    } catch (error) {
        console.error('Error fetching instructor data:', error);
        return res.status(500).json({ error: 'Internal Server Error' });
    }
};

const getCategoryData = async (req, res) => {
    try {
        const Course = mongoose.model('Course');
        const categories = await Course.distinct('category', { isDeleted: false });
        const categoryData = categories
            .filter((name) => typeof name === 'string' && name.trim().length > 0)
            .map((name) => ({ _id: name, id: name, name }));
        res.json(categoryData);
    } catch (error) {
        console.error('Error fetching category data:', error);
        return res.status(500).json({ error: 'Internal Server Error' });
    }
}

const isObjectIdLike = (val) =>
    val instanceof mongoose.Types.ObjectId ||
    Boolean(val && val._bsontype === 'ObjectId') ||
    (typeof val === 'string' && mongoose.Types.ObjectId.isValid(val));

const detailedTutorialOrCourse = async (req, res) => {
    try {
        const Course = mongoose.model('Course');
        const QuestionBank = mongoose.model('QuestionBank');
        const { id, type } = req.query;

        if (!id) {
            return res.status(400).json({ message: "id is required" });
        }
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: "Invalid id format" });
        }

        const fetchCourse = (filter) =>
            Course.findOne(filter)
                .populate("image", "url -_id")
                .populate({
                    path: "instructor",
                    select: "-email",
                    populate: {
                        path: "image",
                        select: "url -_id"
                    }
                })
                .lean();

        const query = { _id: new mongoose.Types.ObjectId(id) };
        if (type) {
            query.type = type;
        }

        let detailedTutorialData = await fetchCourse(query);

        // Fallback: If not found with type, search by ID alone
        if (!detailedTutorialData && type) {
            detailedTutorialData = await fetchCourse({ _id: new mongoose.Types.ObjectId(id) });
        }

        if (!detailedTutorialData) {
            return res.status(404).json({ message: "Course or tutorial not found" });
        }

        if (Array.isArray(detailedTutorialData.lessons)) {
            const quizObjectIds = [];
            const seenIds = new Set();

            for (const lesson of detailedTutorialData.lessons) {
                if (!Array.isArray(lesson?.quiz)) continue;
                for (const item of lesson.quiz) {
                    if (isObjectIdLike(item)) {
                        const strId = String(item);
                        if (!seenIds.has(strId)) {
                            seenIds.add(strId);
                            quizObjectIds.push(new mongoose.Types.ObjectId(strId));
                        }
                    }
                }
            }

            let questionMap = new Map();
            if (quizObjectIds.length > 0) {
                const questions = await QuestionBank.find({ _id: { $in: quizObjectIds } })
                    .select("question options correctIndex explanation category difficulty")
                    .lean();
                questionMap = new Map(questions.map((q) => [String(q._id), q]));
            }

            for (const lesson of detailedTutorialData.lessons) {
                if (!Array.isArray(lesson?.quiz)) continue;
                lesson.quiz = lesson.quiz
                    .map((item) => {
                        if (isObjectIdLike(item)) {
                            return questionMap.get(String(item)) || null;
                        }
                        if (item && typeof item === 'object' && item.question) {
                            return item;
                        }
                        return null;
                    })
                    .filter(Boolean);
            }
        }

        res.json(detailedTutorialData);
    } catch (error) {
        console.error("error while fetching detailed courses", error);
        res.status(500).json({ message: "Internal server error" });
    }
}

const enrollNow = async (req, res) => {
    try {
        const { userId, courseId, courseType } = req.body;

        if (!mongoose.Types.ObjectId.isValid(userId) || !mongoose.Types.ObjectId.isValid(courseId)) {
            return res.status(400).json({ success: false, message: "Invalid userId or courseId" });
        }

        const Subscription = mongoose.model("Subscription");

        const filter = {
            user: userId,
            course: courseId,
            courseType: courseType,
            isDeleted: false
        };

        const now = new Date();
        const endDate = new Date();
        endDate.setFullYear(now.getFullYear() + 1); // Example: 1 year subscription period

        const operation = {
            $set: {
                user: userId,
                course: courseId,
                accessType: "free",
                courseType: courseType,
                status: "active",
                startDate: now,
                endDate: endDate,
                payment: {
                    method: "free",
                    transactionId: null,
                    amount: 0,
                    originalAmount: 0,
                    currency: "INR",
                    status: "completed",
                    providerResponse: { note: "Free access granted" },
                },
                isDeleted: false
            },
        };

        const options = {
            new: true,
            upsert: true,
            setDefaultsOnInsert: true,
        };

        const EnrollData = await Subscription.findOneAndUpdate(filter, operation, options);

        return res.status(200).json({
            success: true,
            message: "Enrolled successfully",
            data: EnrollData,
        });
    } catch (error) {
        console.error("Error in enrollNow:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to enroll",
            error: error.message,
        });
    }
};

const userCourse = async (req, res) => {
    try {
        const { id } = req.query; // userId

        if (!id || !mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: "Invalid userId" });
        }

        const Subscription = mongoose.model("Subscription");

        const UserCourses = await Subscription.aggregate([
            {
                $match: { user: new mongoose.Types.ObjectId(id), isDeleted: false }
            },
            {
                $lookup: {
                    from: "courses",
                    localField: "course",
                    foreignField: "_id",
                    as: "courseDetails"
                }
            },
            { $unwind: { path: "$courseDetails", preserveNullAndEmptyArrays: true } },
            {
                $lookup: {
                    from: "instructors",
                    localField: "courseDetails.instructor",
                    foreignField: "_id",
                    as: "instructor"
                }
            },
            { $unwind: { path: "$instructor", preserveNullAndEmptyArrays: true } },
            {
                $lookup: {
                    from: "images",
                    localField: "courseDetails.image",
                    foreignField: "_id",
                    as: "imageData"
                }
            },
            { $unwind: { path: "$imageData", preserveNullAndEmptyArrays: true } },
            {
                $project: {
                    _id: 0, // hides subscription id
                    accessType: 1,
                    startDate: 1,
                    endDate: 1,
                    "courseDetails._id": 1,
                    "courseDetails.title": 1,
                    "courseDetails.description": 1,
                    "courseDetails.price": 1,
                    "courseDetails.duration": 1,
                    courseImage: "$imageData", // return actual image doc
                    " ._id": 1,
                    "instructor.name": 1,
                    "instructor.email": 1,
                    "instructor.bio": 1,
                    "instructor.image": 1
                }
            }
        ]);

        res.status(200).json({ success: true, courses: UserCourses });
    } catch (error) {
        console.error("Error fetching user courses:", error);
        res.status(500).json({ success: false, message: "Internal server error" });
    }
};

const checkEnrollment = async (req, res) => {
    try {
        const { userId, courseId, courseType } = req.query;

        // Validate required fields
        if (!userId || !courseId || !courseType) {
            return res
                .status(400)
                .json({ status: "failed", message: "userId, courseId, and courseType are required" });
        }

        // Validate ObjectIds
        if (!mongoose.Types.ObjectId.isValid(userId) || !mongoose.Types.ObjectId.isValid(courseId)) {
            return res.status(400).json({ status: "failed", message: "Invalid userId or courseId" });
        }

        const Subscription = mongoose.model("Subscription");

        const Subscribe = await Subscription.findOne({
            user: userId,
            course: courseId,
            courseType: courseType,
            isDeleted: false
        });

        if (Subscribe) {
            return res.status(200).json({ status: "success", enrolled: true, data: Subscribe });
        } else {
            return res.status(200).json({ status: "success", enrolled: false });
        }
    } catch (error) {
        console.error("check enrollment error", error);
        return res.status(500).json({ status: "failed", message: "Server error", error: error.message });
    }
};

const cancelSubscription = async (req, res) => {
    try {
        const { courseId, userId, courseType } = req.body;

        if (!mongoose.Types.ObjectId.isValid(userId) || !mongoose.Types.ObjectId.isValid(courseId)) {
            return res.status(400).json({ success: false, message: "Invalid userId or courseId" });
        }

        const Subscription = mongoose.model('Subscription');

        const cancel_sub = await Subscription.updateOne(
            { course: courseId, user: userId, courseType, isDeleted: false },
            { $set: { isDeleted: true, status: "cancelled" } }
        );

        if (cancel_sub.modifiedCount > 0) {
            res.status(200).json({ success: true, message: "Subscription cancelled successfully" });
        } else {
            res.status(404).json({ success: false, message: "Subscription not found or already cancelled" });
        }
    } catch (error) {
        console.error("Error while cancelling subscription:", error);
        res.status(500).json({ success: false, message: "Internal server error", error: error.message });
    }
};

const getCourseDetails = async (req, res) => {
    const { id, type } = req.body;
    const Course = mongoose.model('Course');
    try {
        const courseData = await Course.aggregate([
            { $match: { _id: new mongoose.Types.ObjectId(id), type: type, isDeleted: false } },
            {
                $lookup: {
                    from: "instructors",
                    localField: "instructor",
                    foreignField: "_id",
                    as: "instructor"
                }
            },
            { $unwind: "$instructor" },
            {
                $lookup: {
                    from: "images",
                    localField: "image",
                    foreignField: "_id",
                    as: "imagesdata"
                }
            },
            { $unwind: "$imagesdata" },
            {
                $project: {
                    _id: 1,
                    title: 1,
                    description: 1,
                    price: 1,
                    instructor: {
                        _id: "$instructor._id",
                        name: "$instructor.name",
                        bio: "$instructor.bio"
                    },
                    category: 1,
                    image: "$imagesdata.url"
                }
            }
        ]);

        return res.json({
            success: true,
            data: courseData[0] || null
        });

        res.json({ success: true, data: courseData })
    } catch (error) {
        console.error(error);

    }

}








indexController.cancelSubscription = cancelSubscription;
indexController.checkEnrollment = checkEnrollment;
indexController.userCourse = userCourse;
indexController.getCourseData = getCourseData;
indexController.getCarouselData = getCarouselData;
indexController.getTutorialData = getTutorialData;
indexController.getInstructorData = getInstructorData;
indexController.getCategoryData = getCategoryData;
indexController.getProblemData = getProblemData;
indexController.detailedTutorialOrCourse = detailedTutorialOrCourse;
indexController.Profile = Profile;
indexController.updateProfile = updateProfile;
indexController.enrollNow = enrollNow;
indexController.getCourseDetails = getCourseDetails;

indexController.getLeaderboard = async (req, res) => {
    try {
        const LeaderboardService = require('../services/leaderboard.service');
        const { page, limit, search } = req.query || {};
        const userId = req.user?._id || req.query?.userId || null;
        const data = await LeaderboardService.getLeaderboard({ page, limit, search, userId });
        return res.status(200).json({ success: true, data });
    } catch (error) {
        console.error('Error fetching leaderboard:', error);
        return res.status(500).json({ success: false, message: 'Failed to load leaderboard' });
    }
};

indexController.getMyRank = async (req, res) => {
    try {
        const LeaderboardService = require('../services/leaderboard.service');
        const userId = req.user?._id || req.query?.userId;
        const rankInfo = await LeaderboardService.getUserRank(userId);
        return res.status(200).json({ success: true, data: rankInfo });
    } catch (error) {
        console.error('Error fetching user rank:', error);
        return res.status(500).json({ success: false, message: 'Failed to load rank' });
    }
};

indexController.getPrivacyPolicyStatus = async (req, res) => {
    try {
        const PrivacyPolicyService = require('../services/privacyPolicy.service');
        const userId = req.user?._id || req.query?.userId || null;
        const data = await PrivacyPolicyService.getUserStatus(userId);
        return res.status(200).json({ success: true, data });
    } catch (error) {
        console.error('Error fetching privacy policy:', error);
        return res.status(500).json({ success: false, message: 'Failed to load privacy policy' });
    }
};

indexController.respondPrivacyPolicy = async (req, res) => {
    try {
        const PrivacyPolicyService = require('../services/privacyPolicy.service');
        const userId = req.user?._id;
        const { action } = req.body || {};
        if (action !== 'accept' && action !== 'decline') {
            return res.status(400).json({ success: false, message: 'action must be accept or decline' });
        }
        const data = await PrivacyPolicyService.respondToPolicy(userId, action);
        return res.status(200).json({ success: true, data });
    } catch (error) {
        console.error('Error responding to privacy policy:', error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

module.exports = indexController;