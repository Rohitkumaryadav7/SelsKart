const mongoose = require('mongoose');
const Product = require('../models/Product');
const Cart = require('../models/Cart');

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const sanitizeImageUrl = (raw) => {
  const value = (raw || '').trim();
  if (!value) return '/images/product-placeholder.svg';
  if (value.startsWith('/images/') || /^https?:\/\//i.test(value)) {
    return value;
  }
  return '/images/product-placeholder.svg';
};

const getHome = async (req, res) => {
  try {
    const featuredProducts = await Product.find({ stock: { $gt: 0 } })
      .sort({ createdAt: -1 })
      .limit(8)
      .lean();
    const categories = await Product.distinct('category');

    res.render('home', {
      title: 'Selskart — Modern Online Store',
      featuredProducts,
      categories: categories.sort()
    });
  } catch (err) {
    console.error('Home page error:', err);
    res.render('home', {
      title: 'Selskart — Modern Online Store',
      featuredProducts: [],
      categories: []
    });
  }
};

const getProducts = async (req, res) => {
  try {
    const search = (req.query.search || '').trim();
    const category = (req.query.category || '').trim();
    const sort = (req.query.sort || 'newest').trim();

    const filter = {};
    if (search) {
      const safeSearch = new RegExp(escapeRegex(search), 'i');
      filter.$or = [
        { name: safeSearch },
        { description: safeSearch },
        { category: safeSearch }
      ];
    }
    if (category && category !== 'all') {
      filter.category = category;
    }

    let sortOption = { createdAt: -1 };
    if (sort === 'price_asc') {
      sortOption = { price: 1 };
    } else if (sort === 'price_desc') {
      sortOption = { price: -1 };
    } else if (sort === 'name_asc') {
      sortOption = { name: 1 };
    }

    const [products, categories] = await Promise.all([
      Product.find(filter).sort(sortOption).lean(),
      Product.distinct('category')
    ]);

    res.render('products', {
      title: 'Shop All Products',
      products,
      categories: categories.sort(),
      filters: { search, category, sort }
    });
  } catch (err) {
    console.error('Products list error:', err);
    req.session.flash = { type: 'error', message: 'Failed to load products.' };
    res.redirect('/');
  }
};

const getProductDetails = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).render('404', { title: 'Product Not Found' });
    }

    const product = await Product.findById(id).lean();
    if (!product) {
      return res.status(404).render('404', { title: 'Product Not Found' });
    }

    const relatedProducts = await Product.find({
      category: product.category,
      _id: { $ne: product._id }
    })
      .limit(4)
      .lean();

    return res.render('product-details', {
      title: product.name,
      product,
      relatedProducts
    });
  } catch (err) {
    console.error('Product details error:', err);
    return res.status(500).render('404', { title: 'Product Not Found' });
  }
};

const getAdminProducts = async (req, res) => {
  try {
    const products = await Product.find().sort({ createdAt: -1 }).lean();
    let editProduct = null;
    if (req.query.edit && mongoose.Types.ObjectId.isValid(req.query.edit)) {
      editProduct = products.find((p) => p._id.toString() === req.query.edit) || null;
    }

    res.render('admin-products', {
      title: 'Manage Products — Admin',
      products,
      editProduct
    });
  } catch (err) {
    console.error('Admin products error:', err);
    req.session.flash = { type: 'error', message: 'Could not load products.' };
    res.redirect('/admin');
  }
};

const createProduct = async (req, res) => {
  try {
    const name = (req.body.name || '').trim();
    const description = (req.body.description || '').trim();
    const category = (req.body.category || '').trim();
    const price = Number(req.body.price);
    const stock = Number(req.body.stock);
    const image = sanitizeImageUrl(req.body.image);

    if (!name || !description || !category || Number.isNaN(price) || price < 0 || Number.isNaN(stock) || stock < 0) {
      req.session.flash = {
        type: 'error',
        message: 'Please provide valid product name, description, category, price, and stock.'
      };
      return res.redirect('/admin/products');
    }

    await Product.create({
      name,
      description,
      category,
      price,
      stock: Math.floor(stock),
      image
    });

    req.session.flash = {
      type: 'success',
      message: `Product "${name}" added successfully.`
    };
    return res.redirect('/admin/products');
  } catch (err) {
    console.error('Create product error:', err);
    req.session.flash = { type: 'error', message: 'Failed to create product.' };
    return res.redirect('/admin/products');
  }
};

const updateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      req.session.flash = { type: 'error', message: 'Invalid product ID.' };
      return res.redirect('/admin/products');
    }

    const name = (req.body.name || '').trim();
    const description = (req.body.description || '').trim();
    const category = (req.body.category || '').trim();
    const price = Number(req.body.price);
    const stock = Number(req.body.stock);
    const image = sanitizeImageUrl(req.body.image);

    if (!name || !description || !category || Number.isNaN(price) || price < 0 || Number.isNaN(stock) || stock < 0) {
      req.session.flash = {
        type: 'error',
        message: 'Invalid product details. Price and stock must be zero or positive.'
      };
      return res.redirect(`/admin/products?edit=${id}`);
    }

    const updated = await Product.findByIdAndUpdate(
      id,
      {
        name,
        description,
        category,
        price,
        stock: Math.floor(stock),
        image
      },
      { returnDocument: 'after', runValidators: true }
    );

    if (!updated) {
      req.session.flash = { type: 'error', message: 'Product not found.' };
      return res.redirect('/admin/products');
    }

    req.session.flash = {
      type: 'success',
      message: `Product "${updated.name}" updated successfully.`
    };
    return res.redirect('/admin/products');
  } catch (err) {
    console.error('Update product error:', err);
    req.session.flash = { type: 'error', message: 'Failed to update product.' };
    return res.redirect('/admin/products');
  }
};

const deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      req.session.flash = { type: 'error', message: 'Invalid product ID.' };
      return res.redirect('/admin/products');
    }

    const deleted = await Product.findByIdAndDelete(id);
    if (!deleted) {
      req.session.flash = { type: 'error', message: 'Product not found.' };
      return res.redirect('/admin/products');
    }

    await Cart.updateMany({}, { $pull: { items: { product: deleted._id } } });

    req.session.flash = {
      type: 'success',
      message: `Product "${deleted.name}" deleted.`
    };
    return res.redirect('/admin/products');
  } catch (err) {
    console.error('Delete product error:', err);
    req.session.flash = { type: 'error', message: 'Failed to delete product.' };
    return res.redirect('/admin/products');
  }
};

module.exports = {
  getHome,
  getProducts,
  getProductDetails,
  getAdminProducts,
  createProduct,
  updateProduct,
  deleteProduct
};
