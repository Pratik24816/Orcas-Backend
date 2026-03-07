const express = require('express');
const Workspace = require('../models/Workspace');
const User = require('../models/User');
const Task = require('../models/Task');
const Invitation = require('../models/Invitation');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.post('/', requireAuth, requireRole('team_lead'), async (req, res) => {
  const { name } = req.body;
  if (!name) {
    return res.status(400).json({ message: 'Name required' });
  }

  const workspace = await Workspace.create({
    name,
    teamLead: req.user._id,
    developers: []
  });

  return res.json(workspace);
});

router.get('/', requireAuth, requireRole('team_lead'), async (req, res) => {
  const workspaces = await Workspace.find({ teamLead: req.user._id }).sort({ createdAt: -1 });
  return res.json(workspaces);
});

router.get('/:id', requireAuth, requireRole('team_lead'), async (req, res) => {
  const workspace = await Workspace.findOne({ _id: req.params.id, teamLead: req.user._id })
    .populate('developers', 'name email')
    .lean();

  if (!workspace) {
    return res.status(404).json({ message: 'Workspace not found' });
  }

  const developerIds = workspace.developers.map((d) => d._id);
  const tasks = await Task.find({ workspaceId: workspace._id, assignee: { $in: developerIds } });

  const taskCounts = tasks.reduce((acc, t) => {
    const key = `${t.assignee.toString()}_${t.status}`;
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  const developers = workspace.developers.map((dev) => ({
    ...dev,
    counts: {
      todo: taskCounts[`${dev._id}_todo`] || 0,
      in_progress: taskCounts[`${dev._id}_in_progress`] || 0,
      completed: taskCounts[`${dev._id}_completed`] || 0
    }
  }));

  const pendingInvites = await Invitation.find({
    workspaceId: workspace._id,
    status: 'pending',
    expiresAt: { $gte: new Date() }
  })
    .select('name email token status createdAt expiresAt')
    .lean();

  const inviteBaseUrl = process.env.INVITE_BASE_URL || '';
  const pendingWithLinks = pendingInvites.map((invite) => ({
    ...invite,
    inviteLink: inviteBaseUrl ? `${inviteBaseUrl}/${invite.token}` : null
  }));

  return res.json({ ...workspace, developers, pendingInvites: pendingWithLinks });
});

router.get('/:id/developers', requireAuth, requireRole('team_lead'), async (req, res) => {
  const workspace = await Workspace.findOne({ _id: req.params.id, teamLead: req.user._id });
  if (!workspace) {
    return res.status(404).json({ message: 'Workspace not found' });
  }

  const developers = await User.find({ _id: { $in: workspace.developers } }).select('name email');
  return res.json(developers);
});

module.exports = router;
