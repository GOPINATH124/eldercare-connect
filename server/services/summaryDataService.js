const MedicineLog = require('../models/MedicineLog');
const Task = require('../models/Task');
const Vital = require('../models/Vital');
const Alert = require('../models/Alert');

// Collect last N days of care data without any personal contact details
const getSummaryData = async (elderId, days = 1) => {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const [logs, tasks, vitals, alerts] = await Promise.all([
    MedicineLog.find({ elder: elderId, scheduledTime: { $gte: since } })
      .populate('medicine', 'name')
      .sort({ scheduledTime: 1 }),
    Task.find({ elder: elderId, dueTime: { $gte: since } }).sort({
      dueTime: 1,
    }),
    Vital.find({ elder: elderId, recordedAt: { $gte: since } }).sort({
      recordedAt: 1,
    }),
    Alert.find({ elder: elderId, createdAt: { $gte: since } }).sort({
      createdAt: -1,
    }),
  ]);

  // Group medicine log counts per day (YYYY-MM-DD in Asia/Kolkata)
  const logsPerDay = {};
  const missedMedicinesSet = new Set();
  let takenCount = 0;
  let missedCount = 0;
  let pendingCount = 0;

  logs.forEach((log) => {
    const dayKey = log.scheduledTime.toLocaleDateString('en-CA', {
      timeZone: 'Asia/Kolkata',
    });
    if (!logsPerDay[dayKey]) {
      logsPerDay[dayKey] = { taken: 0, missed: 0, pending: 0 };
    }

    if (log.status === 'taken') {
      logsPerDay[dayKey].taken += 1;
      takenCount += 1;
    } else if (log.status === 'missed') {
      logsPerDay[dayKey].missed += 1;
      missedCount += 1;
      if (log.medicine && log.medicine.name) {
        missedMedicinesSet.add(log.medicine.name);
      }
    } else {
      logsPerDay[dayKey].pending += 1;
      pendingCount += 1;
    }
  });

  const completedTasks = tasks
    .filter((t) => t.status === 'done')
    .map((t) => ({ title: t.title, completedAt: t.completedAt }));

  const pendingTasks = tasks
    .filter((t) => t.status === 'pending')
    .map((t) => ({ title: t.title, dueTime: t.dueTime }));

  const vitalsList = vitals.map((v) => ({
    type: v.type,
    value: v.value,
    value2: v.value2,
    unit: v.unit,
    date: v.recordedAt,
  }));

  const alertsList = alerts.map((a) => ({
    type: a.type,
    severity: a.severity,
    status: a.status,
    createdAt: a.createdAt,
  }));

  return {
    elderId: String(elderId),
    days,
    medicineLogs: {
      total: logs.length,
      taken: takenCount,
      missed: missedCount,
      pending: pendingCount,
      missedMedicines: Array.from(missedMedicinesSet),
      perDay: logsPerDay,
    },
    tasks: {
      completedCount: completedTasks.length,
      pendingCount: pendingTasks.length,
      completed: completedTasks,
      pending: pendingTasks,
    },
    vitals: vitalsList,
    alerts: alertsList,
  };
};

module.exports = { getSummaryData };
