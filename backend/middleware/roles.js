const auth = require('./auth');
const pool = require('../config/db');

// requireRole('admin', 'tailor') -> verifies the token, then re-reads role/is_active from the
// database so a demoted or deactivated staff member loses access immediately.
module.exports = (...roles) => [
  auth,
  async (req, res, next) => {
    try {
      const [users] = await pool.query(
        'SELECT role, is_active, full_name FROM users WHERE id = ?',
        [req.user.id]
      );

      if (users.length === 0) {
        return res.status(404).json({ error: 'User not found' });
      }

      const user = users[0];
      if (user.is_active === 0 || user.is_active === false) {
        return res.status(403).json({ error: 'This account has been deactivated' });
      }
      if (!roles.includes(user.role)) {
        return res.status(403).json({ error: 'You do not have access to this area' });
      }

      req.user.role = user.role;
      req.user.full_name = user.full_name;
      next();
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }
];
