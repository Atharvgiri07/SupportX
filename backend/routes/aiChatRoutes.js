const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { aiChat } = require('../controllers/aiChatController');

router.post('/chat', protect, aiChat);

module.exports = router;
