const express = require('express');
const router = express.Router();

const authController = require('../controllers/authController');
const marketController = require('../controllers/marketController');
const aiController = require('../controllers/aiController');
const tradeController = require('../controllers/tradeController');
const newsController = require('../controllers/newsController');

// Auth Routes
router.post('/signup', authController.signup);
router.post('/login', authController.login);

// Market Data Routes
router.get('/predict/:symbol', marketController.predict);
router.get('/market/search', marketController.searchStocks);
router.get('/market/quotes', marketController.getQuotes);

// AI Behavioral Route
router.post('/check-behavior', aiController.checkBehavior);

// Trade & Portfolio Routes
router.post('/trade', tradeController.trade);
router.get('/trades/:userId', tradeController.getTrades);
router.post('/watchlist/toggle', tradeController.toggleWatchlist);

// News & Social Routes
router.get('/news/:symbol', newsController.getStockNews);

module.exports = router;
