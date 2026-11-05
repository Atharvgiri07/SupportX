const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { requireAdmin } = require('../middleware/rbac');
const {
  getArticles,
  getArticleById,
  createArticle,
  updateArticle,
  deleteArticle,
  voteArticle,
  getArticleCategories,
} = require('../controllers/articleController');

router.get('/categories', protect, getArticleCategories);
router.get('/', protect, getArticles);
router.get('/:id', protect, getArticleById);
router.post('/', protect, requireAdmin, createArticle);
router.put('/:id', protect, requireAdmin, updateArticle);
router.delete('/:id', protect, requireAdmin, deleteArticle);
router.post('/:id/vote', protect, voteArticle);

module.exports = router;
