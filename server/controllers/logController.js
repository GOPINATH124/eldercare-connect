const mongoose = require('mongoose');
const MedicineLog = require('../models/MedicineLog');
const Alert = require('../models/Alert');
const Elder = require('../models/Elder');

// @desc    Get medicine logs for an elder (optional ?date=YYYY-MM-DD and ?status=)
// @route   GET /api/elders/:elderId/logs
const getElderLogs = async (req, res, next) => {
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
      filter.scheduledTime = { $gte: start, $lte: end };
    } else if (req.query.from || req.query.to) {
      filter.scheduledTime = {};
      if (req.query.from) {
        const fromDate = new Date(`${req.query.from}T00:00:00+05:30`);
        if (isNaN(fromDate.getTime())) {
          return res.status(400).json({
            success: false,
            message: 'Invalid from date format. Use YYYY-MM-DD',
            data: null,
          });
        }
        filter.scheduledTime.$gte = fromDate;
      }
      if (req.query.to) {
        const toDate = new Date(`${req.query.to}T23:59:59.999+05:30`);
        if (isNaN(toDate.getTime())) {
          return res.status(400).json({
            success: false,
            message: 'Invalid to date format. Use YYYY-MM-DD',
            data: null,
          });
        }
        filter.scheduledTime.$lte = toDate;
      }
    }

    const logs = await MedicineLog.find(filter)
      .populate('medicine', 'name dosage instructions')
      .populate('markedBy', 'name role')
      .sort({ scheduledTime: -1 });

    return res.status(200).json({
      success: true,
      message: 'Medicine logs fetched successfully',
      data: { logs },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Mark a medicine log as taken
// @route   PUT /api/logs/:logId/taken
const markLogTaken = async (req, res, next) => {
  try {
    const { logId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(logId)) {
      return res.status(404).json({
        success: false,
        message: 'Medicine log not found',
        data: null,
      });
    }

    const log = await MedicineLog.findById(logId);
    if (!log) {
      return res.status(404).json({
        success: false,
        message: 'Medicine log not found',
        data: null,
      });
    }

    // Verify the logged-in user is linked to the elder (or is admin)
    if (req.user.role !== 'admin') {
      const elder = await Elder.findById(log.elder);
      const userId = req.user._id.toString();
      const isFamily =
        elder && elder.familyMembers.some((id) => id.toString() === userId);
      const isCaregiver =
        elder && elder.caregivers.some((id) => id.toString() === userId);

      if (!isFamily && !isCaregiver) {
        return res.status(403).json({
          success: false,
          message: 'You are not allowed to update this medicine log',
          data: null,
        });
      }
    }

    // Reject if already marked as taken
    if (log.status === 'taken') {
      return res.status(400).json({
        success: false,
        message: 'This dose is already marked as taken',
        data: null,
      });
    }

    log.status = 'taken';
    log.takenAt = new Date();
    log.markedBy = req.user._id;
    await log.save();

    return res.status(200).json({
      success: true,
      message: 'Dose marked as taken',
      data: { log },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get alerts for an elder (newest first)
// @route   GET /api/elders/:elderId/alerts
const getElderAlerts = async (req, res, next) => {
  try {
    const alerts = await Alert.find({ elder: req.elder._id })
      .populate('relatedLog', 'scheduledTime status')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      message: 'Alerts fetched successfully',
      data: { alerts },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { getElderLogs, markLogTaken, getElderAlerts };
