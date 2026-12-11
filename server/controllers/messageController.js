const mongoose = require('mongoose');
const { validationResult } = require('express-validator');
const Message = require('../models/Message');
const { emitToElder } = require('../config/socket');

// @desc    Send a chat message or caregiver/doctor note for an elder
// @route   POST /api/elders/:elderId/messages
const createMessage = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: errors.array()[0].msg,
        data: errors.array(),
      });
    }

    const { text, type } = req.body;
    const msgType = type || 'chat';

    // Only caregiver and doctor can post "note" messages
    if (
      msgType === 'note' &&
      !['caregiver', 'doctor'].includes(req.user.role)
    ) {
      return res.status(403).json({
        success: false,
        message: 'Only caregivers and doctors can post notes',
        data: null,
      });
    }

    const message = await Message.create({
      elder: req.elder._id,
      sender: req.user._id,
      text: text.trim(),
      type: msgType,
    });

    const populatedMessage = await Message.findById(message._id).populate(
      'sender',
      'name role'
    );

    // Broadcast live message to the elder room
    emitToElder(req.elder._id, 'message:new', populatedMessage);

    return res.status(201).json({
      success: true,
      message: 'Message sent successfully',
      data: { message: populatedMessage },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get paginated messages for an elder (?page=&limit=30&type=)
// @route   GET /api/elders/:elderId/messages
const getElderMessages = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 30));
    const skip = (page - 1) * limit;

    const filter = { elder: req.elder._id };
    if (req.query.type) {
      filter.type = req.query.type;
    }

    const [messages, total] = await Promise.all([
      Message.find(filter)
        .populate('sender', 'name role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Message.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      message: 'Messages fetched successfully',
      data: {
        messages,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a message (sender or admin only)
// @route   DELETE /api/messages/:messageId
const deleteMessage = async (req, res, next) => {
  try {
    const { messageId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      return res.status(404).json({
        success: false,
        message: 'Message not found',
        data: null,
      });
    }

    const message = await Message.findById(messageId);
    if (!message) {
      return res.status(404).json({
        success: false,
        message: 'Message not found',
        data: null,
      });
    }

    const isSender = message.sender.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isSender && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Only the sender or admin can delete this message',
        data: null,
      });
    }

    await message.deleteOne();

    return res.status(200).json({
      success: true,
      message: 'Message deleted successfully',
      data: null,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { createMessage, getElderMessages, deleteMessage };
