const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { aiChatLimiter } = require('../middleware/rateLimiter');
const { aiChat, getCopilotContext } = require('../controllers/aiChatController');

router.get('/copilot-context', protect, getCopilotContext);
router.post('/chat', protect, aiChatLimiter, aiChat);

module.exports = router;
