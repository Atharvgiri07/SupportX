const CannedResponse = require('../models/CannedResponse');

// @desc   Get all canned responses
// @route  GET /api/canned-responses
// @access Private
const getCannedResponses = async (req, res) => {
  try {
    const filter = req.query.category ? { category: req.query.category } : {};
    const responses = await CannedResponse.find(filter)
      .populate('createdBy', 'name')
      .sort({ category: 1, title: 1 });
    res.json(responses);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc   Create a canned response
// @route  POST /api/canned-responses
// @access Private/Admin
const createCannedResponse = async (req, res) => {
  try {
    const { title, content, category, shortcut, isGlobal } = req.body;
    if (!title || !content) {
      return res.status(400).json({ message: 'Title and content are required' });
    }

    const response = await CannedResponse.create({
      title: title.trim(),
      content: content.trim(),
      category: category?.trim() || 'General',
      shortcut: shortcut?.trim() || '',
      isGlobal: isGlobal !== undefined ? isGlobal : true,
      createdBy: req.user._id,
    });

    const populated = await CannedResponse.findById(response._id).populate('createdBy', 'name');
    res.status(201).json(populated);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc   Update a canned response
// @route  PUT /api/canned-responses/:id
// @access Private/Admin
const updateCannedResponse = async (req, res) => {
  try {
    const response = await CannedResponse.findById(req.params.id);
    if (!response) return res.status(404).json({ message: 'Canned response not found' });

    const { title, content, category, shortcut, isGlobal } = req.body;
    if (title) response.title = title.trim();
    if (content) response.content = content.trim();
    if (category) response.category = category.trim();
    if (shortcut !== undefined) response.shortcut = shortcut.trim();
    if (isGlobal !== undefined) response.isGlobal = isGlobal;

    await response.save();
    const populated = await CannedResponse.findById(response._id).populate('createdBy', 'name');
    res.json(populated);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc   Delete a canned response
// @route  DELETE /api/canned-responses/:id
// @access Private/Admin
const deleteCannedResponse = async (req, res) => {
  try {
    const response = await CannedResponse.findById(req.params.id);
    if (!response) return res.status(404).json({ message: 'Canned response not found' });
    await response.deleteOne();
    res.json({ message: 'Canned response deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

module.exports = { getCannedResponses, createCannedResponse, updateCannedResponse, deleteCannedResponse };
