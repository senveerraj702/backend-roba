const { query, pool } = require('../database/connection');

const promoteUser = async () => {
  const email = process.argv[2];
  if (!email) {
    console.log('\x1b[31mError: Please provide an email address.\x1b[0m');
    console.log('Usage: npm run promote-admin <email>');
    process.exit(1);
  }

  try {
    const result = await query(
      "UPDATE users SET role = 'admin' WHERE email = $1 RETURNING id, email, name, role",
      [email.trim().toLowerCase()]
    );

    if (result.rows.length === 0) {
      console.log(`\x1b[31mError: User with email "${email}" not found.\x1b[0m`);
      console.log('Please register the user first on the Sign Up page.');
      process.exit(1);
    }

    console.log('\x1b[32m✔ User successfully promoted to Admin:\x1b[0m');
    console.log(result.rows[0]);
    process.exit(0);
  } catch (error) {
    console.error('Error promoting user:', error);
    process.exit(1);
  } finally {
    // Close connection pool to exit cleanly
    await pool.end();
  }
};

promoteUser();
