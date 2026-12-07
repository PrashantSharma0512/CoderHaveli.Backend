const paymentController = {}
const Razorpay = require("razorpay");
const crypto = require("crypto");
const { default: mongoose } = require("mongoose");
// Initialize Razorpay instance
const razorpay = new Razorpay({
    key_id: process.env.RAZOR_PAY_KEY,
    key_secret: process.env.RAZOR_PAY_SECRET,
});
const Order = async (req, res) => {
    try {
        const { amount, currency = "INR" } = req.body;
        const numericAmount = Number(amount);

        if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
            return res.status(400).json({ success: false, message: "Valid positive amount is required" });
        }

        if (!process.env.RAZOR_PAY_KEY || !process.env.RAZOR_PAY_SECRET) {
            return res.status(500).json({ success: false, message: "Razorpay credentials are not configured on server" });
        }

        const options = {
            amount: Math.round(numericAmount * 100), // convert to paise
            currency,
            receipt: crypto.randomBytes(10).toString("hex"),
        };

        const order = await new Promise((resolve, reject) => {
            razorpay.orders.create(options, (error, createdOrder) => {
                if (error) return reject(error);
                resolve(createdOrder);
            });
        });

        return res.status(200).json({
            success: true,
            order,
            key: process.env.RAZOR_PAY_KEY,
        });
    } catch (error) {
        console.error("Razorpay Order Error:", error);
        const msg = error?.error?.description || error?.message || "Order creation failed";
        return res.status(500).json({ success: false, message: msg });
    }
};

const orderVerify = async (req, res) => {
    try {
        const Subscription = mongoose.model("Subscription");

        const {
            razorpay_order_id,
            razorpay_payment_id,
            razorpay_signature,
            userId,
            courseId,
            cartItems,
            amount,
            paymentMethod = "upi",
        } = req.body;

        // --- VALIDATION ---
        if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
            return res.status(400).json({
                success: false,
                message: "Missing Razorpay parameters",
            });
        }

        // --- SIGNATURE VERIFICATION ---
        const expectedSignature = crypto
            .createHmac("sha256", process.env.RAZOR_PAY_SECRET)
            .update(`${razorpay_order_id}|${razorpay_payment_id}`)
            .digest("hex");

        if (expectedSignature !== razorpay_signature) {
            return res.status(400).json({
                success: false,
                message: "Invalid Razorpay signature",
            });
        }

        const targetItems = Array.isArray(cartItems) && cartItems.length > 0
            ? cartItems.filter((item) => item?.courseId)
            : courseId
            ? [{ courseId, price: amount || 0 }]
            : [];

        // If userId or courses missing — skip subscription creation
        if (!userId || targetItems.length === 0) {
            return res.status(200).json({
                success: true,
                message:
                    "Payment verified. Send userId & courseId/cartItems to create subscription.",
                transactionId: razorpay_payment_id,
            });
        }

        // --- CREATE OR UPDATE SUBSCRIPTION(S) ---
        const subscriptions = [];
        for (const item of targetItems) {
            const subscription = await Subscription.findOneAndUpdate(
                {
                    user: userId,
                    course: item.courseId,
                },
                {
                    $set: {
                        user: userId,
                        course: item.courseId,
                        accessType: "one-time",
                        courseType: item.type || "course",
                        subscriptionPlan: null,
                        startDate: new Date(),
                        endDate: null,
                        status: "active",

                        payment: {
                            method: paymentMethod,
                            transactionId: razorpay_payment_id,
                            amount: item.price ?? amount ?? 0,
                            currency: "INR",
                            status: "completed",
                            providerResponse: {
                                razorpay_order_id,
                                razorpay_payment_id,
                                razorpay_signature,
                            },
                        },
                    },
                },
                { new: true, upsert: true }
            );
            subscriptions.push(subscription);
        }

        return res.status(200).json({
            success: true,
            message: "Payment verified & subscription created successfully",
            transactionId: razorpay_payment_id,
            subscription: subscriptions[0],
            subscriptions,
        });
    } catch (err) {
        console.error("VERIFY ERROR:", err);
        return res.status(500).json({
            success: false,
            message: "Internal server error while verifying payment",
        });
    }
};


paymentController.Order = Order
paymentController.orderVerify = orderVerify

module.exports = paymentController