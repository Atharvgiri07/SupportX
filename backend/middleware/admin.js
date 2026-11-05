const { requireAdmin } = require('./rbac');

// Re-export requireAdmin for consistent RBAC enforcement across all routes
module.exports = requireAdmin;
