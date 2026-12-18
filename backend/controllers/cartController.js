const mongoose = require('mongoose');
const Cart = require('../models/Cart');
const Product = require('../models/Product');

const calculateCartTotals = (items) => {
  const subtotal = items.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0
  );
  const shipping = subtotal === 0 || subtotal >= 100 ? 0 : 9.99;
  const total = Number((subtotal + shipping).toFixed(2));
  return {
    subtotal: Number(subtotal.toFixed(2)),
    shipping: Number(shipping.toFixed(2)),
    total
  };
};

const loadUserCart = async (userId) => {
  let cart = await Cart.findOne({ user: userId }).populate('items.product');
  if (!cart) {
    return { cart: null, validItems: [] };
  }

  const validItems = cart.items.filter((item) => item.product !== null);
  if (validItems.length !== cart.items.length) {
    cart.items = validItems.map((item) => ({
      product: item.product._id,
      quantity: item.quantity
    }));
    await cart.save();
    cart = await Cart.findOne({ user: userId }).populate('items.product');
  }

  return { cart, validItems: cart ? cart.items : [] };
};

const getCart = async (req, res) => {
  try {
    const { validItems } = await loadUserCart(req.session.user._id);
    const totals = calculateCartTotals(validItems);

    res.render('cart', {
      title: 'Your Shopping Cart',
      cartItems: validItems,
      ...totals
    });
  } catch (err) {
    console.error('Get cart error:', err);
    req.session.flash = { type: 'error', message: 'Could not load your cart.' };
    res.redirect('/products');
  }
};

const addToCart = async (req, res) => {
  try {
    const { id } = req.params;
    const isJson = req.headers.accept && req.headers.accept.includes('application/json');

    if (!mongoose.Types.ObjectId.isValid(id)) {
      if (isJson) return res.status(400).json({ success: false, message: 'Invalid product.' });
      req.session.flash = { type: 'error', message: 'Invalid product.' };
      return res.redirect('/products');
    }

    const product = await Product.findById(id);
    if (!product) {
      if (isJson) return res.status(404).json({ success: false, message: 'Product not found.' });
      req.session.flash = { type: 'error', message: 'Product not found.' };
      return res.redirect('/products');
    }

    if (product.stock < 1) {
      if (isJson) return res.status(400).json({ success: false, message: 'This item is out of stock.' });
      req.session.flash = { type: 'error', message: `${product.name} is currently out of stock.` };
      return res.redirect(`/products/${id}`);
    }

    const requestedQty = Math.max(1, parseInt(req.body.quantity, 10) || 1);
    let cart = await Cart.findOne({ user: req.session.user._id });
    if (!cart) {
      cart = new Cart({ user: req.session.user._id, items: [] });
    }

    const existingItem = cart.items.find((item) => item.product.toString() === id);
    if (existingItem) {
      existingItem.quantity = Math.min(product.stock, existingItem.quantity + requestedQty);
    } else {
      cart.items.push({
        product: product._id,
        quantity: Math.min(product.stock, requestedQty)
      });
    }

    await cart.save();
    const cartCount = cart.items.reduce((sum, item) => sum + item.quantity, 0);

    if (isJson) {
      return res.json({
        success: true,
        cartCount,
        message: `${product.name} added to cart.`
      });
    }

    req.session.flash = {
      type: 'success',
      message: `${product.name} added to your cart.`
    };
    const redirectBack = req.body.redirectTo === 'cart' ? '/cart' : req.get('Referer') || '/cart';
    return res.redirect(redirectBack);
  } catch (err) {
    console.error('Add to cart error:', err);
    req.session.flash = { type: 'error', message: 'Failed to add item to cart.' };
    return res.redirect('/products');
  }
};

const updateCartItem = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      req.session.flash = { type: 'error', message: 'Invalid product.' };
      return res.redirect('/cart');
    }

    const cart = await Cart.findOne({ user: req.session.user._id });
    if (!cart) {
      return res.redirect('/cart');
    }

    const itemIndex = cart.items.findIndex((item) => item.product.toString() === id);
    if (itemIndex === -1) {
      return res.redirect('/cart');
    }

    const product = await Product.findById(id);
    if (!product || product.stock < 1) {
      cart.items.splice(itemIndex, 1);
      await cart.save();
      req.session.flash = { type: 'error', message: 'Product is no longer available and was removed.' };
      return res.redirect('/cart');
    }

    let newQty = parseInt(req.body.quantity, 10);
    if (req.body.action === 'inc') {
      newQty = cart.items[itemIndex].quantity + 1;
    } else if (req.body.action === 'dec') {
      newQty = cart.items[itemIndex].quantity - 1;
    }

    if (Number.isNaN(newQty) || newQty <= 0) {
      cart.items.splice(itemIndex, 1);
      req.session.flash = { type: 'success', message: `${product.name} removed from cart.` };
    } else {
      const cappedQty = Math.min(product.stock, newQty);
      cart.items[itemIndex].quantity = cappedQty;
      if (newQty > product.stock) {
        req.session.flash = {
          type: 'error',
          message: `Only ${product.stock} unit(s) of ${product.name} available in stock.`
        };
      }
    }

    await cart.save();
    return res.redirect('/cart');
  } catch (err) {
    console.error('Update cart error:', err);
    req.session.flash = { type: 'error', message: 'Failed to update cart.' };
    return res.redirect('/cart');
  }
};

const removeFromCart = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.redirect('/cart');
    }

    await Cart.updateOne(
      { user: req.session.user._id },
      { $pull: { items: { product: id } } }
    );

    req.session.flash = { type: 'success', message: 'Item removed from cart.' };
    return res.redirect('/cart');
  } catch (err) {
    console.error('Remove from cart error:', err);
    req.session.flash = { type: 'error', message: 'Failed to remove item.' };
    return res.redirect('/cart');
  }
};

module.exports = {
  calculateCartTotals,
  loadUserCart,
  getCart,
  addToCart,
  updateCartItem,
  removeFromCart
};
