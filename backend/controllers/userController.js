const User = require('../models/User');

/**
 * Get User Profile
 * GET /api/users/profile
 */
const getProfile = async (req, res) => {
  res.status(200).json({
    status: 'success',
    user: req.user,
  });
};

/**
 * Update Safe User Profile Fields
 * PUT /api/users/profile
 */
const updateProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        status: 'error',
        message: 'User not found.',
      });
    }

    if (req.body.name) {
      user.name = req.body.name.trim();
    }

    // Passwords cannot be modified through this endpoint
    const updatedUser = await user.save();

    res.status(200).json({
      status: 'success',
      message: 'Profile updated successfully.',
      user: updatedUser,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getProfile,
  updateProfile,
};

