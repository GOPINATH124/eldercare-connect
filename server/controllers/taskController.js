const mongoose = require('mongoose');
const { validationResult } = require('express-validator');
const Task = require('../models/Task');
const Elder = require('../models/Elder');
const User = require('../models/User');

// Helper to verify assignedTo is a caregiver linked to the elder
const isLinkedCaregiver = async (caregiverId, elder) => {
  if (!mongoose.Types.ObjectId.isValid(caregiverId)) {
    return false;
  }
  const isInElderList = elder.caregivers.some(
    (id) => id.toString() === caregiverId.toString()
  );
  if (!isInElderList) {
    return false;
  }
  const user = await User.findById(caregiverId).select('role');
  return Boolean(user && user.role === 'caregiver');
};

// Helper to check if user is family member of elder or admin
const canManageElderTasks = (user, elder) => {
  if (user.role === 'admin') return true;
  return elder.familyMembers.some(
    (id) => id.toString() === user._id.toString()
  );
};

// @desc    Create a task for an elder
// @route   POST /api/elders/:elderId/tasks
const createTask = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: errors.array()[0].msg,
        data: errors.array(),
      });
    }

    const { title, description, assignedTo, dueTime } = req.body;

    const validCaregiver = await isLinkedCaregiver(assignedTo, req.elder);
    if (!validCaregiver) {
      return res.status(400).json({
        success: false,
        message: 'assignedTo must be a caregiver linked to this elder',
        data: null,
      });
    }

    const task = await Task.create({
      elder: req.elder._id,
      title: title.trim(),
      description: description ? description.trim() : '',
      assignedTo,
      dueTime,
      createdBy: req.user._id,
    });

    return res.status(201).json({
      success: true,
      message: 'Task created successfully',
      data: { task },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    List tasks for an elder (?status= and ?date=YYYY-MM-DD)
// @route   GET /api/elders/:elderId/tasks
const getElderTasks = async (req, res, next) => {
  try {
    const filter = { elder: req.elder._id };

    if (req.query.status) {
      filter.status = req.query.status;
    }

    if (req.query.date) {
      const start = new Date(`${req.query.date}T00:00:00+05:30`);
      const end = new Date(`${req.query.date}T23:59:59.999+05:30`);
      if (isNaN(start.getTime())) {
        return res.status(400).json({
          success: false,
          message: 'Invalid date format. Use YYYY-MM-DD',
          data: null,
        });
      }
      filter.dueTime = { $gte: start, $lte: end };
    }

    const tasks = await Task.find(filter)
      .populate('assignedTo', 'name email phone')
      .populate('createdBy', 'name role')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      message: 'Tasks fetched successfully',
      data: { tasks },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Edit a task (family or admin)
// @route   PUT /api/tasks/:taskId
const updateTask = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: errors.array()[0].msg,
        data: errors.array(),
      });
    }

    const { taskId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(taskId)) {
      return res.status(404).json({
        success: false,
        message: 'Task not found',
        data: null,
      });
    }

    const task = await Task.findById(taskId);
    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found',
        data: null,
      });
    }

    const elder = await Elder.findById(task.elder);
    if (!elder || !canManageElderTasks(req.user, elder)) {
      return res.status(403).json({
        success: false,
        message: 'You are not allowed to update this task',
        data: null,
      });
    }

    if (req.body.assignedTo !== undefined) {
      const validCaregiver = await isLinkedCaregiver(req.body.assignedTo, elder);
      if (!validCaregiver) {
        return res.status(400).json({
          success: false,
          message: 'assignedTo must be a caregiver linked to this elder',
          data: null,
        });
      }
      task.assignedTo = req.body.assignedTo;
    }

    if (req.body.title !== undefined) task.title = req.body.title.trim();
    if (req.body.description !== undefined)
      task.description = req.body.description.trim();
    if (req.body.dueTime !== undefined) task.dueTime = req.body.dueTime;

    await task.save();

    return res.status(200).json({
      success: true,
      message: 'Task updated successfully',
      data: { task },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Mark task as done (assigned caregiver or admin)
// @route   PUT /api/tasks/:taskId/complete
const completeTask = async (req, res, next) => {
  try {
    const { taskId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(taskId)) {
      return res.status(404).json({
        success: false,
        message: 'Task not found',
        data: null,
      });
    }

    const task = await Task.findById(taskId);
    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found',
        data: null,
      });
    }

    const isAssignedCaregiver =
      task.assignedTo.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isAssignedCaregiver && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Only the assigned caregiver or admin can complete this task',
        data: null,
      });
    }

    if (task.status === 'done') {
      return res.status(400).json({
        success: false,
        message: 'Task is already marked as done',
        data: null,
      });
    }

    task.status = 'done';
    task.completedAt = new Date();
    if (req.body.notes !== undefined) {
      task.notes = String(req.body.notes).trim();
    }

    await task.save();

    return res.status(200).json({
      success: true,
      message: 'Task marked as done',
      data: { task },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a task (family or admin)
// @route   DELETE /api/tasks/:taskId
const deleteTask = async (req, res, next) => {
  try {
    const { taskId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(taskId)) {
      return res.status(404).json({
        success: false,
        message: 'Task not found',
        data: null,
      });
    }

    const task = await Task.findById(taskId);
    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found',
        data: null,
      });
    }

    const elder = await Elder.findById(task.elder);
    if (!elder || !canManageElderTasks(req.user, elder)) {
      return res.status(403).json({
        success: false,
        message: 'You are not allowed to delete this task',
        data: null,
      });
    }

    await task.deleteOne();

    return res.status(200).json({
      success: true,
      message: 'Task deleted successfully',
      data: null,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Caregiver views their own pending tasks across elders
// @route   GET /api/tasks/my
const getMyTasks = async (req, res, next) => {
  try {
    const tasks = await Task.find({
      assignedTo: req.user._id,
      status: 'pending',
    })
      .populate('elder', 'name age address')
      .sort({ dueTime: 1 });

    return res.status(200).json({
      success: true,
      message: 'My pending tasks fetched successfully',
      data: { tasks },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createTask,
  getElderTasks,
  updateTask,
  completeTask,
  deleteTask,
  getMyTasks,
};
