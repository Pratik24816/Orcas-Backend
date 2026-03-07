const express = require('express');
const Comment = require('../models/Comment');
const Task = require('../models/Task');
const Workspace = require('../models/Workspace');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/tasks/:taskId/comments', requireAuth, async (req, res) => {
  const task = await Task.findById(req.params.taskId);
  if (!task) {
    return res.status(404).json({ message: 'Task not found' });
  }

  if (req.user.role === 'developer' && task.assignee.toString() !== req.user._id.toString()) {
    return res.status(403).json({ message: 'Forbidden' });
  }

  if (req.user.role === 'team_lead') {
    const workspace = await Workspace.findOne({ _id: task.workspaceId, teamLead: req.user._id });
    if (!workspace) {
      return res.status(403).json({ message: 'Forbidden' });
    }
  }

  const comments = await Comment.find({ taskId: task._id })
    .populate('author', 'name email role')
    .sort({ createdAt: 1 });
  return res.json(comments);
});

router.post('/tasks/:taskId/comments', requireAuth, async (req, res) => {
  const { body, parentId } = req.body;
  if (!body) {
    return res.status(400).json({ message: 'Body required' });
  }

  const task = await Task.findById(req.params.taskId);
  if (!task) {
    return res.status(404).json({ message: 'Task not found' });
  }

  if (req.user.role === 'developer' && task.assignee.toString() !== req.user._id.toString()) {
    return res.status(403).json({ message: 'Forbidden' });
  }

  if (req.user.role === 'team_lead') {
    const workspace = await Workspace.findOne({ _id: task.workspaceId, teamLead: req.user._id });
    if (!workspace) {
      return res.status(403).json({ message: 'Forbidden' });
    }
  }

  if (parentId) {
    const parent = await Comment.findById(parentId);
    if (!parent || parent.taskId.toString() !== task._id.toString()) {
      return res.status(400).json({ message: 'Invalid parent comment' });
    }
  }

  const comment = await Comment.create({
    taskId: task._id,
    author: req.user._id,
    body,
    parentComment: parentId || null
  });

  const populated = await Comment.findById(comment._id).populate('author', 'name email');
  const io = req.app.get('io');
  if (io) io.to(task.workspaceId.toString()).emit('comment:created', { taskId: task._id });
  return res.json(populated);
});

module.exports = router;
