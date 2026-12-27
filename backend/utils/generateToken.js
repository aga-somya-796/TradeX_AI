const jwt = require('jsonwebtoken');

/**
 * Generate JWT and set it in a secure HTTP-only cookie
 */
const generateToken = (res, userId) => {
  const secret = process.env.JWT_SECRET || 'fallback_tradex_jwt_secret_dev';
  const expiresIn = process.env.JWT_EXPIRES_IN || '1d';

  const token = jwt.sign({ id: userId }, secret, {
    expiresIn,
  });

  const isProduction = process.env.NODE_ENV === 'production';
  const isSecure = process.env.COOKIE_SECURE === 'true' || isProduction;

  res.cookie('token', token, {
    httpOnly: true,
    secure: isSecure,
    sameSite: isSecure ? 'none' : 'lax',
    maxAge: 24 * 60 * 60 * 1000, // 1 day in milliseconds
  });

  return token;
};

/**
 * Clear the authentication cookie
 */
const clearToken = (res) => {
  const isProduction = process.env.NODE_ENV === 'production';
  const isSecure = process.env.COOKIE_SECURE === 'true' || isProduction;

  res.cookie('token', '', {
    httpOnly: true,
    secure: isSecure,
    sameSite: isSecure ? 'none' : 'lax',
    expires: new Date(0),
  });
};

module.exports = {
  generateToken,
  clearToken,
};

