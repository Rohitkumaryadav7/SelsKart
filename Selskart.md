# Selskart - Full Stack E-Commerce Website

Selskart is a full-stack e-commerce website where users can browse products, add them to a cart, place orders, and where an admin can manage products and orders.

## Tech Stack (only these)

| Layer | Technology |
|-------|------------|
| Markup | HTML |
| Styling | CSS |
| Client scripting | JavaScript |
| Runtime | Node.js |
| Server framework | Express.js |
| Template engine | EJS |
| Database | MongoDB (with Mongoose) |

> Only two top-level folders are used: `frontend` and `backend`.

---

## Folder Structure

```
Selskart/
│
├── frontend/
│   ├── views/                 # EJS pages
│   │   ├── partials/
│   │   │   ├── header.ejs
│   │   │   ├── footer.ejs
│   │   │   └── navbar.ejs
│   │   ├── home.ejs
│   │   ├── products.ejs
│   │   ├── product-details.ejs
│   │   ├── cart.ejs
│   │   ├── checkout.ejs
│   │   ├── orders.ejs
│   │   ├── login.ejs
│   │   ├── register.ejs
│   │   ├── admin-dashboard.ejs
│   │   ├── admin-products.ejs
│   │   └── 404.ejs
│   │
│   └── public/
│       ├── css/
│       │   └── style.css
│       ├── js/
│       │   └── main.js
│       └── images/
│
└── backend/
    ├── config/
    │   └── db.js              # MongoDB connection
    ├── models/
    │   ├── User.js
    │   ├── Product.js
    │   ├── Cart.js
    │   └── Order.js
    ├── controllers/
    │   ├── authController.js
    │   ├── productController.js
    │   ├── cartController.js
    │   └── orderController.js
    ├── routes/
    │   ├── authRoutes.js
    │   ├── productRoutes.js
    │   ├── cartRoutes.js
    │   ├── orderRoutes.js
    │   └── adminRoutes.js
    ├── middleware/
    │   ├── authMiddleware.js
    │   └── adminMiddleware.js
    ├── .env
    ├── package.json
    └── server.js
```

---

## Features

### User
- Register, login and logout
- Browse all products
- Search, filter by category and sort by price
- View product details
- Add to cart, update quantity, remove from cart
- Checkout with shipping address
- View order history

### Admin
- Admin-only dashboard
- Add, edit and delete products
- View all orders and update order status (Pending, Shipped, Delivered, Cancelled)
- View all users

---

## Database Design (MongoDB)

### User
| Field | Type |
|-------|------|
| name | String |
| email | String (unique) |
| password | String (hashed) |
| role | String (`user` / `admin`) |
| createdAt | Date |

### Product
| Field | Type |
|-------|------|
| name | String |
| description | String |
| price | Number |
| category | String |
| image | String |
| stock | Number |
| createdAt | Date |

### Cart
| Field | Type |
|-------|------|
| user | ObjectId (ref User) |
| items | [{ product: ObjectId, quantity: Number }] |

### Order
| Field | Type |
|-------|------|
| user | ObjectId (ref User) |
| items | [{ product, name, price, quantity }] |
| totalAmount | Number |
| shippingAddress | Object |
| paymentMethod | String (e.g. COD) |
| status | String |
| createdAt | Date |

---

## Routes

| Method | Route | Description | Access |
|--------|-------|-------------|--------|
| GET | `/` | Home page | Public |
| GET | `/products` | All products | Public |
| GET | `/products/:id` | Product details | Public |
| GET/POST | `/register` | Register | Public |
| GET/POST | `/login` | Login | Public |
| GET | `/logout` | Logout | User |
| GET | `/cart` | View cart | User |
| POST | `/cart/add/:id` | Add to cart | User |
| POST | `/cart/update/:id` | Update quantity | User |
| POST | `/cart/remove/:id` | Remove item | User |
| GET/POST | `/checkout` | Checkout | User |
| GET | `/orders` | My orders | User |
| GET | `/admin` | Dashboard | Admin |
| GET | `/admin/products` | Manage products | Admin |
| POST | `/admin/products` | Add product | Admin |
| POST | `/admin/products/:id/edit` | Edit product | Admin |
| POST | `/admin/products/:id/delete` | Delete product | Admin |
| POST | `/admin/orders/:id/status` | Update order status | Admin |

---

## NPM Packages (backend)

```bash
npm init -y
npm install express ejs mongoose dotenv bcryptjs express-session connect-mongo
npm install --save-dev nodemon
```

| Package | Purpose |
|---------|---------|
| express | Server and routing |
| ejs | Server-side HTML templates |
| mongoose | MongoDB models |
| dotenv | Environment variables |
| bcryptjs | Password hashing |
| express-session + connect-mongo | Login sessions stored in MongoDB |
| nodemon | Auto-restart in development |

---

## Setup Steps

### 1. Create folders
```bash
mkdir Selskart
cd Selskart
mkdir frontend backend
```

### 2. Backend setup
```bash
cd backend
npm init -y
npm install express ejs mongoose dotenv bcryptjs express-session connect-mongo
npm install --save-dev nodemon
```

### 3. `.env` file (inside `backend/`)
```
PORT=3000
MONGO_URI=mongodb://127.0.0.1:27017/selskart
SESSION_SECRET=change_this_secret
```

### 4. `package.json` scripts
```json
"scripts": {
  "start": "node server.js",
  "dev": "nodemon server.js"
}
```

### 5. Basic `server.js`
```javascript
require('dotenv').config();
const express = require('express');
const path = require('path');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const connectDB = require('./config/db');

const app = express();
connectDB();

// EJS + static files come from the frontend folder
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, '../frontend/views'));
app.use(express.static(path.join(__dirname, '../frontend/public')));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({ mongoUrl: process.env.MONGO_URI })
}));

// make logged-in user available in every EJS file
app.use((req, res, next) => {
  res.locals.user = req.session.user || null;
  next();
});

// routes
app.use('/', require('./routes/authRoutes'));
app.use('/products', require('./routes/productRoutes'));
app.use('/cart', require('./routes/cartRoutes'));
app.use('/', require('./routes/orderRoutes'));
app.use('/admin', require('./routes/adminRoutes'));

app.get('/', (req, res) => res.render('home'));
app.use((req, res) => res.status(404).render('404'));

app.listen(process.env.PORT, () =>
  console.log(`Selskart running on http://localhost:${process.env.PORT}`)
);
```

### 6. `config/db.js`
```javascript
const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('MongoDB connected');
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
};

module.exports = connectDB;
```

### 7. Run the project
```bash
cd backend
npm run dev
```
Open `http://localhost:3000`.

---

## Development Roadmap

| Phase | Tasks |
|-------|-------|
| 1. Setup | Create folders, install packages, connect MongoDB, run server |
| 2. Auth | User model, register/login/logout, password hashing, sessions |
| 3. Products | Product model, product listing, details page, search and filter |
| 4. Admin | Admin middleware, add/edit/delete products, admin dashboard |
| 5. Cart | Cart model, add/update/remove items, cart page |
| 6. Orders | Checkout, order model, order history, admin order status |
| 7. UI | Responsive CSS, navbar, footer, product cards, flash messages |
| 8. Testing | Test all flows, validate inputs, handle errors |
| 9. Deploy | Host backend (Render/Railway), database on MongoDB Atlas |

---

## Frontend Notes

- All pages are `.ejs` files in `frontend/views/`; shared parts (navbar, header, footer) go in `partials/` and are included with `<%- include('partials/navbar') %>`.
- `style.css` should be responsive (use Flexbox/Grid and media queries).
- `main.js` handles small client-side actions: quantity buttons, mobile menu, form validation, and cart count updates.
- Show the cart count and Login/Logout links in the navbar using the `user` variable from `res.locals`.

## Security Checklist

- Hash passwords with bcrypt, never store plain text
- Validate and sanitize all form inputs
- Protect user and admin routes with middleware
- Keep secrets in `.env` and add `.env` and `node_modules` to `.gitignore`
- Use `httpOnly` cookies for sessions

## Future Improvements (optional)

- Online payment gateway (Razorpay / Stripe)
- Product reviews and ratings
- Wishlist
- Image upload for products
- Email order confirmation

---

**Project name:** Selskart
**Structure:** `frontend` + `backend` only
**Stack:** HTML, CSS, JavaScript, Node.js, Express.js, EJS, MongoDB
