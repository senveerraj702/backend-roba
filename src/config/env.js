const dotenv = require('dotenv');
const Joi = require('joi');
const path = require('path');

// Load .env from project root (two levels up from src/config/)
dotenv.config({ path: path.join(__dirname, '../../.env') });

// ---------------------------------------------------------------------------
// Environment Variable Schema
// ---------------------------------------------------------------------------
// REQUIRED variables will throw a hard error on startup if missing.
// OPTIONAL variables have safe defaults and will never crash the server.
//
// DISABLED variables (JWT, MongoDB) are defined here so they are documented
// and can be re-enabled simply by un-commenting the relevant line(s) below.
// ---------------------------------------------------------------------------
const envVarsSchema = Joi.object()
  .keys({
    // ── Server ──────────────────────────────────────────────────────────────
    NODE_ENV: Joi.string()
      .valid('production', 'development', 'test')
      .default('production')
      .description('Runtime environment. Enables extra logging in "development".'),

    PORT: Joi.number()
      .default(3000)
      .description('TCP port the HTTP server listens on.'),

    // ── Database (PostgreSQL via Supabase) ── REQUIRED ──────────────────────
    DATABASE_URL: Joi.string()
      .required()
      .description('Full PostgreSQL connection string. e.g. postgresql://user:pass@host:5432/db'),

    // ── Supabase ── REQUIRED ─────────────────────────────────────────────────
    SUPABASE_URL: Joi.string()
      .required()
      .description('Supabase project URL. Found in Project → Settings → API.'),

    SUPABASE_ANON_KEY: Joi.string()
      .required()
      .description('Supabase anon/public key used for client-side auth verification.'),

    // SUPABASE_SERVICE_ROLE_KEY is only needed if you use the admin client (bypasses RLS).
    // Keep it secret — never expose in the frontend.
    SUPABASE_SERVICE_ROLE_KEY: Joi.string()
      .allow('')
      .optional()
      .default('')
      .description('(Optional) Supabase service-role key for admin operations. Leave blank if unused.'),

    // SUPABASE_DB_PASSWORD is stored for reference / manual DB access only.
    // It is NOT used by the application directly — DATABASE_URL contains the password.
    SUPABASE_DB_PASSWORD: Joi.string()
      .allow('')
      .optional()
      .default('')
      .description('(Optional/Reference) Raw Supabase DB password. Not used by app code; stored for ops reference.'),

    // ── Email (Resend) ── REQUIRED ───────────────────────────────────────────
    RESEND_API_KEY: Joi.string()
      .required()
      .description('Resend.com API key for transactional email (OTP delivery).'),

    RESEND_FROM_EMAIL: Joi.string()
      .default('notifications@ritwikjoshi.com')
      .description('(Optional) "From" address used in outgoing Resend emails.'),

    // ── MQTT (Robot Bridge) ── OPTIONAL / CURRENTLY DISABLED ────────────────
    // Set ENABLE_MQTT=true AND provide MQTT_BROKER_URL to activate the bridge.
    // When disabled the server starts normally; robot comms fall back to Socket.IO only.
    ENABLE_MQTT: Joi.boolean()
      .default(false)
      .description('(Optional) Set to true to activate the MQTT↔Socket.IO bridge.'),

    MQTT_BROKER_URL: Joi.string()
      .allow('')
      .optional()
      .default('')
      .description('(Optional) MQTT broker connection URL. e.g. mqtt://localhost:1883 or mqtts://broker.example.com:8883'),

    // ── AI Service ── OPTIONAL ───────────────────────────────────────────────
    AI_SERVICE_API_KEY: Joi.string()
      .allow('')
      .optional()
      .default('')
      .description('(Optional) API key for the external AI inference service. Leave blank to disable AI features.'),

    // ── JWT ── DISABLED (Supabase tokens used instead) ──────────────────────
    // Kept here for documentation. Re-enable by un-commenting and requiring it,
    // then wiring it into a jwt.sign / jwt.verify call in auth.service.js.
    // JWT_SECRET: Joi.string()
    //   .required()
    //   .description('Secret key for signing JWT access/refresh tokens.'),
    // JWT_ACCESS_EXPIRATION_MINUTES: Joi.number().default(30),
    // JWT_REFRESH_EXPIRATION_DAYS: Joi.number().default(30),

    // ── MongoDB ── DISABLED (PostgreSQL/Supabase used instead) ──────────────
    // Kept here for documentation. Re-enable if you add a Mongoose adapter.
    // MONGODB_URI: Joi.string()
    //   .required()
    //   .description('MongoDB connection URI. e.g. mongodb://localhost:27017/roba'),
  })
  .unknown(); // Allow any extra env vars (e.g. PATH, npm_package_version) without error

// ---------------------------------------------------------------------------
// Validate & throw on missing required variables
// ---------------------------------------------------------------------------
const { value: envVars, error } = envVarsSchema
  .prefs({ errors: { label: 'key' } })
  .validate(process.env);

if (error) {
  throw new Error(`Config validation error: ${error.message}`);
}

// ---------------------------------------------------------------------------
// Exported config object — import this everywhere instead of process.env
// ---------------------------------------------------------------------------
module.exports = {
  env: envVars.NODE_ENV,
  port: envVars.PORT,

  db: {
    url: envVars.DATABASE_URL,
  },

  supabase: {
    url: envVars.SUPABASE_URL,
    anonKey: envVars.SUPABASE_ANON_KEY,
    serviceRoleKey: envVars.SUPABASE_SERVICE_ROLE_KEY, // '' when not set
  },

  resend: {
    apiKey: envVars.RESEND_API_KEY,
    fromEmail: envVars.RESEND_FROM_EMAIL,
  },

  // MQTT is only active when BOTH the flag is true AND a broker URL is provided.
  mqtt: {
    enabled: envVars.ENABLE_MQTT && !!envVars.MQTT_BROKER_URL,
    url: envVars.MQTT_BROKER_URL,
  },

  ai: {
    apiKey: envVars.AI_SERVICE_API_KEY,
  },

  // jwt: {                          // ← re-enable when JWT auth is wired back
  //   secret: envVars.JWT_SECRET,
  //   accessExpirationMinutes: envVars.JWT_ACCESS_EXPIRATION_MINUTES,
  //   refreshExpirationDays: envVars.JWT_REFRESH_EXPIRATION_DAYS,
  // },
};
