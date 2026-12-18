const bcrypt = require('bcryptjs');
const User = require('../models/User');

const getRegister = (req, res) => {
  res.render('register', {
    title: 'Create Account',
    formData: {}
  });
};

const postRegister = async (req, res) => {
  try {
    const name = (req.body.name || '').trim();
    const email = (req.body.email || '').trim().toLowerCase();
    const password = req.body.password || '';
    const confirmPassword = req.body.confirmPassword || '';

    const formData = { name, email };

    if (!name || name.length < 2) {
      return res.status(400).render('register', {
        title: 'Create Account',
        error: 'Name must be at least 2 characters long.',
        formData
      });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).render('register', {
        title: 'Create Account',
        error: 'Please enter a valid email address.',
        formData
      });
    }

    if (password.length < 6) {
      return res.status(400).render('register', {
        title: 'Create Account',
        error: 'Password must be at least 6 characters long.',
        formData
      });
    }

    if (confirmPassword && password !== confirmPassword) {
      return res.status(400).render('register', {
        title: 'Create Account',
        error: 'Passwords do not match.',
        formData
      });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).render('register', {
        title: 'Create Account',
        error: 'An account with that email already exists.',
        formData
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      role: 'user'
    });

    req.session.user = {
      _id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role
    };

    req.session.flash = {
      type: 'success',
      message: `Welcome to Selskart, ${user.name}!`
    };

    return req.session.save(() => res.redirect('/'));
  } catch (err) {
    console.error('Register error:', err);
    return res.status(500).render('register', {
      title: 'Create Account',
      error: 'Something went wrong during registration. Please try again.',
      formData: {
        name: (req.body.name || '').trim(),
        email: (req.body.email || '').trim().toLowerCase()
      }
    });
  }
};

const getLogin = (req, res) => {
  res.render('login', {
    title: 'Login',
    formData: {}
  });
};

const postLogin = async (req, res) => {
  try {
    const email = (req.body.email || '').trim().toLowerCase();
    const password = req.body.password || '';
    const formData = { email };

    if (!email || !password) {
      return res.status(400).render('login', {
        title: 'Login',
        error: 'Email and password are required.',
        formData
      });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).render('login', {
        title: 'Login',
        error: 'Invalid email or password.',
        formData
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).render('login', {
        title: 'Login',
        error: 'Invalid email or password.',
        formData
      });
    }

    const returnTo = req.session.returnTo;
    delete req.session.returnTo;

    req.session.user = {
      _id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role
    };

    req.session.flash = {
      type: 'success',
      message: `Welcome back, ${user.name}!`
    };

    const safeRedirect =
      returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//')
        ? returnTo
        : user.role === 'admin'
          ? '/admin'
          : '/';

    return req.session.save(() => res.redirect(safeRedirect));
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).render('login', {
      title: 'Login',
      error: 'Unable to log in right now. Please try again.',
      formData: { email: (req.body.email || '').trim().toLowerCase() }
    });
  }
};

const logout = (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      console.error('Logout error:', err);
      return res.redirect('/');
    }
    res.clearCookie('connect.sid');
    return res.redirect('/login');
  });
};

module.exports = {
  getRegister,
  postRegister,
  getLogin,
  postLogin,
  logout
};
