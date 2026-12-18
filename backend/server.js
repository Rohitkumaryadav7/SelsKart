require('dotenv').config();
const express = require('express');
const path = require('path');
const session = require('express-session');
const MongoStoreModule = require('connect-mongo');
const bcrypt = require('bcryptjs');
const connectDB = require('./config/db');
const Cart = require('./models/Cart');
const Product = require('./models/Product');
const User = require('./models/User');
const productController = require('./controllers/productController');

const MongoStore = MongoStoreModule.MongoStore || MongoStoreModule.default || MongoStoreModule;

const app = express();

const seedInitialData = async () => {
  try {
    const adminExists = await User.exists({ role: 'admin' });
    if (!adminExists) {
      const hashedPassword = await bcrypt.hash('Admin@123', 10);
      await User.create({
        name: 'Selskart Admin',
        email: 'admin@selskart.com',
        password: hashedPassword,
        role: 'admin'
      });
      console.log('Seeded default admin account: admin@selskart.com');
    }

    const productCount = await Product.countDocuments();
    if (productCount === 0) {
      await Product.insertMany([
        {
          name: 'Wireless ANC Headphones',
          description: 'Over-ear Bluetooth 5.3 headphones with hybrid active noise cancellation, 40-hour battery life, and plush memory foam ear cushions.',
          price: 129.99,
          category: 'Electronics',
          image: '/images/headphones.svg',
          stock: 25
        },
        {
          name: 'Smart Fitness Watch',
          description: 'AMOLED fitness tracker with continuous heart rate monitoring, sleep insights, GPS workout modes, and 7-day battery.',
          price: 89.50,
          category: 'Electronics',
          image: '/images/smartwatch.svg',
          stock: 18
        },
        {
          name: 'Mechanical Wireless Keyboard',
          description: 'Compact 75% mechanical keyboard with tactile hot-swappable switches, multi-device wireless pairing, and PBT keycaps.',
          price: 109.00,
          category: 'Electronics',
          image: '/images/keyboard.svg',
          stock: 14
        },
        {
          name: 'Organic Cotton Crew Tee',
          description: 'Breathable 220gsm combed organic cotton t-shirt with a relaxed everyday fit and pre-shrunk finish.',
          price: 24.99,
          category: 'Fashion',
          image: '/images/tshirt.svg',
          stock: 60
        },
        {
          name: 'Everyday Running Sneakers',
          description: 'Lightweight knit upper sneakers with dual-density EVA cushioning built for daily miles and city walks.',
          price: 74.99,
          category: 'Fashion',
          image: '/images/sneakers.svg',
          stock: 32
        },
        {
          name: 'Commuter Laptop Backpack',
          description: 'Water-resistant 22L urban backpack featuring a padded 16-inch laptop sleeve, hidden passport pocket, and luggage pass-through.',
          price: 64.00,
          category: 'Accessories',
          image: '/images/backpack.svg',
          stock: 20
        },
        {
          name: 'Minimalist LED Desk Lamp',
          description: 'Stepless dimming task lamp with warm-to-cool color temperature presets, aluminum arm, and zero-flicker diffuser.',
          price: 49.50,
          category: 'Home & Living',
          image: '/images/lamp.svg',
          stock: 22
        },
        {
          name: 'Ceramic Pour-Over Mug',
          description: 'Hand-glazed 350ml stoneware mug designed to retain heat longer with an ergonomic full-finger handle.',
          price: 18.99,
          category: 'Home & Living',
          image: '/images/mug.svg',
          stock: 45
        }
      ]);
      console.log('Seeded initial sample products.');
    }
  } catch (err) {
    console.error('Initial seed warning:', err.message);
  }
};

// EJS + static files come from the frontend folder
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, '../frontend/views'));
app.use(express.static(path.join(__dirname, '../frontend/public')));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.use(session({
  secret: process.env.SESSION_SECRET || 'selskart_fallback_secret',
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({
    mongoUrl: process.env.MONGO_URI
  }),
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 1000 * 60 * 60 * 24 * 7
  }
}));

// Make user, flash messages, and cartCount available in every EJS view
app.use(async (req, res, next) => {
  res.locals.user = req.session.user || null;
  res.locals.flash = req.session.flash || null;
  delete req.session.flash;

  if (req.session.user) {
    try {
      const cart = await Cart.findOne({ user: req.session.user._id })
        .select('items.quantity')
        .lean();
      res.locals.cartCount = cart
        ? cart.items.reduce((sum, item) => sum + item.quantity, 0)
        : 0;
    } catch (err) {
      res.locals.cartCount = 0;
    }
  } else {
    res.locals.cartCount = 0;
  }

  next();
});

// Routes
app.get('/', productController.getHome);
app.use('/', require('./routes/authRoutes'));
app.use('/products', require('./routes/productRoutes'));
app.use('/cart', require('./routes/cartRoutes'));
app.use('/', require('./routes/orderRoutes'));
app.use('/admin', require('./routes/adminRoutes'));

app.use((req, res) => {
  res.status(404).render('404', { title: 'Page Not Found' });
});

app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);
  res.status(500).render('404', { title: 'Something Went Wrong' });
});

const PORT = process.env.PORT || 3000;

const startServer = async () => {
  await connectDB();
  await seedInitialData();
  app.listen(PORT, () => {
    console.log(`Selskart running on http://localhost:${PORT}`);
  });
};

if (require.main === module) {
  startServer();
}

module.exports = app;
