const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const routes = require('./routes');
const errorHandler = require('./middlewares/errorHandler');

const app = express();

// Set security HTTP headers
app.use(helmet());

// Parse json request body
app.use(express.json());
// Parse urlencoded request body
app.use(express.urlencoded({ extended: true }));

// Enable cors
app.use(cors());

// HTTP request logger
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined'));
}

// Health Check / Root Routes
app.get('/health', (req, res) => res.status(200).json({ status: 'healthy' }));

app.get('/', async (req, res) => {
  const config = require('./config/env');
  const { pool } = require('./database/connection');

  // --- Database ping ---
  let dbStatus = 'loading';
  let dbMessage = 'Checking connection...';
  try {
    const client = await pool.connect();
    await client.query('SELECT 1');
    client.release();
    dbStatus = 'success';
    dbMessage = 'Connected';
  } catch (err) {
    dbStatus = 'failed';
    dbMessage = err.message || 'Unreachable';
  }

  // --- MQTT ---
  const mqttEnabled = config.mqtt?.enabled && !!config.mqtt?.url;
  const mqttStatus = mqttEnabled ? 'success' : 'disabled';
  const mqttMessage = mqttEnabled
    ? `Enabled — ${config.mqtt.url}`
    : 'Disabled (ENABLE_MQTT=false)';

  // --- Supabase config present? ---
  const supabaseStatus = config.supabase?.url && config.supabase?.anonKey ? 'success' : 'failed';
  const supabaseMessage = supabaseStatus === 'success' ? 'Configured' : 'Missing SUPABASE_URL or SUPABASE_ANON_KEY';

  // --- Resend config present? ---
  const resendStatus = config.resend?.apiKey ? 'success' : 'failed';
  const resendMessage = resendStatus === 'success' ? 'Configured' : 'Missing RESEND_API_KEY';

  // --- Overall ---
  const allOk = dbStatus === 'success' && supabaseStatus === 'success' && resendStatus === 'success';
  const overallStatus = allOk ? 'success' : 'degraded';

  const uptimeSeconds = Math.floor(process.uptime());
  const uptimeStr = `${Math.floor(uptimeSeconds / 3600)}h ${Math.floor((uptimeSeconds % 3600) / 60)}m ${uptimeSeconds % 60}s`;

  res.status(allOk ? 200 : 207).json({
    status: overallStatus,
    message: allOk ? '🟢 Robosa Server is fully operational' : '🟡 Robosa Server is running with degraded services',
    version: process.env.npm_package_version || '1.0.0',
    environment: config.env,
    uptime: uptimeStr,
    services: {
      database: { status: dbStatus, message: dbMessage },
      supabase:  { status: supabaseStatus,  message: supabaseMessage  },
      resend:    { status: resendStatus,    message: resendMessage    },
      mqtt:      { status: mqttStatus,      message: mqttMessage      },
    },
  });
});

// API Routes
app.use('/api', routes);

// Send 404 error for any unknown api request
app.use((req, res, next) => {
  const err = new Error('Not found');
  err.statusCode = 404;
  next(err);
});

// Error handling middleware
app.use(errorHandler);

module.exports = app;
