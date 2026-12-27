const { check } = require('express-validator');

const buyValidator = [
  check('symbol')
    .trim()
    .notEmpty()
    .withMessage('Stock symbol is required')
    .isString(),
  check('quantity')
    .notEmpty()
    .withMessage('Quantity is required')
    .isInt({ min: 1 })
    .withMessage('Quantity must be an integer of at least 1'),
  check('price')
    .notEmpty()
    .withMessage('Execution price is required')
    .isFloat({ min: 0.01 })
    .withMessage('Price must be a positive number'),
];

const sellValidator = [
  check('symbol')
    .trim()
    .notEmpty()
    .withMessage('Stock symbol is required')
    .isString(),
  check('quantity')
    .notEmpty()
    .withMessage('Quantity is required')
    .isInt({ min: 1 })
    .withMessage('Quantity must be an integer of at least 1'),
  check('price')
    .notEmpty()
    .withMessage('Execution price is required')
    .isFloat({ min: 0.01 })
    .withMessage('Price must be a positive number'),
];

module.exports = {
  buyValidator,
  sellValidator,
};

