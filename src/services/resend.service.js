const { Resend } = require('resend');
const config = require('../config/env');
const logger = require('../utils/logger');

// Initialize Resend client if configured
let resendClient = null;
const apiKey = config.resend?.apiKey || process.env.RESEND_API_KEY;

if (apiKey && !apiKey.includes('YOUR_RESEND_API_KEY') && apiKey !== 'your_resend_api_key') {
  resendClient = new Resend(apiKey);
} else {
  logger.warn('Resend API Key is not configured. Falling back to offline log mode for email OTPs.');
}

/**
 * Sends a 6-digit email OTP using Resend.com
 * @param {string} email - Recipient email address
 * @param {string} code - 6-digit OTP code
 * @returns {Promise<Object>}
 */
const sendOtpEmail = async (email, code) => {
  const fromEmail = config.resend?.fromEmail || 'notifications@ritwikjoshi.com';

  if (!resendClient) {
    logger.info(`[OFFLINE MOCK OTP] Email: ${email} | OTP Code: ${code}`);
    return { success: true, mock: true };
  }

  try {
    const response = await resendClient.emails.send({
      from: fromEmail,
      to: email,
      subject: 'Your Robosa Login OTP',
      html: `
        <div style="font-family: sans-serif; max-width: 500px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; rounded: 12px;">
          <h2 style="color: #0ea5e9; font-weight: 300; letter-spacing: 0.1em;">ROBOSA PORTAL</h2>
          <p style="font-size: 16px; color: #334155;">You requested an access code to log into the Robosa Robot Management Portal.</p>
          <div style="margin: 24px 0; padding: 16px; background-color: #f8fafc; border-radius: 8px; text-align: center;">
            <span style="font-size: 32px; font-weight: bold; letter-spacing: 0.2em; color: #0f172a;">${code}</span>
          </div>
          <p style="font-size: 14px; color: #64748b;">This OTP code is valid for 10 minutes. Please do not share it with anyone.</p>
          <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
          <p style="font-size: 12px; color: #94a3b8; text-align: center;">One Portal. Every Robot. Zero Friction.</p>
        </div>
      `,
    });

    const data = response || {};
    if (data.error) {
      logger.error(`Resend email dispatch failed: ${JSON.stringify(data.error)}`);
      throw new Error(`Failed to send OTP email: ${data.error.message || 'Unknown error'}`);
    }

    logger.info(`OTP email dispatched successfully to ${email} (ID: ${data.data?.id || 'unknown'})`);
    return { success: true, emailId: data.data?.id };
  } catch (err) {
    logger.error(`Resend service error: ${err.message}`);
    throw err;
  }
};

module.exports = {
  sendOtpEmail,
};
