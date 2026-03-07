const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const { sendMail } = require('../utils/mailer');

const router = express.Router();

router.post('/test-email', requireAuth, requireRole('team_lead'), async (req, res) => {
  const { to } = req.body;
  if (!to) {
    return res.status(400).json({ message: 'Recipient email required' });
  }

  await sendMail({
    to,
    subject: 'TeamCollab Test Email',
    text: 'This is a test email from TeamCollab.',
    html: '<p>This is a test email from <b>TeamCollab</b>.</p>'
  });

  return res.json({ message: 'Test email sent' });
});

module.exports = router;
