const dotenv = require('dotenv');
const Joi = require('joi');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '../../.env') });

const envVarsSchema = Joi.object()
  .keys({
    NODE_ENV: Joi.string().valid('production', 'development', 'test').required(),
    PORT: Joi.number().default(3000),
    MQTT_BROKER_URL: Joi.string().allow('').optional().description('MQTT broker URL'),
    ENABLE_MQTT: Joi.boolean().default(true).description('Enable MQTT bridge'),
    JWT_SECRET: Joi.string().required().description('JWT secret key'),
    JWT_REFRESH_SECRET: Joi.string().default('supersecretrefreshkey').description('JWT refresh secret key'),
    DATABASE_URL: Joi.string().default('postgres://postgres:postgres@localhost:5432/roba'),
    AI_SERVICE_API_KEY: Joi.string().allow('').optional(),
    MONGODB_URI: Joi.string().required().description('MongoDB URI'),
    SUPABASE_URL: Joi.string().allow('').optional(),
    SUPABASE_ANON_KEY: Joi.string().allow('').optional(),
    SUPABASE_DB_PASSWORD: Joi.string().allow('').optional(),
    RESEND_API_KEY: Joi.string().allow('').optional(),
    RESEND_FROM_EMAIL: Joi.string().default('notifications@ritwikjoshi.com').description('Resend sender email'),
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
  mongodb: {
    url: envVars.MONGODB_URI,
  },
  mqtt: {
    enabled: envVars.ENABLE_MQTT && !!envVars.MQTT_BROKER_URL,
    url: envVars.MQTT_BROKER_URL,
  },
  jwt: {
    secret: envVars.JWT_SECRET,
    refreshSecret: envVars.JWT_REFRESH_SECRET,
    accessExpirationMinutes: 30,
    refreshExpirationDays: 30,
  },
  ai: {
    apiKey: envVars.AI_SERVICE_API_KEY,
  },
  supabase: {
    url: envVars.SUPABASE_URL,
    anonKey: envVars.SUPABASE_ANON_KEY,
    dbPassword: envVars.SUPABASE_DB_PASSWORD,
  },
  resend: {
    apiKey: envVars.RESEND_API_KEY,
    fromEmail: envVars.RESEND_FROM_EMAIL,
  },
};
