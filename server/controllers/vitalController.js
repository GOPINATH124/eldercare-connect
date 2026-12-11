const mongoose = require('mongoose');
const { validationResult } = require('express-validator');
const Vital = require('../models/Vital');
const Elder = require('../models/Elder');

const VITAL_TYPES = ['bp', 'sugar', 'pulse', 'weight', 'temperature'];

const DEFAULT_UNITS = {
  bp: 'mmHg',
  sugar: 'mg/dL',
  pulse: 'bpm',
  weight: 'kg',
  temperature: 'C',
};

// @desc    Record a new vital reading for an elder
// @route   POST /api/elders/:elderId/vitals
const createVital = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: errors.array()[0].msg,
        data: errors.array(),
      });
    }

    const { type, value, value2, unit, recordedAt, notes } = req.body;

    const vital = await Vital.create({
      elder: req.elder._id,
      type,
      value: Number(value),
      value2: type === 'bp' ? Number(value2) : null,
      unit: unit ? unit.trim() : DEFAULT_UNITS[type],
      recordedBy: req.user._id,
      recordedAt: recordedAt || new Date(),
      notes: notes ? notes.trim() : '',
    });

    return res.status(201).json({
      success: true,
      message: 'Vital recorded successfully',
      data: { vital },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get vitals history for an elder (sorted by recordedAt ascending for charts)
// @route   GET /api/elders/:elderId/vitals
const getElderVitals = async (req, res, next) => {
  try {
    const filter = { elder: req.elder._id };

    if (req.query.type) {
      filter.type = req.query.type;
    }

    if (req.query.from || req.query.to) {
      filter.recordedAt = {};
      if (req.query.from) {
        const fromDate = new Date(`${req.query.from}T00:00:00+05:30`);
        if (isNaN(fromDate.getTime())) {
          return res.status(400).json({
            success: false,
            message: 'Invalid from date. Use YYYY-MM-DD',
            data: null,
          });
        }
        filter.recordedAt.$gte = fromDate;
      }
      if (req.query.to) {
        const toDate = new Date(`${req.query.to}T23:59:59.999+05:30`);
        if (isNaN(toDate.getTime())) {
          return res.status(400).json({
            success: false,
            message: 'Invalid to date. Use YYYY-MM-DD',
            data: null,
          });
        }
        filter.recordedAt.$lte = toDate;
      }
    }

    const vitals = await Vital.find(filter)
      .populate('recordedBy', 'name role')
      .sort({ recordedAt: 1 });

    return res.status(200).json({
      success: true,
      message: 'Vitals fetched successfully',
      data: { vitals },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get latest reading for each vital type
// @route   GET /api/elders/:elderId/vitals/latest
const getLatestVitals = async (req, res, next) => {
  try {
    const latest = {};

    for (const type of VITAL_TYPES) {
      const reading = await Vital.findOne({ elder: req.elder._id, type })
        .populate('recordedBy', 'name role')
        .sort({ recordedAt: -1 });
      latest[type] = reading || null;
    }

    return res.status(200).json({
      success: true,
      message: 'Latest vitals fetched successfully',
      data: { latest },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a vital reading (family or admin only)
// @route   DELETE /api/vitals/:vitalId
const deleteVital = async (req, res, next) => {
  try {
    const { vitalId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(vitalId)) {
      return res.status(404).json({
        success: false,
        message: 'Vital record not found',
        data: null,
      });
    }

    const vital = await Vital.findById(vitalId);
    if (!vital) {
      return res.status(404).json({
        success: false,
        message: 'Vital record not found',
        data: null,
      });
    }

    if (req.user.role !== 'admin') {
      const elder = await Elder.findById(vital.elder);
      const isFamily =
        elder &&
        elder.familyMembers.some(
          (id) => id.toString() === req.user._id.toString()
        );
      if (!isFamily) {
        return res.status(403).json({
          success: false,
          message: 'You are not allowed to delete this vital record',
          data: null,
        });
      }
    }

    await vital.deleteOne();

    return res.status(200).json({
      success: true,
      message: 'Vital record deleted successfully',
      data: null,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createVital,
  getElderVitals,
  getLatestVitals,
  deleteVital,
};
