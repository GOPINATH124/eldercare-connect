const cron = require('node-cron');
const ApprovalRequest = require('../models/ApprovalRequest');

// Mark expired pending approvals as expired
async function expireOldApprovals() {
  try {
    await ApprovalRequest.updateMany(
      { status: 'pending', expiresAt: { $lt: new Date() } },
      { $set: { status: 'expired' } }
    );
  } catch (error) {
    console.error('Approval expiry job error:', error.message);
  }
}

// Run once every hour
function startApprovalExpiryJob() {
  cron.schedule('0 * * * *', expireOldApprovals, {
    timezone: 'Asia/Kolkata',
  });
  console.log('Approval expiry job started (hourly, Asia/Kolkata)');
}

module.exports = { startApprovalExpiryJob, expireOldApprovals };
