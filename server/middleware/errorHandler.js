// Central error handler using standard { success, message, data } format
const errorHandler = (err, req, res, next) => {
  const statusCode = res.statusCode && res.statusCode !== 200 ? res.statusCode : 500;

  res.status(statusCode).json({
    success: false,
    message: err.message || 'Internal Server Error',
    data: process.env.NODE_ENV === 'production' ? null : { stack: err.stack },
  });
};

module.exports = errorHandler;
