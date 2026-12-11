const mongoose = require('mongoose');
const { validationResult } = require('express-validator');
const Medicine = require('../models/Medicine');

// Find medicine only if it belongs to req.elder
const findElderMedicine = async (medicineId, elderId) => {
  if (!mongoose.Types.ObjectId.isValid(medicineId)) {
    return null;
  }
  return Medicine.findOne({ _id: medicineId, elder: elderId });
};

// @desc    Add a medicine schedule for an elder
// @route   POST /api/elders/:elderId/medicines
const createMedicine = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: errors.array()[0].msg,
        data: errors.array(),
      });
    }

    const { name, dosage, times, startDate, endDate, instructions } = req.body;

    // Ensure endDate is not before startDate
    if (endDate && new Date(endDate) < new Date(startDate)) {
      return res.status(400).json({
        success: false,
        message: 'endDate must not be before startDate',
        data: null,
      });
    }

    const medicine = await Medicine.create({
      elder: req.elder._id,
      name: name.trim(),
      dosage: dosage.trim(),
      times,
      startDate,
      endDate: endDate || null,
      instructions: instructions ? instructions.trim() : '',
      createdBy: req.user._id,
    });

    return res.status(201).json({
      success: true,
      message: 'Medicine added successfully',
      data: { medicine },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    List medicines for an elder (supports ?active=true)
// @route   GET /api/elders/:elderId/medicines
const getMedicines = async (req, res, next) => {
  try {
    const filter = { elder: req.elder._id };

    if (req.query.active === 'true') {
      filter.active = true;
    } else if (req.query.active === 'false') {
      filter.active = false;
    }

    const medicines = await Medicine.find(filter)
      .populate('createdBy', 'name role')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      message: 'Medicines fetched successfully',
      data: { medicines },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get a single medicine belonging to an elder
// @route   GET /api/elders/:elderId/medicines/:medicineId
const getMedicineById = async (req, res, next) => {
  try {
    const medicine = await findElderMedicine(
      req.params.medicineId,
      req.elder._id
    );

    if (!medicine) {
      return res.status(404).json({
        success: false,
        message: 'Medicine not found for this elder',
        data: null,
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Medicine fetched successfully',
      data: { medicine },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update a medicine belonging to an elder
// @route   PUT /api/elders/:elderId/medicines/:medicineId
const updateMedicine = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: errors.array()[0].msg,
        data: errors.array(),
      });
    }

    const medicine = await findElderMedicine(
      req.params.medicineId,
      req.elder._id
    );

    if (!medicine) {
      return res.status(404).json({
        success: false,
        message: 'Medicine not found for this elder',
        data: null,
      });
    }

    const nextStart = req.body.startDate || medicine.startDate;
    const nextEnd =
      req.body.endDate !== undefined ? req.body.endDate : medicine.endDate;

    if (nextEnd && new Date(nextEnd) < new Date(nextStart)) {
      return res.status(400).json({
        success: false,
        message: 'endDate must not be before startDate',
        data: null,
      });
    }

    const allowedFields = [
      'name',
      'dosage',
      'times',
      'startDate',
      'endDate',
      'instructions',
      'active',
    ];

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        medicine[field] = req.body[field];
      }
    });

    await medicine.save();

    return res.status(200).json({
      success: true,
      message: 'Medicine updated successfully',
      data: { medicine },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Soft delete a medicine (set active=false)
// @route   DELETE /api/elders/:elderId/medicines/:medicineId
const deleteMedicine = async (req, res, next) => {
  try {
    const medicine = await findElderMedicine(
      req.params.medicineId,
      req.elder._id
    );

    if (!medicine) {
      return res.status(404).json({
        success: false,
        message: 'Medicine not found for this elder',
        data: null,
      });
    }

    medicine.active = false;
    await medicine.save();

    return res.status(200).json({
      success: true,
      message: 'Medicine deactivated successfully',
      data: { medicine },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createMedicine,
  getMedicines,
  getMedicineById,
  updateMedicine,
  deleteMedicine,
};
