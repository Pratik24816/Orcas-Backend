const mongoose = require('mongoose');

const OTPSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, lowercase: true, trim: true },
    code: { type: String, required: true },
    inviteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Invitation', required: true },
    purpose: { type: String, default: 'invite' },
    expiresAt: { type: Date, required: true }
  },
  { timestamps: true }
);

module.exports = mongoose.model('OTP', OTPSchema);
