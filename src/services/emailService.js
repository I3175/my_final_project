const nodemailer = require('nodemailer');
const logger = require('../utils/logger');

class EmailService {
  constructor() {
    this.transporter = null;
    this.configureTransporter();
  }

  configureTransporter() {
    const {
      SMTP_HOST,
      SMTP_PORT,
      SMTP_USER,
      SMTP_PASS,
      SMTP_SECURE
    } = process.env;

    if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) {
      logger.warn('Email service is not fully configured. Set SMTP_* env vars to enable email sending.');
      this.transporter = null;
      return;
    }

    this.transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: parseInt(SMTP_PORT, 10),
      secure: SMTP_SECURE === 'true',
      auth: {
        user: SMTP_USER,
        pass: SMTP_PASS
      }
    });
  }

  ensureTransporter() {
    if (!this.transporter) {
      const error = new Error('Email service not configured. Please set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS in .env');
      error.statusCode = 500;
      throw error;
    }
  }

  async sendMail(options) {
    this.ensureTransporter();
    const from = process.env.EMAIL_FROM || 'TaskMaster <no-reply@taskmaster.local>';
    const mailOptions = {
      from,
      ...options
    };

    return this.transporter.sendMail(mailOptions);
  }

  async sendPasswordResetCode(email, code) {
    const subject = 'TaskMaster password reset code';
    const text = `Your TaskMaster verification code is ${code}. It expires in ${process.env.RESET_OTP_EXPIRY_MINUTES || 10} minutes.`;
    const html = `
      <p>Hi,</p>
      <p>You recently requested to reset your TaskMaster password.</p>
      <p style="font-size:24px;font-weight:bold;letter-spacing:4px;">${code}</p>
      <p>This code expires in ${process.env.RESET_OTP_EXPIRY_MINUTES || 10} minutes.</p>
      <p>If you did not request this, you can safely ignore this email.</p>
    `;

    await this.sendMail({
      to: email,
      subject,
      text,
      html
    });
  }
}

module.exports = new EmailService();

