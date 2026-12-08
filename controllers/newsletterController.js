/**
 * Newsletter Controller
 * 
 * Handles API requests for:
 * - User newsletter subscription/unsubscription
 * - Fetching latest newsletter and history
 * - Fetching processed news articles
 * - Manual trigger for newsletter generation (admin)
 */

const mongoose = require("mongoose");
const { getLatestNewsletter, getNewsletterHistory } = require("../services/newsletter.service");
const createLogger = require("../utils/logger");

const log = createLogger("newsletter");

/**
 * POST /api/newsletter/subscribe
 * Subscribe the authenticated user to the newsletter.
 */
async function subscribe(req, res) {

    try {

        const User = mongoose.model("User");

        await User.findByIdAndUpdate(req.user._id, {
            $set: { news_subscribe: true }
        });

        res.json({
            success: true,
            message: "Successfully subscribed to the newsletter!"
        });

    } catch (error) {

        log.error("Subscribe error:", error.message);
        res.status(500).json({
            success: false,
            message: "Failed to subscribe"
        });

    }

}

/**
 * POST /api/newsletter/unsubscribe
 * Unsubscribe the authenticated user from the newsletter.
 */
async function unsubscribe(req, res) {

    try {

        const User = mongoose.model("User");

        await User.findByIdAndUpdate(req.user._id, {
            $set: { news_subscribe: false }
        });

        res.json({
            success: true,
            message: "Successfully unsubscribed from the newsletter"
        });

    } catch (error) {

        log.error("Unsubscribe error:", error.message);
        res.status(500).json({
            success: false,
            message: "Failed to unsubscribe"
        });

    }

}

/**
 * GET /api/newsletter/status
 * Get the current user's subscription status.
 */
async function getStatus(req, res) {

    try {

        const User = mongoose.model("User");

        const user = await User.findById(req.user._id)
            .select("news_subscribe")
            .lean();

        res.json({
            success: true,
            subscribed: user?.news_subscribe || false
        });

    } catch (error) {

        log.error("Status error:", error.message);
        res.status(500).json({
            success: false,
            message: "Failed to fetch status"
        });

    }

}

/**
 * GET /api/newsletter/latest?type=daily|system_design
 * Get the most recent newsletter (public).
 */
async function latest(req, res) {

    try {

        const type = req.query.type;
        const newsletter = await getLatestNewsletter(type);

        if (!newsletter) {
            return res.status(404).json({
                success: false,
                message: "No newsletters available yet"
            });
        }

        res.json({
            success: true,
            newsletter
        });

    } catch (error) {

        log.error("Latest newsletter error:", error.message);
        res.status(500).json({
            success: false,
            message: "Failed to fetch newsletter"
        });

    }

}

/**
 * GET /api/newsletter/history?page=1&limit=10&type=daily|system_design
 * Get paginated newsletter history (public).
 */
async function history(req, res) {

    try {

        const page = Math.max(1, parseInt(req.query.page) || 1);
        const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 10));
        const type = req.query.type;

        const result = await getNewsletterHistory(page, limit, type);

        res.json({
            success: true,
            ...result
        });

    } catch (error) {

        log.error("History error:", error.message);
        res.status(500).json({
            success: false,
            message: "Failed to fetch history"
        });

    }

}

/**
 * GET /api/newsletter/news?page=1&limit=20
 * Get latest processed news articles (public).
 */
async function getNews(req, res) {

    try {

        const News = mongoose.model("News");

        const page = Math.max(1, parseInt(req.query.page) || 1);
        const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 20));
        const skip = (page - 1) * limit;

        const [articles, total] = await Promise.all([
            News.find({ processed: true, duplicate: false })
                .sort({ importanceScore: -1, publishedAt: -1 })
                .skip(skip)
                .limit(limit)
                .select("title source summary category tags importanceScore publishedAt createdAt")
                .lean(),
            News.countDocuments({ processed: true, duplicate: false })
        ]);

        res.json({
            success: true,
            articles,
            pagination: {
                page,
                limit,
                total,
                pages: Math.ceil(total / limit)
            }
        });

    } catch (error) {

        log.error("News error:", error.message);
        res.status(500).json({
            success: false,
            message: "Failed to fetch news"
        });

    }

}

/**
 * GET /api/newsletter/topics
 * Get all curated System Design roadmap topics and what topic is up next.
 */
async function getTopics(req, res) {

    try {

        const { getAllSystemDesignTopics, getNextSystemDesignTopic } = require("../services/newsletter.service");
        const topics = getAllSystemDesignTopics();
        const nextTopic = await getNextSystemDesignTopic();

        res.json({
            success: true,
            totalTopics: topics.length,
            nextTopic,
            topics
        });

    } catch (error) {

        log.error("Get topics error:", error.message);
        res.status(500).json({
            success: false,
            message: "Failed to fetch topics"
        });

    }

}

/**
 * POST /api/newsletter/generate (admin only)
 * Manually trigger newsletter generation.
 * Optional body: { type: "daily" | "system_design" | "both", topic: string, topicIndex: number }
 */
async function triggerGenerate(req, res) {

    try {

        const type = req.body.type || req.query.type || "both";
        const topic = req.body.topic;
        const topicIndex = typeof req.body.topicIndex === "number" ? req.body.topicIndex : undefined;

        // Trigger on-demand pipeline asynchronously
        const { runNewsletterPipeline } = require("../services/pipelineRunner.service");
        runNewsletterPipeline({
            date: new Date().toISOString(),
            type,
            topic,
            topicIndex
        }).catch(err => {
            log.error("Manual pipeline run error:", err.message);
        });

        res.json({
            success: true,
            message: `Newsletter generation started for type: ${type} (On-Demand Worker)`
        });

    } catch (error) {

        log.error("Manual trigger error:", error.message);
        res.status(500).json({
            success: false,
            message: "Failed to trigger newsletter generation"
        });

    }

}

/**
 * POST /api/newsletter/subscribe-by-email
 * Checks if email belongs to a registered user:
 * - If registered: sets news_subscribe = true
 * - If not registered: returns registered: false so frontend redirects to /register with popup
 */
async function subscribeByEmail(req, res) {
    try {
        const rawEmail = String(req.body?.email || "").trim().toLowerCase();
        if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
            return res.status(400).json({
                success: false,
                registered: false,
                message: "Please enter a valid email address."
            });
        }

        const User = mongoose.model("User");
        const user = await User.findOne({ email: rawEmail, isDeleted: false });

        if (!user) {
            return res.status(200).json({
                success: false,
                registered: false,
                message: "This email is not registered yet. Please register first to subscribe to the newsletter."
            });
        }

        const alreadySubscribed = Boolean(user.news_subscribe);
        if (!alreadySubscribed) {
            user.news_subscribe = true;
            user.modifiedAt = new Date();
            await user.save();
        }

        return res.status(200).json({
            success: true,
            registered: true,
            alreadySubscribed,
            message: alreadySubscribed
                ? "You are already subscribed to the CoderHaveli newsletter!"
                : "Successfully subscribed to the CoderHaveli newsletter!"
        });
    } catch (error) {
        log.error("Subscribe by email error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to process newsletter subscription"
        });
    }
}

/**
 * POST /api/newsletter/unsubscribe-by-email
 * Public endpoint for users clicking an email unsubscribe link or visiting /unsubscribe.
 */
async function unsubscribeByEmail(req, res) {
    try {
        const rawEmail = String(req.body?.email || "").trim().toLowerCase();
        if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid email address."
            });
        }

        const User = mongoose.model("User");
        const user = await User.findOne({ email: rawEmail, isDeleted: false });

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "No account found with this email address."
            });
        }

        const alreadyUnsubscribed = !user.news_subscribe;
        if (!alreadyUnsubscribed) {
            user.news_subscribe = false;
            user.modifiedAt = new Date();
            await user.save();
        }

        return res.status(200).json({
            success: true,
            alreadyUnsubscribed,
            message: alreadyUnsubscribed
                ? "You are already unsubscribed from the CoderHaveli newsletter."
                : "You have been successfully unsubscribed from the CoderHaveli newsletter."
        });
    } catch (error) {
        log.error("Unsubscribe by email error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to process unsubscribe request"
        });
    }
}

module.exports = {
    subscribe,
    subscribeByEmail,
    unsubscribeByEmail,
    unsubscribe,
    getStatus,
    latest,
    history,
    getNews,
    getTopics,
    triggerGenerate
};
