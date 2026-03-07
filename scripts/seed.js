require('dotenv').config();
const bcrypt = require('bcryptjs');
const { connectDb } = require('../src/config/db');
const User = require('../src/models/User');
const Workspace = require('../src/models/Workspace');
const Task = require('../src/models/Task');
const Comment = require('../src/models/Comment');

const run = async () => {
  await connectDb(process.env.MONGO_URI);

  await Comment.deleteMany({});
  await Task.deleteMany({});
  await Workspace.deleteMany({});
  await User.deleteMany({});

  const passwordHash = await bcrypt.hash('Password123!', 10);

  const teamLead = await User.create({
    name: 'Team Lead',
    email: 'lead@demo.local',
    passwordHash,
    role: 'team_lead'
  });

  const workspace = await Workspace.create({
    name: 'Demo Workspace',
    teamLead: teamLead._id,
    developers: []
  });

  const devA = await User.create({
    name: 'Dev Alpha',
    email: 'alpha@demo.local',
    passwordHash,
    role: 'developer',
    workspaceId: workspace._id
  });

  const devB = await User.create({
    name: 'Dev Beta',
    email: 'beta@demo.local',
    passwordHash,
    role: 'developer',
    workspaceId: workspace._id
  });

  workspace.developers.push(devA._id, devB._id);
  await workspace.save();

  const tasks = await Task.insertMany([
    {
      title: 'Setup onboarding docs',
      description: 'Create a quickstart for new devs',
      status: 'todo',
      order: 0,
      workspaceId: workspace._id,
      assignee: devA._id,
      createdBy: teamLead._id
    },
    {
      title: 'Polish landing page',
      description: 'Align colors and spacing',
      status: 'in_progress',
      order: 0,
      workspaceId: workspace._id,
      assignee: devA._id,
      createdBy: teamLead._id
    },
    {
      title: 'Optimize API queries',
      description: 'Add indexes where needed',
      status: 'completed',
      order: 0,
      workspaceId: workspace._id,
      assignee: devB._id,
      createdBy: teamLead._id
    }
  ]);

  await Comment.create({
    taskId: tasks[0]._id,
    author: teamLead._id,
    body: 'Please prioritize this for onboarding.'
  });

  console.log('Seed complete');
  process.exit(0);
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
