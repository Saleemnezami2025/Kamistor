const jwt = require('jsonwebtoken');
const pool = require('../config/db');

// Checks the sign-in token, then the database: a deactivated account, or a token issued before
// the password was changed ("sign out everywhere"), is refused straight away.
module.exports = async (req, res, next) => {
  let decoded;
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    if (!token) {
      return res.status(401).json({ error: 'No token, authorization denied' });
    }
    decoded = jwt.verify(token, process.env.JWT_SECRET);
    // Short-lived "enter your 6-digit code" tokens are not sign-ins
    if (decoded.purpose) throw new Error('wrong token type');
  } catch (error) {
    return res.status(401).json({ error: 'Token is not valid' });
  }
  try {
    const [rows] = await pool.query('SELECT is_active, token_version FROM users WHERE id = ?', [decoded.id]);
    const user = rows[0];
    if (!user || user.is_active === false || (Number(user.token_version) || 0) !== (Number(decoded.tv) || 0)) {
      return res.status(401).json({ error: 'Please sign in again' });
    }
    req.user = decoded;
    next();
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
