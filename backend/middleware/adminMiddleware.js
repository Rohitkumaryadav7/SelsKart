const isAdmin = (req, res, next) => {
  if (!req.session || !req.session.user) {
    if (req.method === 'GET') {
      req.session.returnTo = req.originalUrl;
    }
    req.session.flash = {
      type: 'error',
      message: 'Please log in as an administrator.'
    };
    return res.redirect('/login');
  }

  if (req.session.user.role !== 'admin') {
    req.session.flash = {
      type: 'error',
      message: 'Access denied. Administrator privileges required.'
    };
    return res.redirect('/');
  }

  return next();
};

module.exports = { isAdmin };
