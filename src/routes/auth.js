const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Workspace = require('../models/Workspace');
const { isEmail } = require('../utils/validation');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.post('/signup', async (req, res) => {
  
  const { name, email, password, confirmPassword } = req.body;
  if (!name || !email || !password || !confirmPassword) {
    return res.status(400).json({ message: 'Missing fields' });
  }
  if (!isEmail(email)) {
    return res.status(400).json({ message: 'Invalid email' });
  }
  if (password !== confirmPassword) {
    return res.status(400).json({ message: 'Passwords do not match' });
  }

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    return res.status(409).json({
      message: 'An account with this email already exists. Please log in instead. If you want to create your own workspace as a team lead, log in and use "Create your workspace" from your dashboard.'
    });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({
    name,
    email: email.toLowerCase(),
    passwordHash,
    role: 'team_lead',
    onboardCompleted: false
  });

  req.session.userId = user._id;
  req.session.role = user.role;

  //Meaning: of line req.session.userId = user._id;
// Session stored in MongoDB
// Cookie sent to browser
// User is logged in immediately after signup

  return res.json({ id: user._id, name: user.name, email: user.email, role: user.role });
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: 'Missing fields' });
  }

  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) {
    return res.status(401).json({ message: 'Invalid credentials' });
  }

  const match = await bcrypt.compare(password, user.passwordHash);
  if (!match) {
    return res.status(401).json({ message: 'Invalid credentials' });
  }

  req.session.userId = user._id;
  req.session.role = user.role;

  return res.json({ id: user._id, name: user.name, email: user.email, role: user.role });
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('connect.sid');
    return res.json({ message: 'Logged out' });
  });
});

router.get('/me', async (req, res) => {
  if (!req.session?.userId) {
    return res.status(200).json({ user: null });
  }
  const user = await User.findById(req.session.userId).select('name email role workspaceId onboardCompleted');
  return res.json({ user });
});

router.post('/onboard/complete', async (req, res) => {
  if (!req.session?.userId) {
    return res.status(401).json({ message: 'Not authenticated' });
  }
  try {
    await User.findByIdAndUpdate(req.session.userId, { onboardCompleted: true });
    return res.json({ ok: true });
  } catch (e) {
    return res.status(500).json({ message: 'Unable to update' });
  }
});

/**
 * Allow developers to create their own workspace and become team leads.
 * Creates a workspace, updates user role to team_lead, and clears workspaceId.
 */
router.post('/become-team-lead', requireAuth, async (req, res) => {
  const { name } = req.body;
  if (!name || typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ message: 'Workspace name required' });
  }

  const user = await User.findById(req.session.userId);
  if (!user) {
    return res.status(401).json({ message: 'Not authenticated' });
  }

  if (user.role === 'team_lead') {
    const workspace = await Workspace.create({
      name: name.trim(),
      teamLead: user._id,
      developers: []
    });
    return res.json({ workspace, user: { id: user._id, name: user.name, email: user.email, role: user.role } });
  }

  const workspace = await Workspace.create({
    name: name.trim(),
    teamLead: user._id,
    developers: []
  });

  user.role = 'team_lead';
  user.workspaceId = null;
  user.onboardCompleted = false;
  await user.save();

  req.session.role = 'team_lead';

  return res.json({
    workspace,
    user: { id: user._id, name: user.name, email: user.email, role: user.role }
  });
});

module.exports = router;
