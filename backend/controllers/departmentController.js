const jwt = require('jsonwebtoken');
const Department = require('../models/Department');
const User = require('../models/User');
const Ticket = require('../models/Ticket');

// @desc   Create department
// @route  POST /api/departments
// @access Private/Admin
const createDepartment = async (req, res) => {
  try {
    const { name, description } = req.body;
    if (!name) return res.status(400).json({ message: 'Department name is required' });

    const exists = await Department.findOne({ name });
    if (exists) return res.status(400).json({ message: 'Department already exists' });

    const department = await Department.create({ name, description });
    res.status(201).json(department);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc   Get all departments (public gets names only; authenticated gets employee rosters)
// @route  GET /api/departments
// @access Public / Private
const getDepartments = async (req, res) => {
  try {
    const departments = await Department.find().sort({ name: 1 }).lean();

    // Check if request is authenticated
    let isAuthenticated = Boolean(req.user);
    if (!isAuthenticated && req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
      try {
        const token = req.headers.authorization.split(' ')[1];
        if (token && process.env.JWT_SECRET) {
          const decoded = jwt.verify(token, process.env.JWT_SECRET);
          if (decoded?.id) isAuthenticated = true;
        }
      } catch {
        // Token invalid, keep isAuthenticated as false
      }
    }

    // Unauthenticated callers (e.g. registration dropdowns) only receive basic department metadata
    if (!isAuthenticated) {
      const sanitized = departments.map(({ _id, name, description }) => ({ _id, name, description }));
      return res.json(sanitized);
    }

    // Authenticated users get full department roster
    const withEmployees = await Promise.all(
      departments.map(async (dept) => {
        const employees = await User.find({ department: dept._id, role: 'employee', isActive: true }).select(
          'name email performanceScore currentOpen avatar'
        );
        return { ...dept, employees };
      })
    );

    res.json(withEmployees);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc   Update department
// @route  PUT /api/departments/:id
// @access Private/Admin
const updateDepartment = async (req, res) => {
  try {
    const department = await Department.findById(req.params.id);
    if (!department) return res.status(404).json({ message: 'Department not found' });

    department.name = req.body.name || department.name;
    department.description = req.body.description ?? department.description;
    await department.save();
    res.json(department);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc   Delete department
// @route  DELETE /api/departments/:id
// @access Private/Admin
const deleteDepartment = async (req, res) => {
  try {
    const department = await Department.findById(req.params.id);
    if (!department) return res.status(404).json({ message: 'Department not found' });
    await User.updateMany({ department: department._id }, { $set: { department: null } });
    await Ticket.updateMany({ department: department._id }, { $set: { department: null } });
    await department.deleteOne();
    res.json({ message: 'Department deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

module.exports = { createDepartment, getDepartments, updateDepartment, deleteDepartment };
