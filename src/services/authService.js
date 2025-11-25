const bcrypt = require('bcryptjs');
const https = require('https');
const querystring = require('querystring');
const crypto = require('crypto');
const db = require('../config/database');
const { generateToken } = require('../utils/jwt');
const emailService = require('./emailService');
const { PASSWORD_RESET, VALIDATION } = require('../config/constants');

const generateOtp = () => Math.floor(100000 + Math.random() * 900000).toString();
const minutesFromNow = (minutes) => new Date(Date.now() + minutes * 60000).toISOString();
const isExpired = (isoDate) => !isoDate || new Date(isoDate).getTime() < Date.now();
const normalizeEmail = (email) => email.trim().toLowerCase();

class AuthService {
  /**
   * Register new user
   */
  async register(userData) {
    const { email, password, type, full_name, phone, bio } = userData;

    // Check if user already exists
    const existingUser = await db.get(
      'SELECT id FROM users WHERE email = ?',
      [email]
    );

    if (existingUser) {
      throw new Error('Email already registered');
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Insert user
    const result = await db.run(
      `INSERT INTO users (email, password, type, full_name, phone, bio, is_verified, is_active)
       VALUES (?, ?, ?, ?, ?, ?, 0, 1)`,
      [email, hashedPassword, type, full_name || null, phone || null, bio || null]
    );

    // Get created user
    const user = await db.get(
      'SELECT id, email, type, full_name, phone, bio, rating, total_reviews, balance, is_verified, is_active, created_at FROM users WHERE id = ?',
      [result.id]
    );

    // Generate token
    const token = generateToken({
      userId: user.id,
      email: user.email,
      type: user.type
    });

    return {
      user,
      token
    };
  }

  /**
   * Login user
   */
  async login(email, password, rememberMe = false) {
    // Find user
    const user = await db.get(
      'SELECT * FROM users WHERE email = ?',
      [email]
    );

    if (!user) {
      throw new Error('Invalid email or password');
    }

    // Check if account is active
    if (!user.is_active) {
      throw new Error('Account has been deactivated');
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      throw new Error('Invalid email or password');
    }

    // Generate token with remember me option
    const token = generateToken({
      userId: user.id,
      email: user.email,
      type: user.type
    }, rememberMe);

    // Remove password from response
    delete user.password;

    return {
      user,
      token
    };
  }

  /**
   * Get user profile
   */
  async getProfile(userId) {
    const user = await db.get(
      'SELECT id, email, type, full_name, phone, avatar, bio, address, rating, total_reviews, balance, is_verified, is_active, created_at, updated_at FROM users WHERE id = ?',
      [userId]
    );

    if (!user) {
      throw new Error('User not found');
    }

    return user;
  }

  /**
   * Update user profile
   */
  async updateProfile(userId, updates) {
    const allowedFields = ['full_name', 'phone', 'bio', 'address', 'avatar'];
    const fields = [];
    const values = [];

    // Build dynamic update query
    Object.keys(updates).forEach(key => {
      if (allowedFields.includes(key)) {
        fields.push(`${key} = ?`);
        values.push(updates[key]);
      }
    });

    if (fields.length === 0) {
      throw new Error('No valid fields to update');
    }

    values.push(userId);

    await db.run(
      `UPDATE users SET ${fields.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      values
    );

    return this.getProfile(userId);
  }

  /**
   * Change password
   */
  async changePassword(userId, currentPassword, newPassword) {
    // Get current password
    const user = await db.get(
      'SELECT password FROM users WHERE id = ?',
      [userId]
    );

    if (!user) {
      throw new Error('User not found');
    }

    // Verify current password
    const isPasswordValid = await bcrypt.compare(currentPassword, user.password);

    if (!isPasswordValid) {
      throw new Error('Current password is incorrect');
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Update password
    await db.run(
      'UPDATE users SET password = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [hashedPassword, userId]
    );

    return { message: 'Password changed successfully' };
  }

  /**
   * Request password reset (email only)
   */
  async requestPasswordReset(email) {
    if (!email) {
      const error = new Error('Email is required');
      error.statusCode = 400;
      throw error;
    }

    const normalizedEmail = normalizeEmail(email);
    const user = await db.get(
      'SELECT id, email FROM users WHERE LOWER(email) = ?',
      [normalizedEmail]
    );

    if (!user) {
      const error = new Error('No account found with that email');
      error.statusCode = 404;
      throw error;
    }

    // Clean up existing requests for user
    await db.run(
      'DELETE FROM password_resets WHERE user_id = ?',
      [user.id]
    );

    const otp = generateOtp();
    const otpHash = await bcrypt.hash(otp, 10);
    const expiresAt = minutesFromNow(PASSWORD_RESET.OTP_EXPIRY_MINUTES);

    await db.run(
      `INSERT INTO password_resets (
        user_id,
        email,
        otp_hash,
        expires_at,
        verified,
        reset_token,
        reset_token_expires,
        consumed,
        attempts,
        created_at,
        updated_at
      ) VALUES (?, ?, ?, ?, 0, NULL, NULL, 0, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
      [user.id, user.email, otpHash, expiresAt]
    );

    await emailService.sendPasswordResetCode(user.email, otp);

    return {
      email: user.email,
      expiresIn: PASSWORD_RESET.OTP_EXPIRY_MINUTES * 60
    };
  }

  /**
   * Verify OTP sent to email
   */
  async verifyPasswordResetOtp(email, otp) {
    if (!email || !otp) {
      const error = new Error('Email and OTP are required');
      error.statusCode = 400;
      throw error;
    }

    const normalizedEmail = normalizeEmail(email);
    const record = await db.get(
      `SELECT * FROM password_resets
       WHERE LOWER(email) = ?
       AND consumed = 0
       ORDER BY created_at DESC
       LIMIT 1`,
      [normalizedEmail]
    );

    if (!record) {
      const error = new Error('No active reset request found');
      error.statusCode = 404;
      throw error;
    }

    if (record.verified && record.reset_token && !isExpired(record.reset_token_expires)) {
      return {
        resetToken: record.reset_token,
        expiresIn: Math.max(
          0,
          Math.floor((new Date(record.reset_token_expires).getTime() - Date.now()) / 1000)
        )
      };
    }

    if (isExpired(record.expires_at)) {
      await db.run('DELETE FROM password_resets WHERE id = ?', [record.id]);
      const error = new Error('Verification code expired. Please request a new one.');
      error.statusCode = 400;
      throw error;
    }

    const isMatch = await bcrypt.compare(otp, record.otp_hash);

    if (!isMatch) {
      const attempts = (record.attempts || 0) + 1;
      if (attempts >= PASSWORD_RESET.MAX_OTP_ATTEMPTS) {
        await db.run('DELETE FROM password_resets WHERE id = ?', [record.id]);
        const error = new Error('Too many invalid attempts. Please request a new code.');
        error.statusCode = 429;
        throw error;
      }

      await db.run(
        'UPDATE password_resets SET attempts = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [attempts, record.id]
      );

      const error = new Error('Invalid verification code');
      error.statusCode = 400;
      throw error;
    }

    const resetToken = crypto.randomBytes(48).toString('hex');
    const resetTokenExpires = minutesFromNow(PASSWORD_RESET.TOKEN_EXPIRY_MINUTES);

    await db.run(
      `UPDATE password_resets
       SET verified = 1,
           attempts = 0,
           reset_token = ?,
           reset_token_expires = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [resetToken, resetTokenExpires, record.id]
    );

    return {
      resetToken,
      expiresIn: PASSWORD_RESET.TOKEN_EXPIRY_MINUTES * 60
    };
  }

  /**
   * Reset password using verified token
   */
  async resetPassword(resetToken, newPassword) {
    if (!resetToken || !newPassword) {
      const error = new Error('Reset token and new password are required');
      error.statusCode = 400;
      throw error;
    }

    if (newPassword.length < VALIDATION.PASSWORD_MIN_LENGTH) {
      const error = new Error(`Password must be at least ${VALIDATION.PASSWORD_MIN_LENGTH} characters`);
      error.statusCode = 400;
      throw error;
    }

    const record = await db.get(
      `SELECT * FROM password_resets
       WHERE reset_token = ?
       AND verified = 1
       AND consumed = 0
       LIMIT 1`,
      [resetToken]
    );

    if (!record) {
      const error = new Error('Invalid or expired reset token');
      error.statusCode = 400;
      throw error;
    }

    if (isExpired(record.reset_token_expires)) {
      await db.run('DELETE FROM password_resets WHERE id = ?', [record.id]);
      const error = new Error('Reset token has expired. Please request a new password reset.');
      error.statusCode = 400;
      throw error;
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await db.run(
      'UPDATE users SET password = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [hashedPassword, record.user_id]
    );

    await db.run(
      `UPDATE password_resets
       SET consumed = 1,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [record.id]
    );

    return { message: 'Password reset successfully' };
  }

  /**
   * Get base URL - prefer zrok public URL if available
   */
  getBaseUrl() {
    // Try to get zrok public URL first
    try {
      const zrokService = require('./zrokService');
      const zrokUrl = zrokService.getPublicUrl();
      if (zrokUrl) {
        return zrokUrl;
      }
    } catch (error) {
      // Zrok service not available, continue with other options
    }
    
    // Fallback to environment variable or localhost
    return process.env.BACKEND_URL || process.env.APP_URL || 'http://localhost:3000';
  }

  /**
   * Get Google OAuth authorization URL
   */
  getGoogleAuthUrl() {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const baseUrl = this.getBaseUrl();
    const redirectUri = process.env.GOOGLE_REDIRECT_URI || `${baseUrl}/api/auth/google/callback`;
    
    if (!clientId) {
      throw new Error('Google OAuth not configured. Please set GOOGLE_CLIENT_ID in environment variables.');
    }

    // Generate state for CSRF protection
    const state = crypto.randomBytes(32).toString('hex');
    
    const params = {
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      access_type: 'offline',
      prompt: 'consent',
      state: state
    };

    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${querystring.stringify(params)}`;
    
    return { url: authUrl, state };
  }

  /**
   * Exchange authorization code for access token
   */
  async exchangeCodeForToken(code) {
    return new Promise((resolve, reject) => {
      const clientId = process.env.GOOGLE_CLIENT_ID;
      const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
      const baseUrl = this.getBaseUrl();
      const redirectUri = process.env.GOOGLE_REDIRECT_URI || `${baseUrl}/api/auth/google/callback`;

      if (!clientId || !clientSecret) {
        return reject(new Error('Google OAuth not configured. Please set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in environment variables.'));
      }

      const postData = querystring.stringify({
        code: code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code'
      });

      const options = {
        hostname: 'oauth2.googleapis.com',
        path: '/token',
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Content-Length': postData.length
        }
      };

      const req = https.request(options, (res) => {
        let data = '';

        res.on('data', (chunk) => {
          data += chunk;
        });

        res.on('end', () => {
          try {
            const response = JSON.parse(data);
            if (res.statusCode !== 200) {
              return reject(new Error(response.error_description || 'Failed to exchange code for token'));
            }
            resolve(response);
          } catch (error) {
            reject(new Error('Invalid response from Google'));
          }
        });
      });

      req.on('error', (error) => {
        reject(error);
      });

      req.write(postData);
      req.end();
    });
  }

  /**
   * Get user info from Google using access token
   */
  async getGoogleUserInfo(accessToken) {
    return new Promise((resolve, reject) => {
      const options = {
        hostname: 'www.googleapis.com',
        path: '/oauth2/v2/userinfo',
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${accessToken}`
        }
      };

      const req = https.request(options, (res) => {
        let data = '';

        res.on('data', (chunk) => {
          data += chunk;
        });

        res.on('end', () => {
          try {
            const userInfo = JSON.parse(data);
            if (res.statusCode !== 200) {
              return reject(new Error(userInfo.error?.message || 'Failed to get user info'));
            }
            resolve(userInfo);
          } catch (error) {
            reject(new Error('Invalid response from Google'));
          }
        });
      });

      req.on('error', (error) => {
        reject(error);
      });

      req.end();
    });
  }

  /**
   * Handle Google OAuth callback
   */
  async handleGoogleCallback(code) {
    // Exchange code for token
    const tokenResponse = await this.exchangeCodeForToken(code);
    const { access_token } = tokenResponse;

    // Get user info from Google
    const googleUser = await this.getGoogleUserInfo(access_token);

    if (!googleUser.email) {
      throw new Error('Google account does not have an email address');
    }

    // Check if user exists
    let user = await db.get(
      'SELECT * FROM users WHERE email = ?',
      [googleUser.email]
    );

    if (user) {
      // User exists, check if account is active
      if (!user.is_active) {
        throw new Error('Account has been deactivated');
      }

      // Update user info from Google if needed
      if (googleUser.picture && !user.avatar) {
        await db.run(
          'UPDATE users SET avatar = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [googleUser.picture, user.id]
        );
      }

      if (googleUser.name && !user.full_name) {
        await db.run(
          'UPDATE users SET full_name = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [googleUser.name, user.id]
        );
      }

      // Get updated user
      user = await db.get(
        'SELECT id, email, type, full_name, phone, bio, rating, total_reviews, balance, is_verified, is_active, created_at FROM users WHERE id = ?',
        [user.id]
      );
    } else {
      // New user - create account
      // Default to 'client' type for Google OAuth users
      // You might want to add a way to select user type during OAuth flow
      const defaultType = 'client';
      
      const placeholderPassword = crypto.randomBytes(32).toString('hex');
      const hashedPlaceholder = await bcrypt.hash(placeholderPassword, 10);

      const result = await db.run(
        `INSERT INTO users (email, password, type, full_name, avatar, is_verified, is_active)
         VALUES (?, ?, ?, ?, ?, 1, 1)`,
        [
          googleUser.email,
          hashedPlaceholder,
          defaultType,
          googleUser.name || null,
          googleUser.picture || null
        ]
      );

      user = await db.get(
        'SELECT id, email, type, full_name, phone, bio, rating, total_reviews, balance, is_verified, is_active, created_at FROM users WHERE id = ?',
        [result.id]
      );
    }

    // Generate JWT token
    const token = generateToken({
      userId: user.id,
      email: user.email,
      type: user.type
    });

    return {
      user,
      token
    };
  }
}

module.exports = new AuthService();