const mongoose = require('mongoose');

const CommentReadSchema = new mongoose.Schema(
  {
    taskId: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    lastReadAt: { type: Date, required: true }
  },
  { timestamps: true }
);

CommentReadSchema.index({ taskId: 1, userId: 1 }, { unique: true });

module.exports = mongoose.model('CommentRead', CommentReadSchema);
