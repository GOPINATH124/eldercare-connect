const cron = require('node-cron');
const Elder = require('../models/Elder');
const MedicineLog = require('../models/MedicineLog');
const Task = require('../models/Task');
const Alert = require('../models/Alert');
const { emitToElder } = require('../config/socket');
const { runCareAgent } = require('../services/agentService');

// Rule-based inactivity check (no AI)
const runInactivityCheck = async () => {
  try {
    const inactivityDays = Number(process.env.INACTIVITY_DAYS) || 3;
    const cutoffDate = new Date(
      Date.now() - inactivityDays * 24 * 60 * 60 * 1000
    );

    const elders = await Elder.find().select('_id name');

    for (const elder of elders) {
      // Check for any taken medicine log within the inactivity window
      const takenLogsCount = await MedicineLog.countDocuments({
        elder: elder._id,
        status: 'taken',
        takenAt: { $gte: cutoffDate },
      });

      // Check for any completed task within the inactivity window
      const completedTasksCount = await Task.countDocuments({
        elder: elder._id,
        status: 'done',
        completedAt: { $gte: cutoffDate },
      });

      if (takenLogsCount === 0 && completedTasksCount === 0) {
        // Avoid duplicate open inactivity alerts for the same elder
        const existingOpenAlert = await Alert.findOne({
          elder: elder._id,
          type: 'inactivity',
          status: 'open',
        });

        if (!existingOpenAlert) {
          const alert = await Alert.create({
            elder: elder._id,
            type: 'inactivity',
            severity: 'high',
            status: 'open',
            message: `No medicine logs taken or tasks completed for ${elder.name} in the last ${inactivityDays} days`,
          });

          emitToElder(elder._id, 'alert:new', alert);
          runCareAgent(elder._id, {
            triggerType: 'alert',
            triggerAlertId: alert._id,
          }).catch(() => {});
        }
      }
    }
  } catch (error) {
    console.error('Inactivity job error:', error.message);
  }
};

// Schedule once a day at 21:00 Asia/Kolkata
const startInactivityJob = () => {
  cron.schedule('0 21 * * *', runInactivityCheck, {
    timezone: 'Asia/Kolkata',
  });
  console.log('Inactivity check job started (daily at 21:00, Asia/Kolkata)');
};

module.exports = { startInactivityJob, runInactivityCheck };
