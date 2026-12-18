const express = require('express');
const router = express.Router();
const cartController = require('../controllers/cartController');
const { isAuthenticated } = require('../middleware/authMiddleware');

router.use(isAuthenticated);

router.get('/', cartController.getCart);
router.post('/add/:id', cartController.addToCart);
router.post('/update/:id', cartController.updateCartItem);
router.post('/remove/:id', cartController.removeFromCart);

module.exports = router;
