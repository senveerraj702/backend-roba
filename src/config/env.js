const dotenv = require('dotenv');
const Joi = require('joi');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '../../.env') });

const envVarsSchema = Joi.object()
  .keys({
    NODE_ENV: Joi.string().valid('production', 'development', 'test').default('production'),
    PORT: Joi.number().default(3000),
    // === REQUIRED: these 4 must be set ===
    DATABASE_URL: Joi.string().required().description('PostgreSQL connection string'),
    SUPABASE_URL: Joi.string().required().description('Supabase project URL'),
    SUPABASE_ANON_KEY: Joi.string().required().description('Supabase anon/public key'),
    RESEND_API_KEY: Joi.string().required().description('Resend email API key'),
    // === OPTIONAL with safe defaults ===
    RESEND_FROM_EMAIL: Joi.string().default('notifications@ritwikjoshi.com'),
    MQTT_BROKER_URL: Joi.string().allow('').optional().default(''),
    ENABLE_MQTT: Joi.boolean().default(false),
    AI_SERVICE_API_KEY: Joi.string().allow('').optional().default(''),
  })
  .unknown();

const { value: envVars, error } = envVarsSchema.prefs({ errors: { label: 'key' } }).validate(process.env);

if (error) {
  throw new Error(`Config validation error: ${error.message}`);
}

module.exports = {
  env: envVars.NODE_ENV,
  port: envVars.PORT,
  db: {
    url: envVars.DATABASE_URL,
  },
  mqtt: {
    enabled: envVars.ENABLE_MQTT && !!envVars.MQTT_BROKER_URL,
    url: envVars.MQTT_BROKER_URL,
  },
  ai: {
    apiKey: envVars.AI_SERVICE_API_KEY,
  },
  supabase: {
    url: envVars.SUPABASE_URL,
    anonKey: envVars.SUPABASE_ANON_KEY,
  },
  resend: {
    apiKey: envVars.RESEND_API_KEY,
    fromEmail: envVars.RESEND_FROM_EMAIL,
  },
};
