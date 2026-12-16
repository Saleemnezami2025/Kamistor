// Creates an admin account, or promotes an existing user to admin.
// Usage: npm run create-admin -- <email> <password> "<Full Name>"
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const pool = require('../config/db');

(async () => {
  const [email, password, ...nameParts] = process.argv.slice(2);
  const fullName = nameParts.join(' ') || 'Store Admin';

  if (!email || !password) {
    console.error('Usage: npm run create-admin -- <email> <password> "<Full Name>"');
    process.exit(1);
  }
  if (password.length < 8) {
    console.error('Password must be at least 8 characters.');
    process.exit(1);
  }

  try {
    const hashed = await bcrypt.hash(password, 10);
    const [existing] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      await pool.query(
        "UPDATE users SET role = 'admin', is_admin = TRUE, password = ?, full_name = ? WHERE id = ?",
        [hashed, fullName, existing[0].id]
      );
      console.log(`Promoted ${email} to admin and reset the password.`);
    } else {
      await pool.query(
        "INSERT INTO users (id, email, password, full_name, role, is_admin) VALUES (?, ?, ?, ?, 'admin', TRUE)",
        [uuidv4(), email, hashed, fullName]
      );
      console.log(`Created admin ${email}.`);
    }
  } catch (error) {
    console.error('Failed to create admin:', error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();
