const mongoose = require('mongoose');
const Cart = require('../models/Cart');
const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');
const { calculateCartTotals, loadUserCart } = require('./cartController');

const ORDER_STATUSES = ['Pending', 'Shipped', 'Delivered', 'Cancelled'];

const getCheckout = async (req, res) => {
  try {
    const { validItems } = await loadUserCart(req.session.user._id);
    if (validItems.length === 0) {
      req.session.flash = {
        type: 'error',
        message: 'Your cart is empty. Add items before checking out.'
      };
      return res.redirect('/cart');
    }

    const totals = calculateCartTotals(validItems);
    return res.render('checkout', {
      title: 'Checkout',
      cartItems: validItems,
      ...totals,
      formData: {
        fullName: req.session.user.name,
        country: 'India'
      }
    });
  } catch (err) {
    console.error('Checkout page error:', err);
    req.session.flash = { type: 'error', message: 'Unable to load checkout.' };
    return res.redirect('/cart');
  }
};

const postCheckout = async (req, res) => {
  const decremented = [];
  try {
    const { validItems } = await loadUserCart(req.session.user._id);
    if (validItems.length === 0) {
      req.session.flash = { type: 'error', message: 'Your cart is empty.' };
      return res.redirect('/cart');
    }

    const shippingAddress = {
      fullName: (req.body.fullName || '').trim(),
      phone: (req.body.phone || '').trim(),
      street: (req.body.street || '').trim(),
      city: (req.body.city || '').trim(),
      state: (req.body.state || '').trim(),
      postalCode: (req.body.postalCode || '').trim(),
      country: (req.body.country || 'India').trim()
    };

    const paymentMethod = req.body.paymentMethod === 'COD' ? 'COD' : 'COD';

    const missingField = Object.entries(shippingAddress).find(([, val]) => !val);
    if (missingField) {
      const totals = calculateCartTotals(validItems);
      return res.status(400).render('checkout', {
        title: 'Checkout',
        cartItems: validItems,
        ...totals,
        error: 'Please fill in all shipping address fields.',
        formData: shippingAddress
      });
    }

    const orderItems = [];
    for (const item of validItems) {
      const updatedProduct = await Product.findOneAndUpdate(
        { _id: item.product._id, stock: { $gte: item.quantity } },
        { $inc: { stock: -item.quantity } },
        { returnDocument: 'after' }
      );

      if (!updatedProduct) {
        for (const prev of decremented) {
          await Product.findByIdAndUpdate(prev.productId, {
            $inc: { stock: prev.quantity }
          });
        }
        const totals = calculateCartTotals(validItems);
        return res.status(400).render('checkout', {
          title: 'Checkout',
          cartItems: validItems,
          ...totals,
          error: `Insufficient stock for "${item.product.name}". Please update your cart.`,
          formData: shippingAddress
        });
      }

      decremented.push({ productId: item.product._id, quantity: item.quantity });
      orderItems.push({
        product: item.product._id,
        name: item.product.name,
        price: item.product.price,
        quantity: item.quantity
      });
    }

    const totals = calculateCartTotals(validItems);

    await Order.create({
      user: req.session.user._id,
      items: orderItems,
      totalAmount: totals.total,
      shippingAddress,
      paymentMethod,
      status: 'Pending'
    });

    await Cart.findOneAndUpdate(
      { user: req.session.user._id },
      { $set: { items: [] } }
    );

    req.session.flash = {
      type: 'success',
      message: 'Order placed successfully! Thank you for shopping with Selskart.'
    };
    return res.redirect('/orders');
  } catch (err) {
    for (const prev of decremented) {
      await Product.findByIdAndUpdate(prev.productId, {
        $inc: { stock: prev.quantity }
      }).catch(() => {});
    }
    console.error('Place order error:', err);
    req.session.flash = { type: 'error', message: 'Failed to place order. Please try again.' };
    return res.redirect('/checkout');
  }
};

const getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ user: req.session.user._id })
      .sort({ createdAt: -1 })
      .lean();

    res.render('orders', {
      title: 'My Orders',
      orders
    });
  } catch (err) {
    console.error('My orders error:', err);
    req.session.flash = { type: 'error', message: 'Could not load your orders.' };
    res.redirect('/');
  }
};

const getAdminDashboard = async (req, res) => {
  try {
    const [orders, users, totalProducts] = await Promise.all([
      Order.find().populate('user', 'name email').sort({ createdAt: -1 }).lean(),
      User.find().select('name email role createdAt').sort({ createdAt: -1 }).lean(),
      Product.countDocuments()
    ]);

    const totalRevenue = orders
      .filter((o) => o.status !== 'Cancelled')
      .reduce((sum, o) => sum + o.totalAmount, 0);

    res.render('admin-dashboard', {
      title: 'Admin Dashboard',
      stats: {
        totalUsers: users.length,
        totalProducts,
        totalOrders: orders.length,
        totalRevenue: Number(totalRevenue.toFixed(2))
      },
      orders,
      users,
      orderStatuses: ORDER_STATUSES
    });
  } catch (err) {
    console.error('Admin dashboard error:', err);
    req.session.flash = { type: 'error', message: 'Failed to load admin dashboard.' };
    res.redirect('/');
  }
};

const updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id) || !ORDER_STATUSES.includes(status)) {
      req.session.flash = { type: 'error', message: 'Invalid order or status.' };
      return res.redirect('/admin');
    }

    const order = await Order.findById(id);
    if (!order) {
      req.session.flash = { type: 'error', message: 'Order not found.' };
      return res.redirect('/admin');
    }

    const previousStatus = order.status;
    order.status = status;
    await order.save();

    if (previousStatus !== 'Cancelled' && status === 'Cancelled') {
      for (const item of order.items) {
        if (item.product) {
          await Product.findByIdAndUpdate(item.product, {
            $inc: { stock: item.quantity }
          });
        }
      }
    }

    req.session.flash = {
      type: 'success',
      message: `Order #${order._id.toString().slice(-6).toUpperCase()} status updated to ${status}.`
    };
    return res.redirect('/admin');
  } catch (err) {
    console.error('Update order status error:', err);
    req.session.flash = { type: 'error', message: 'Failed to update order status.' };
    return res.redirect('/admin');
  }
};

module.exports = {
  getCheckout,
  postCheckout,
  getMyOrders,
  getAdminDashboard,
  updateOrderStatus
};
