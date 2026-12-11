// Allow access only if req.user.role is in the allowed roles list
const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'You are not allowed to access this resource',
        data: null,
      });
    }
    next();
  };
};

module.exports = { authorizeRoles };
