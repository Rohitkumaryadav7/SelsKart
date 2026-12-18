const isAuthenticated = (req, res, next) => {
  if (req.session && req.session.user) {
    return next();
  }
  if (req.method === 'GET') {
    req.session.returnTo = req.originalUrl;
  }
  req.session.flash = {
    type: 'error',
    message: 'Please log in to access this page.'
  };
  return res.redirect('/login');
};

const isGuest = (req, res, next) => {
  if (req.session && req.session.user) {
    return res.redirect('/');
  }
  return next();
};

module.exports = { isAuthenticated, isGuest };
