const express = require('express');
const {
  triggerAgentRun,
  getElderAgentRuns,
  getAgentRunById,
  getElderApprovals,
  approveRequest,
  rejectRequest,
} = require('../controllers/agentController');
const { protect } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');
const { checkElderAccess } = require('../middleware/elderAccess');

const router = express.Router();

router.use(protect);

// Agent run routes
router.post(
  '/elders/:id/agent/run',
  checkElderAccess,
  authorizeRoles('family', 'admin'),
  triggerAgentRun
);
router.get('/elders/:id/agent/runs', checkElderAccess, getElderAgentRuns);
router.get('/agent/runs/:id', getAgentRunById);

// Human-in-the-loop approval routes (all linked roles can read; family/admin can decide)
router.get(
  '/elders/:id/approvals',
  checkElderAccess,
  getElderApprovals
);
router.put(
  '/approvals/:id/approve',
  authorizeRoles('family', 'admin'),
  approveRequest
);
router.put(
  '/approvals/:id/reject',
  authorizeRoles('family', 'admin'),
  rejectRequest
);

module.exports = router;
