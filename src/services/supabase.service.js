const logger = require('../utils/logger');
const config = require('../config/env');

/**
 * Saves a user login record to the Supabase database.
 * Falls back to placeholders check to prevent errors when not configured.
 * 
 * @param {string} userId - The unique identifier of the user
 * @param {string} email - The email address of the user
 * @param {string} ipAddress - The client's IP address
 * @param {string} userAgent - The client's User Agent string
 */
const saveUserLogin = async (userId, email, ipAddress, userAgent) => {
  const url = config.supabase?.url || process.env.SUPABASE_URL;
  const anonKey = config.supabase?.anonKey || process.env.SUPABASE_ANON_KEY;

  // Basic check for configuration presence
  if (!url || !anonKey) {
    logger.warn('Supabase URL or Anon Key is not configured. Skipping saving user login.');
    return;
  }

  // Check if they are still placeholder values
  if (
    url.includes('APNA_SUPABASE_URL_YAHAN_DALO') ||
    anonKey.includes('APNI_ANON_KEY_YAHAN_DALO')
  ) {
    logger.debug('Supabase configuration contains placeholder values. Skipping saving user login.');
    return;
  }

  const loginTime = new Date().toISOString();
  const payload = {
    user_id: userId,
    email,
    login_time: loginTime,
    ip_address: ipAddress || null,
    user_agent: userAgent || null,
  };

  const endpoint = `${url.replace(/\/$/, '')}/rest/v1/user_logins`;

  const performInsert = async () => {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'apikey': anonKey,
        'Authorization': `Bearer ${anonKey}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=minimal',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Supabase insert failed with status ${response.status}: ${errorText}`);
    }
  };

  try {
    await performInsert();
    logger.info(`Login data saved for user: ${email} at ${loginTime}`);
  } catch (err) {
    logger.warn(`Failed to save login data to Supabase (attempt 1): ${err.message}. Retrying once...`);
    try {
      await performInsert();
      logger.info(`Login data saved for user: ${email} at ${loginTime}`);
    } catch (retryErr) {
      // Log the error silently as per requirements: "log the error silently without breaking the login flow"
      logger.error(`Failed to save login data to Supabase (attempt 2/final): ${retryErr.message}`);
    }
  }
};

module.exports = {
  saveUserLogin,
};
