const express = require('express');
const Task = require('../models/Task');
const Workspace = require('../models/Workspace');
const Comment = require('../models/Comment');
const CommentRead = require('../models/CommentRead');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, async (req, res) => {
  const { workspaceId, search, priority: priorityFilter, status: statusFilter } = req.query;
  if (!workspaceId) {
    return res.status(400).json({ message: 'workspaceId required' });
  }

  const buildFilter = (base) => {
    const f = { ...base };
    if (priorityFilter) f.priority = priorityFilter;
    if (statusFilter) f.status = statusFilter;
    if (search) f.title = { $regex: search, $options: 'i' };
    return f;
  };

  if (req.user.role === 'team_lead') {
    const workspace = await Workspace.findOne({ _id: workspaceId, teamLead: req.user._id });
    if (!workspace) {
      return res.status(404).json({ message: 'Workspace not found' });
    }

    const tasks = await Task.find(buildFilter({ workspaceId }))
      .populate('assignee', 'name email')
      .sort({ order: 1 });
    const taskIds = tasks.map((t) => t._id);
    const reads = await CommentRead.find({ userId: req.user._id, taskId: { $in: taskIds } });
    const readMap = reads.reduce((acc, r) => {
      acc[r.taskId.toString()] = r.lastReadAt;
      return acc;
    }, {});

    const comments = await Comment.find({ taskId: { $in: taskIds } }).populate('author', 'role');
    const unreadMap = comments.reduce((acc, c) => {
      const taskId = c.taskId.toString();
      const lastRead = readMap[taskId];
      const isDeveloper = c.author?.role === 'developer';
      if (isDeveloper && (!lastRead || c.createdAt > lastRead)) {
        acc[taskId] = (acc[taskId] || 0) + 1;
      }
      return acc;
    }, {});

    const withUnread = tasks.map((t) => ({
      ...t.toObject(),
      unreadCount: unreadMap[t._id.toString()] || 0
    }));
    return res.json(withUnread);
  }

  const tasks = await Task.find(buildFilter({ workspaceId, assignee: req.user._id }))
    .populate('assignee', 'name email')
    .sort({ order: 1 });
  const taskIds = tasks.map((t) => t._id);
  const reads = await CommentRead.find({ userId: req.user._id, taskId: { $in: taskIds } });
  const readMap = reads.reduce((acc, r) => {
    acc[r.taskId.toString()] = r.lastReadAt;
    return acc;
  }, {});

  const comments = await Comment.find({ taskId: { $in: taskIds } }).populate('author', 'role');
  const unreadMap = comments.reduce((acc, c) => {
    const taskId = c.taskId.toString();
    const lastRead = readMap[taskId];
    const isTeamLead = c.author?.role === 'team_lead';
    if (isTeamLead && (!lastRead || c.createdAt > lastRead)) {
      acc[taskId] = (acc[taskId] || 0) + 1;
    }
    return acc;
  }, {});

  const withUnread = tasks.map((t) => ({
    ...t.toObject(),
    unreadCount: unreadMap[t._id.toString()] || 0
  }));
  return res.json(withUnread);
});

router.post('/', requireAuth, async (req, res) => {
  const { title, description, workspaceId, assignee, priority } = req.body;
  if (!title || !workspaceId) {
    return res.status(400).json({ message: 'Missing fields' });
  }

  const validPriorities = ['low', 'medium', 'high', 'critical'];
  const taskPriority = validPriorities.includes(priority) ? priority : 'medium';

  if (req.user.role === 'team_lead') {
    const workspace = await Workspace.findOne({ _id: workspaceId, teamLead: req.user._id });
    if (!workspace) {
      return res.status(404).json({ message: 'Workspace not found' });
    }
    const task = await Task.create({
      title,
      description: description || '',
      priority: taskPriority,
      workspaceId,
      assignee,
      createdBy: req.user._id
    });
    const io = req.app.get('io');
    if (io) io.to(workspaceId.toString()).emit('task:created', { workspaceId });
    return res.json(task);
  }

  const task = await Task.create({
    title,
    description: description || '',
    priority: taskPriority,
    workspaceId,
    assignee: req.user._id,
    createdBy: req.user._id
  });
  const io = req.app.get('io');
  if (io) io.to(workspaceId.toString()).emit('task:created', { workspaceId });
  return res.json(task);
});

router.patch('/:id', requireAuth, async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) {
    return res.status(404).json({ message: 'Task not found' });
  }

  if (req.user.role === 'developer' && task.assignee.toString() !== req.user._id.toString()) {
    return res.status(403).json({ message: 'Forbidden' });
  }

  const updates = ['title', 'description', 'status', 'order', 'assignee', 'priority'].reduce((acc, key) => {
    if (req.body[key] !== undefined) acc[key] = req.body[key];
    return acc;
  }, {});

  Object.assign(task, updates);
  await task.save();
  const io = req.app.get('io');
  if (io) io.to(task.workspaceId.toString()).emit('task:updated', { taskId: task._id });
  return res.json(task);
});

router.post('/:id/read', requireAuth, async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) {
    return res.status(404).json({ message: 'Task not found' });
  }

  await CommentRead.findOneAndUpdate(
    { taskId: task._id, userId: req.user._id },
    { lastReadAt: new Date() },
    { upsert: true, new: true }
  );

  return res.json({ message: 'read' });
});

module.exports = router;
