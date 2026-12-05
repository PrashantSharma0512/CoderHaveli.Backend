const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const crypto = require('crypto');
const transporter = require('../utils/Mailer');

// Helper functions
const generateOTP = () => Math.floor(100000 + Math.random() * 900000).toString();

const generateUserName = async (name) => {
    const User = mongoose.model('User');
    const baseUsername = name.toLowerCase().replace(/\s+/g, '');
    const regex = new RegExp(`^${baseUsername}\\d*$`, 'i');
    const existingUsers = await User.find({ username: regex }).select('username');
    const existingUsernames = new Set(existingUsers.map(u => u.username.toLowerCase()));

    if (!existingUsernames.has(baseUsername)) return baseUsername;

    let counter = 1;
    while (existingUsernames.has(`${baseUsername}${counter}`)) counter++;
    return `${baseUsername}${counter}`;
};

const register = async (req, res) => {
    try {
        const { name, email, password, phone, role } = req.body;

        // Validate email format
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json({ message: 'Invalid email format' });
        }

        const User = mongoose.model('User');
        const existingUser = await User.findOne({ email });

        if (existingUser) {
            if (existingUser.isVerified) {
                return res.status(400).json({ message: 'Email already registered' });
            }

            // Remove previous unverified attempt so user can re-register and receive fresh OTP
            await User.deleteOne({ _id: existingUser._id });
        }

        // Generate OTP and set expiration (10 minutes)
        const otp = generateOTP();
        const otpExpiry = Date.now() + 10 * 60 * 1000;

        // Create user (not verified yet)
        const username = await generateUserName(name);
        const newUser = new User({
            name,
            email,
            phone,
            password: await bcrypt.hash(password, 10),
            role: role || 'user',
            username,
            otp,
            otpExpiry,
            isVerified: false
        });


        await newUser.save();
        // Send OTP email
        try {
            await transporter.sendMail({
            from: `"CoderHaveli" <${process.env.BREVO_SENDER_EMAIL || process.env.MAIL_USER || 'prashant.dev0512@gmail.com'}>`,
            to: email,
            subject: "🔐 Your CoderHaveli Verification Code",
            html: `
        <div style="font-family: 'Helvetica Neue', Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e8e8e8; border-radius: 4px; overflow: hidden; background: white;">
            <div style="background: linear-gradient(135deg, #FFD700 0%, #D4AF37 100%); padding: 20px; text-align: center;">
                <h1 style="color: white; margin: 0; font-size: 28px; text-shadow: 1px 1px 3px rgba(0,0,0,0.2); letter-spacing: 1px;">
                    <strong>CoderHaveli</strong>
                </h1>
                <p style="color: white; margin: 5px 0 0; font-size: 14px; opacity: 0.9;">Code • Create • Conquer</p>
            </div>
            
            <div style="padding: 30px;">
                <h2 style="color: #333; margin-top: 0; border-bottom: 2px solid #FFD700; padding-bottom: 10px; display: inline-block;">
                    Email Verification Required
                </h2>
                
                <p style="font-size: 15px; line-height: 1.6; color: #555;">
                    Welcome to CoderHaveli! Here's your verification code:
                </p>
                
                <div style="background: linear-gradient(135deg, #FFF9E6 0%, #FFEEB8 100%); 
                        border: 2px dashed #D4AF37;
                        border-radius: 8px; 
                        padding: 20px; 
                        text-align: center; 
                        margin: 25px 0; 
                        font-size: 32px; 
                        font-weight: bold; 
                        color: #B8860B;
                        letter-spacing: 3px;">
                    ${otp}
                </div>
                
                <div style="background-color: #FFFDF6; border-left: 4px solid #FFD700; padding: 12px; margin: 20px 0;">
                    <p style="font-size: 13px; color: #666; margin: 0;">
                        ⏳ <strong>Expires in 10 minutes</strong><br>
                        🔒 This code is confidential - never share it
                    </p>
                </div>
                
                <p style="font-size: 14px; color: #777; text-align: center; line-height: 1.5;">
                    If you didn't sign up for CoderHaveli, please ignore this email.
                </p>
            </div>
            
            <div style="background: #F8F5EE; padding: 15px; text-align: center; border-top: 1px solid #FFD700;">
                <p style="margin: 5px 0; font-size: 12px; color: #B8860B;">
                    © ${new Date().getFullYear()} <strong>CoderHaveli</strong> | The Premium Coding Community
                </p>
            </div>
        </div>
    `
            });
        } catch (mailError) {
            console.error('Failed to send registration OTP email:', mailError);
            // Delete newly created unverified user so they aren't stuck
            await User.deleteOne({ _id: newUser._id });
            return res.status(500).json({
                message: `Failed to send verification email: ${mailError.message || 'Email delivery failed'}. Please check your email configuration.`
            });
        }

        res.status(200).json({
            message: 'OTP sent to your email',
            email,
            nextStep: 'verify-otp'
        });

    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({ message: error.message || 'Registration failed. Please try again.' });
    }
};

// Verify OTP for registration
const verifyRegistrationOTP = async (req, res) => {
    try {
        const { email, otp } = req.body;
        const User = mongoose.model('User');

        const user = await User.findOne({
            email,
            otp,
            otpExpiry: { $gt: Date.now() }
        });

        if (!user) {
            return res.status(400).json({ message: 'Invalid or expired OTP' });
        }

        // Mark user as verified and clear OTP fields
        user.isVerified = true;
        user.otp = undefined;
        user.otpExpiry = undefined;
        await user.save();

        res.status(200).json({
            message: 'Email verified successfully!',
            user: {
                id: user._id,
                name: user.name,
                email: user.email
            }
        });

    } catch (error) {
        console.error('OTP verification error:', error);
        res.status(500).json({ message: 'OTP verification failed' });
    }
};

// Resend OTP for registration
const resendRegistrationOTP = async (req, res) => {
    try {
        const { email } = req.body;
        const User = mongoose.model('User');

        const user = await User.findOne({ email, isVerified: false });
        if (!user) {
            return res.status(400).json({ message: 'Email already verified or not registered' });
        }

        // Generate new OTP
        const otp = generateOTP();
        const otpExpiry = Date.now() + 10 * 60 * 1000;

        user.otp = otp;
        user.otpExpiry = otpExpiry;
        await user.save();

        // Send new OTP email
        await transporter.sendMail({
            from: `"CoderHaveli" <${process.env.BREVO_SENDER_EMAIL || process.env.MAIL_USER || 'prashant.dev0512@gmail.com'}>`,
            to: email,
            subject: "🔐 Your CoderHaveli Resend Verification Code",
            html: `
        <div style="font-family: 'Helvetica Neue', Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e8e8e8; border-radius: 4px; overflow: hidden; background: white;">
            <div style="background: linear-gradient(135deg, #FFD700 0%, #D4AF37 100%); padding: 20px; text-align: center;">
                <h1 style="color: white; margin: 0; font-size: 28px; text-shadow: 1px 1px 3px rgba(0,0,0,0.2); letter-spacing: 1px;">
                    <strong>CoderHaveli</strong>
                </h1>
                <p style="color: white; margin: 5px 0 0; font-size: 14px; opacity: 0.9;">Code • Create • Conquer</p>
            </div>
            
            <div style="padding: 30px;">
                <h2 style="color: #333; margin-top: 0; border-bottom: 2px solid #FFD700; padding-bottom: 10px; display: inline-block;">
                    Email Verification Required
                </h2>
                
                <p style="font-size: 15px; line-height: 1.6; color: #555;">
                    Welcome to CoderHaveli! Here's your verification code:
                </p>
                
                <div style="background: linear-gradient(135deg, #FFF9E6 0%, #FFEEB8 100%); 
                        border: 2px dashed #D4AF37;
                        border-radius: 8px; 
                        padding: 20px; 
                        text-align: center; 
                        margin: 25px 0; 
                        font-size: 32px; 
                        font-weight: bold; 
                        color: #B8860B;
                        letter-spacing: 3px;">
                    ${otp}
                </div>
                
                <div style="background-color: #FFFDF6; border-left: 4px solid #FFD700; padding: 12px; margin: 20px 0;">
                    <p style="font-size: 13px; color: #666; margin: 0;">
                        ⏳ <strong>Expires in 10 minutes</strong><br>
                        🔒 This code is confidential - never share it
                    </p>
                </div>
                
                <p style="font-size: 14px; color: #777; text-align: center; line-height: 1.5;">
                    If you didn't sign up for CoderHaveli, please ignore this email.
                </p>
            </div>
            
            <div style="background: #F8F5EE; padding: 15px; text-align: center; border-top: 1px solid #FFD700;">
                <p style="margin: 5px 0; font-size: 12px; color: #B8860B;">
                    © ${new Date().getFullYear()} <strong>CoderHaveli</strong> | The Premium Coding Community
                </p>
            </div>
        </div>
    `
        });

        res.status(200).json({ message: 'New OTP sent to your email' });

    } catch (error) {
        console.error('Resend OTP error:', error);
        res.status(500).json({ message: 'Failed to resend OTP' });
    }
};

// Verify OTP for password reset
const verifyPasswordResetOTP = async (req, res) => {
    try {
        const { email, otp } = req.body;
        const User = mongoose.model('User');

        const user = await User.findOne({
            email,
            resetOtp: otp,
            resetOtpExpiry: { $gt: Date.now() }
        });

        if (!user) {
            return res.status(400).json({ message: 'Invalid or expired OTP' });
        }

        // Clear the OTP after successful verification
        user.resetOtp = undefined;
        user.resetOtpExpiry = undefined;
        await user.save();

        res.status(200).json({
            message: 'OTP verified successfully',
            email
        });

    } catch (error) {
        console.error('Password reset OTP verification error:', error);
        res.status(500).json({ message: 'OTP verification failed' });
    }
};

// Login with verification check
const login = async (req, res) => {
    try {
        const { email, password, rememberMe } = req.body;
        const User = mongoose.model('User');

        const user = await User.findOne({ email, isDeleted: false });
        if (!user) {
            return res.status(404).json({ message: 'User not found or deleted' });
        }

        if (!user.isVerified) {
            return res.status(403).json({
                message: 'Email not verified. Please verify your email first.',
                isVerified: false,
                email: user.email
            });
        }

        if (!user.password) {
            return res.status(400).json({
                message: `This account uses ${user.authProvider || 'OAuth'} sign-in. Please continue with ${user.authProvider || 'OAuth'}.`
            });
        }

        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        const { accessToken } = await issueAuthTokensAndSetCookie(res, user, rememberMe);

        // Send access token and user info
        res.status(200).json({
            accessToken,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                avatar: user.avatar
            }
        });

    } catch (error) {
        console.error('Error during login:', error);
        res.status(500).json({ message: error.message });
    }
};

// Refresh token
const refresh = async (req, res) => {
    const { refreshToken } = req.cookies;
    if (!refreshToken) return res.sendStatus(401);

    try {
        const User = mongoose.model('User');
        const decoded = jwt.verify(refreshToken, process.env.REFRESH_SECRET);
        const user = await User.findOne({
            _id: decoded.userId,
            refreshToken: refreshToken,
            isDeleted: false
        });

        if (!user) return res.sendStatus(403);

        // Generate new access token
        const newAccessToken = jwt.sign(
            { userId: user._id, role: user.role },
            process.env.ACCESS_SECRET,
            { expiresIn: '15m' }
        );

        res.json({
            accessToken: newAccessToken,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                avatar: user.avatar
            }
        });

    } catch (error) {
        console.error('Refresh token error:', error);
        if (error.name === 'TokenExpiredError') {
            const decoded = jwt.decode(refreshToken);
            await User.updateOne(
                { _id: decoded.userId },
                { $unset: { refreshToken: "" }, modifiedAt: new Date() }
            );
        }
        return res.sendStatus(403);
    }
};

// Logout
const logout = async (req, res) => {
    try {
        const { refreshToken } = req.cookies;

        if (refreshToken) {
            const User = mongoose.model('User');
            const decoded = jwt.decode(refreshToken);
            if (decoded?.userId) {
                await User.updateOne(
                    { _id: decoded.userId },
                    { $unset: { refreshToken: "" }, modifiedAt: new Date() }
                );
            }
        }

        res.clearCookie('refreshToken', {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
            path: '/'
        });

        res.status(200).json({ message: 'Logged out successfully' });

    } catch (error) {
        console.error('Error during logout:', error);
        res.status(500).json({ message: 'Error during logout' });
    }
};

// Forgot password - send OTP
const forgetPassword = async (req, res) => {
    const { email } = req.body;
    try {
        const User = mongoose.model('User');
        const user = await User.findOne({ email });
        if (!user) return res.status(404).json({ message: "User not found" });

        const otp = generateOTP();
        user.resetOtp = otp;
        user.resetOtpExpiry = Date.now() + 10 * 60 * 1000; // 10 minutes
        await user.save();

        await transporter.sendMail({
            from: `"CoderHaveli" <${process.env.BREVO_SENDER_EMAIL || process.env.MAIL_USER || 'prashant.dev0512@gmail.com'}>`,
            to: email,
            subject: "🔐 Your CoderHaveli Password Reset Code",
            html: `
                <div style="font-family: 'Helvetica Neue', Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e8e8e8; border-radius: 4px; overflow: hidden; background: white;">
                    <div style="background: linear-gradient(135deg, #FFD700 0%, #D4AF37 100%); padding: 20px; text-align: center;">
                        <h1 style="color: white; margin: 0; font-size: 28px; text-shadow: 1px 1px 3px rgba(0,0,0,0.2); letter-spacing: 1px;">
                            <strong>CoderHaveli</strong>
                        </h1>
                        <p style="color: white; margin: 5px 0 0; font-size: 14px; opacity: 0.9;">Code • Create • Conquer</p>
                    </div>
                    
                    <div style="padding: 30px;">
                        <h2 style="color: #333; margin-top: 0; border-bottom: 2px solid #FFD700; padding-bottom: 10px; display: inline-block;">
                            Password Reset Request
                        </h2>
                        
                        <p style="font-size: 15px; line-height: 1.6; color: #555;">
                            Your exclusive access code to reset your CoderHaveli password:
                        </p>
                        
                        <div style="background: linear-gradient(135deg, #FFF9E6 0%, #FFEEB8 100%); 
                                border: 2px dashed #D4AF37;
                                border-radius: 8px; 
                                padding: 20px; 
                                text-align: center; 
                                margin: 25px 0; 
                                font-size: 32px; 
                                font-weight: bold; 
                                color: #B8860B;
                                letter-spacing: 3px;">
                            ${otp}
                        </div>
                        
                        <div style="background-color: #FFFDF6; border-left: 4px solid #FFD700; padding: 12px; margin: 20px 0;">
                            <p style="font-size: 13px; color: #666; margin: 0;">
                                ⏳ <strong>Expires in 10 minutes</strong><br>
                                🔒 This code is confidential - never share it
                            </p>
                        </div>
                        
                        <p style="font-size: 14px; color: #777; text-align: center; line-height: 1.5;">
                            If you didn't request this, please secure your account by contacting our 
                            <span style="color: #D4AF37; font-weight: bold;">support team</span> immediately.
                        </p>
                    </div>
                    
                    <div style="background: #F8F5EE; padding: 15px; text-align: center; border-top: 1px solid #FFD700;">
                        <p style="margin: 5px 0; font-size: 12px; color: #B8860B;">
                            © ${new Date().getFullYear()} <strong>CoderHaveli</strong> | The Premium Coding Community
                        </p>
                    </div>
                </div>
            `
        });

        res.status(200).json({ message: "OTP sent successfully!" });
    } catch (error) {
        console.error("Error in forgetPassword:", error);
        res.status(500).json({ message: "Something went wrong!" });
    }
};

// Reset password after OTP verification
const resetPassword = async (req, res) => {
    const { email, newPassword } = req.body;
    const User = mongoose.model('User');
    try {
        const user = await User.findOne({ email });
        if (!user) return res.status(404).json({ message: "User not found" });

        const hashedPassword = await bcrypt.hash(newPassword, 10);
        user.password = hashedPassword;
        user.resetOtp = undefined;
        user.resetOtpExpiry = undefined;
        await user.save();

        res.status(200).json({ message: "Password reset successfully" });
    } catch (error) {
        console.error("Error in resetPassword:", error);
        res.status(500).json({ message: "Server error" });
    }
};

async function issueAuthTokensAndSetCookie(res, user, rememberMe = false) {
    const accessTokenExpiry = rememberMe ? '10m' : '3m';
    const refreshTokenExpiry = rememberMe ? '30d' : '7d';
    const refreshTokenMaxAge = rememberMe
        ? 30 * 24 * 60 * 60 * 1000
        : 7 * 24 * 60 * 60 * 1000;

    const accessToken = jwt.sign(
        { userId: user._id, role: user.role },
        process.env.ACCESS_SECRET,
        { expiresIn: accessTokenExpiry }
    );

    const refreshToken = jwt.sign(
        { userId: user._id },
        process.env.REFRESH_SECRET,
        { expiresIn: refreshTokenExpiry }
    );

    user.refreshToken = refreshToken;
    user.modifiedAt = new Date();
    await user.save();

    res.cookie('refreshToken', refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
        maxAge: refreshTokenMaxAge
    });

    return { accessToken, refreshToken };
}

function getOAuthConfig(provider, req) {
    const rawBase =
        process.env.BACKEND_URL ||
        `${req.protocol}://${req.get('host')}`;
    const backendBase = rawBase.replace(/\/+$/, '');
    const redirectUri = `${backendBase}/api/auth/oauth/${provider}/callback`;

    if (provider === 'google') {
        return {
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
            authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
            tokenUrl: 'https://oauth2.googleapis.com/token',
            scope: 'openid email profile',
            redirectUri
        };
    }

    if (provider === 'github') {
        return {
            clientId: process.env.GITHUB_CLIENT_ID,
            clientSecret: process.env.GITHUB_CLIENT_SECRET,
            authUrl: 'https://github.com/login/oauth/authorize',
            tokenUrl: 'https://github.com/login/oauth/access_token',
            scope: 'read:user user:email',
            redirectUri
        };
    }

    return null;
}

const oauthRedirect = async (req, res) => {
    const { provider } = req.params;
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3001';
    const config = getOAuthConfig(provider, req);

    if (!config) {
        return res.redirect(`${frontendUrl}/login?oauth_error=${encodeURIComponent('Unsupported OAuth provider')}`);
    }

    if (!config.clientId || !config.clientSecret) {
        return res.redirect(
            `${frontendUrl}/login?oauth_error=${encodeURIComponent(
                `${provider.toUpperCase()} OAuth is not configured yet. Please set ${provider.toUpperCase()}_CLIENT_ID and ${provider.toUpperCase()}_CLIENT_SECRET in backend .env.`
            )}`
        );
    }

    const state = crypto.randomBytes(24).toString('hex');
    res.cookie('oauth_state', state, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 10 * 60 * 1000
    });

    const params = new URLSearchParams({
        client_id: config.clientId,
        redirect_uri: config.redirectUri,
        response_type: 'code',
        scope: config.scope,
        state
    });

    if (provider === 'google') {
        params.set('access_type', 'offline');
        params.set('prompt', 'select_account');
    }

    return res.redirect(`${config.authUrl}?${params.toString()}`);
};

const oauthCallback = async (req, res) => {
    const { provider } = req.params;
    const { code, state, error: oauthErr } = req.query;
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3001';
    const storedState = req.cookies?.oauth_state;

    res.clearCookie('oauth_state');

    if (oauthErr) {
        return res.redirect(`${frontendUrl}/login?oauth_error=${encodeURIComponent(String(oauthErr))}`);
    }

    if (!code || !state || !storedState || state !== storedState) {
        return res.redirect(`${frontendUrl}/login?oauth_error=${encodeURIComponent('Invalid OAuth state. Please try again.')}`);
    }

    const config = getOAuthConfig(provider, req);
    if (!config || !config.clientId || !config.clientSecret) {
        return res.redirect(`${frontendUrl}/login?oauth_error=${encodeURIComponent('OAuth provider not configured')}`);
    }

    try {
        let email = '';
        let name = '';
        let avatar = '';
        let oauthId = '';

        if (provider === 'google') {
            const tokenRes = await fetch(config.tokenUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams({
                    code: String(code),
                    client_id: config.clientId,
                    client_secret: config.clientSecret,
                    redirect_uri: config.redirectUri,
                    grant_type: 'authorization_code'
                })
            });
            const tokenData = await tokenRes.json();
            if (!tokenRes.ok || !tokenData.access_token) {
                throw new Error(tokenData.error_description || 'Google token exchange failed');
            }

            const profileRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
                headers: { Authorization: `Bearer ${tokenData.access_token}` }
            });
            const profile = await profileRes.json();
            email = (profile.email || '').toLowerCase();
            name = profile.name || email.split('@')[0];
            avatar = profile.picture || '';
            oauthId = String(profile.id || '');
        } else if (provider === 'github') {
            const tokenRes = await fetch(config.tokenUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json'
                },
                body: JSON.stringify({
                    client_id: config.clientId,
                    client_secret: config.clientSecret,
                    code: String(code),
                    redirect_uri: config.redirectUri
                })
            });
            const tokenData = await tokenRes.json();
            if (!tokenRes.ok || !tokenData.access_token) {
                throw new Error(tokenData.error_description || 'GitHub token exchange failed');
            }

            const ghHeaders = {
                Authorization: `Bearer ${tokenData.access_token}`,
                'User-Agent': 'CoderHaveli-OAuth'
            };
            const profileRes = await fetch('https://api.github.com/user', { headers: ghHeaders });
            const profile = await profileRes.json();

            email = (profile.email || '').toLowerCase();
            if (!email) {
                const emailsRes = await fetch('https://api.github.com/user/emails', { headers: ghHeaders });
                const emails = await emailsRes.json();
                if (Array.isArray(emails)) {
                    const primary = emails.find((e) => e.primary && e.verified) || emails.find((e) => e.verified) || emails[0];
                    email = (primary?.email || '').toLowerCase();
                }
            }
            name = profile.name || profile.login || email.split('@')[0];
            avatar = profile.avatar_url || '';
            oauthId = String(profile.id || '');
        }

        if (!email) {
            throw new Error('Could not retrieve a verified email from provider');
        }

        const User = mongoose.model('User');
        let user = await User.findOne({ email, isDeleted: false });

        if (!user) {
            const username = await generateUserName(name || email.split('@')[0]);
            user = new User({
                name,
                email,
                username,
                role: 'user',
                authProvider: provider,
                oauthId,
                isVerified: true,
                ...(avatar ? { avatar } : {})
            });
            await user.save();
        } else {
            if (!user.isVerified) user.isVerified = true;
            if (!user.oauthId && oauthId) user.oauthId = oauthId;
            if (avatar && !user.avatar) user.avatar = avatar;
        }

        await issueAuthTokensAndSetCookie(res, user, true);
        return res.redirect(`${frontendUrl}/oauth/callback?status=success`);
    } catch (error) {
        console.error('OAuth callback error:', error);
        return res.redirect(`${frontendUrl}/login?oauth_error=${encodeURIComponent(error.message || 'OAuth login failed')}`);
    }
};

module.exports = {
    register,
    verifyRegistrationOTP,
    resendRegistrationOTP,
    verifyPasswordResetOTP,
    login,
    logout,
    refresh,
    forgetPassword,
    resetPassword,
    oauthRedirect,
    oauthCallback
};