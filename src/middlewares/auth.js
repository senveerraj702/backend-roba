const config = require('../config/env');
const { query } = require('../database/connection');

const auth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const url = config.supabase?.url || process.env.SUPABASE_URL;
    const anonKey = config.supabase?.anonKey || process.env.SUPABASE_ANON_KEY;
    const cleanUrl = (url || '').replace(/\/$/, '');
    const endpoint = `${cleanUrl}/auth/v1/user`;

    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        'apikey': anonKey,
        'Authorization': `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      return res.status(401).json({ message: 'Invalid token' });
    }

    const supabaseUser = await response.json();
    if (!supabaseUser || !supabaseUser.id) {
      return res.status(401).json({ message: 'Invalid token' });
    }

    const result = await query('SELECT id, email, name, role, is_verified FROM users WHERE id = $1', [supabaseUser.id]);
    if (result.rows.length === 0) {
      return res.status(401).json({ message: 'User not found' });
    }

    req.user = result.rows[0];
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid token' });
  }
};

module.exports = auth;
