/**
 * Global Error Handling Middleware
 */
const notFoundHandler = (req, res, next) => {
  return res.status(404).json({
    status: 'error',
    message: `Resource not found on TradeX AI API: ${req.originalUrl}`
  });
};

const errorHandler = (err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  console.error('[TradeX Backend Error]', err);

  return res.status(statusCode).json({
    status: 'error',
    message: err.message || 'Internal Server Error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
};

module.exports = {
  notFoundHandler,
  errorHandler
};

