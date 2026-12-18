const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');
const orderController = require('../controllers/orderController');
const { isAdmin } = require('../middleware/adminMiddleware');

router.use(isAdmin);

router.get('/', orderController.getAdminDashboard);
router.get('/products', productController.getAdminProducts);
router.post('/products', productController.createProduct);
router.post('/products/:id/edit', productController.updateProduct);
router.post('/products/:id/delete', productController.deleteProduct);
router.post('/orders/:id/status', orderController.updateOrderStatus);

module.exports = router;
