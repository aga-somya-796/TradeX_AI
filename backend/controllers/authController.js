const User = require('../models/User');
const Portfolio = require('../models/Portfolio');
const { generateToken, clearToken } = require('../utils/generateToken');

/**
 * Register New User
 * POST /api/auth/register
 */
const register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({
        status: 'error',
        message: 'An account with this email address already exists.',
      });
    }

    const user = await User.create({
      name,
      email,
      password,
    });

    // Initialize the user's paper trading portfolio with ₹1,00,000 virtual balance
    await Portfolio.create({
      userId: user._id,
      virtualBalance: 100000,
      holdings: [],
    });

    // Generate JWT and attach secure HTTP-only cookie
    generateToken(res, user._id);

    res.status(201).json({
      status: 'success',
      message: 'Account created successfully with ₹1,00,000 virtual capital.',
      user,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Authenticate User & Issue Session Cookie
 * POST /api/auth/login
 */
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid email or password credentials.',
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid email or password credentials.',
      });
    }

    // Ensure user has a portfolio initialized
    const existingPortfolio = await Portfolio.findOne({ userId: user._id });
    if (!existingPortfolio) {
      await Portfolio.create({
        userId: user._id,
        virtualBalance: 100000,
        holdings: [],
      });
    }

    generateToken(res, user._id);

    res.status(200).json({
      status: 'success',
      message: 'Logged in successfully.',
      user,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Clear Authentication Cookie
 * POST /api/auth/logout
 */
const logout = (req, res) => {
  clearToken(res);
  res.status(200).json({
    status: 'success',
    message: 'Logged out successfully.',
  });
};

/**
 * Retrieve Current Authenticated User
 * GET /api/auth/me
 */
const getMe = async (req, res) => {
  res.status(200).json({
    status: 'success',
    user: req.user,
  });
};

module.exports = {
  register,
  login,
  logout,
  getMe,
};

