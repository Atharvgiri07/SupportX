const Article = require('../models/Article');

// @desc   Get all published articles
// @route  GET /api/articles
// @access Private
const getArticles = async (req, res) => {
  try {
    const { category, search, status } = req.query;
    const filter = {};

    if (category) filter.category = category;
    if (status) {
      filter.status = status;
    } else {
      filter.status = 'published';
    }

    if (search) {
      filter.$text = { $search: search };
    }

    const articles = await Article.find(filter)
      .populate('author', 'name avatar')
      .sort(search ? { score: { $meta: 'textScore' } } : { createdAt: -1 });

    res.json(articles);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc   Get article by ID (increment view count)
// @route  GET /api/articles/:id
// @access Private
const getArticleById = async (req, res) => {
  try {
    const article = await Article.findByIdAndUpdate(
      req.params.id,
      { $inc: { viewCount: 1 } },
      { new: true }
    ).populate('author', 'name avatar');

    if (!article) return res.status(404).json({ message: 'Article not found' });
    res.json(article);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc   Create article
// @route  POST /api/articles
// @access Private/Admin
const createArticle = async (req, res) => {
  try {
    const { title, content, category, tags, status } = req.body;
    if (!title || !content || !category) {
      return res.status(400).json({ message: 'Title, content and category are required' });
    }

    const article = await Article.create({
      title: title.trim(),
      content,
      category: category.trim(),
      tags: tags || [],
      status: status || 'published',
      author: req.user._id,
    });

    const populated = await Article.findById(article._id).populate('author', 'name avatar');
    res.status(201).json(populated);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc   Update article
// @route  PUT /api/articles/:id
// @access Private/Admin
const updateArticle = async (req, res) => {
  try {
    const article = await Article.findById(req.params.id);
    if (!article) return res.status(404).json({ message: 'Article not found' });

    const { title, content, category, tags, status } = req.body;
    if (title) article.title = title.trim();
    if (content) article.content = content;
    if (category) article.category = category.trim();
    if (tags) article.tags = tags;
    if (status) article.status = status;

    await article.save();
    const populated = await Article.findById(article._id).populate('author', 'name avatar');
    res.json(populated);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc   Delete article
// @route  DELETE /api/articles/:id
// @access Private/Admin
const deleteArticle = async (req, res) => {
  try {
    const article = await Article.findById(req.params.id);
    if (!article) return res.status(404).json({ message: 'Article not found' });
    await article.deleteOne();
    res.json({ message: 'Article deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc   Vote article helpful/not helpful
// @route  POST /api/articles/:id/vote
// @access Private
const voteArticle = async (req, res) => {
  try {
    const { helpful } = req.body;
    const update = helpful ? { $inc: { helpfulCount: 1 } } : { $inc: { notHelpfulCount: 1 } };
    const article = await Article.findByIdAndUpdate(req.params.id, update, { new: true });
    if (!article) return res.status(404).json({ message: 'Article not found' });
    res.json(article);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc   Get article categories
// @route  GET /api/articles/categories
// @access Private
const getArticleCategories = async (req, res) => {
  try {
    const categories = await Article.distinct('category', { status: 'published' });
    res.json(categories);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

module.exports = { getArticles, getArticleById, createArticle, updateArticle, deleteArticle, voteArticle, getArticleCategories };
