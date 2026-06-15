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
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Your Robosa Login OTP</title>
          <style>
            @media only screen and (max-width: 620px) {
              .container {
                width: 100% !important;
                padding: 10px !important;
              }
            }
          </style>
        </head>
        <body style="margin: 0; padding: 0; background-color: #0f0e17; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased;">
          <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #0f0e17; min-height: 100vh;">
            <tr>
              <td align="center" valign="top" style="padding: 40px 10px;">
                <table border="0" cellpadding="0" cellspacing="0" width="100%" class="container" style="max-width: 600px; width: 100%; background-color: #0f0e17; border-collapse: collapse;">
                  <tr>
                    <td style="background: linear-gradient(90deg, #7c6af7 0%, #a093ff 100%), #7c6af7; height: 6px; font-size: 0; line-height: 0; border-radius: 8px 8px 0 0;">
                      &nbsp;
                    </td>
                  </tr>
                  <tr>
                    <td style="padding: 40px 30px; text-align: center;">
                      <table border="0" cellpadding="0" cellspacing="0" width="100%">
                        <tr>
                          <td align="center" style="padding-bottom: 30px;">
                            <span style="font-size: 24px; font-weight: 800; letter-spacing: 0.15em; color: #ffffff; text-transform: uppercase;">
                              ROBOSA
                            </span>
                          </td>
                        </tr>
                      </table>
                      <table border="0" cellpadding="0" cellspacing="0" width="100%">
                        <tr>
                          <td align="center" style="padding-bottom: 24px;">
                            <h1 style="font-size: 20px; font-weight: 600; color: #ffffff; margin: 0; letter-spacing: -0.01em;">
                              Verification Code
                            </h1>
                          </td>
                        </tr>
                        <tr>
                          <td align="center" style="padding-bottom: 32px;">
                            <p style="font-size: 15px; line-height: 1.6; color: #a09bb8; margin: 0; max-width: 440px;">
                              Please use the following verification code to access the Robosa Robot Management Portal.
                            </p>
                          </td>
                        </tr>
                      </table>
                      <table border="0" cellpadding="0" cellspacing="0" width="100%">
                        <tr>
                          <td align="center" style="padding-bottom: 32px;">
                            <div style="background-color: #1a1830; border: 1px solid #7c6af7; border-radius: 8px; padding: 24px; display: inline-block; min-width: 280px;">
                              <span style="font-size: 38px; font-weight: 800; letter-spacing: 0.25em; color: #ffffff; line-height: 1; display: inline-block; padding-left: 0.25em;">${code}</span>
                            </div>
                          </td>
                        </tr>
                      </table>
                      <table border="0" cellpadding="0" cellspacing="0" width="100%">
                        <tr>
                          <td style="border-top: 1px solid #232135; padding-bottom: 24px;"></td>
                        </tr>
                      </table>
                      <table border="0" cellpadding="0" cellspacing="0" width="100%">
                        <tr>
                          <td align="center" style="padding-bottom: 16px;">
                            <p style="font-size: 13px; color: #726e8d; margin: 0;">
                              This code expires in <strong style="color: #7c6af7;">10 minutes</strong>.
                            </p>
                          </td>
                        </tr>
                        <tr>
                          <td align="center">
                            <p style="font-size: 12px; color: #514e67; margin: 0;">
                              If you did not request this, you can safely ignore this email.
                            </p>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </body>
        </html>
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
