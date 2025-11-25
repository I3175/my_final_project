/**
 * Marks the current request with the source origin (web, app, etc.)
 * so downstream controllers/middlewares can branch if needed.
 */
module.exports = function requestSource(source = 'web') {
  return function attachRequestSource(req, _res, next) {
    req.requestSource = source;
    next();
  };
};

