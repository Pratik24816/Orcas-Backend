const express = require("express");
const { v4: uuidv4 } = require("uuid");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const Invitation = require("../models/Invitation");
const Workspace = require("../models/Workspace");
const OTP = require("../models/OTP");
const User = require("../models/User");
const { requireAuth, requireRole } = require("../middleware/auth");
const { sendMail } = require("../utils/mailer");
const { generateOtp, otpExpiry } = require("../utils/otp");
const { inviteEmail, otpEmail } = require("../utils/emailTemplates");

const router = express.Router();

router.post("/", requireAuth, requireRole("team_lead"), async (req, res) => {
  const { workspaceId, name, email } = req.body;
  if (!workspaceId || !name || !email) {
    return res.status(400).json({ message: "Missing fields" });
  }

  const workspace = await Workspace.findOne({
    _id: workspaceId,
    teamLead: req.user._id,
  });
  if (!workspace) {
    return res.status(404).json({ message: "Workspace not found" });
  }

  const token = uuidv4();
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 48);

  const invite = await Invitation.create({
    workspaceId,
    name: name.trim(),
    email: email.toLowerCase(),
    token,
    expiresAt,
  });

  const inviteLink = `${process.env.INVITE_BASE_URL}/${token}`;
  const inviteTpl = inviteEmail(inviteLink);
  await sendMail({
    to: invite.email,
    subject: inviteTpl.subject,
    html: inviteTpl.html,
    text: inviteTpl.text,
  });

  return res.json({
    inviteId: invite._id,
    token,
    inviteLink,
    expiresAt,
    name: invite.name,
    email: invite.email,
  });
});

router.post("/:token/request-otp", async (req, res) => {
  const { token } = req.params;
  const invite = await Invitation.findOne({ token });
  if (!invite) {
    return res.status(404).json({ message: "Invite not found" });
  }

  if (invite.status === "pending" && invite.expiresAt < new Date()) {
    invite.status = "expired";
    await invite.save();
    return res.status(410).json({ message: "Invite expired" });
  }

  const code = generateOtp();
  const expiresAt = otpExpiry(10);
  await OTP.create({
    email: invite.email,
    code,
    inviteId: invite._id,
    expiresAt,
  });

  const otpTpl = otpEmail(code);
  await sendMail({
    to: invite.email,
    subject: otpTpl.subject,
    html: otpTpl.html,
    text: otpTpl.text,
  });

  const mode = invite.status === "accepted" ? "login" : "signup";
  return res.json({ message: "OTP sent", mode });
});

router.post("/:token/verify-otp", async (req, res) => {
  const { token } = req.params;
  const { code } = req.body;
  if (!code) {
    return res.status(400).json({ message: "OTP required" });
  }

  const invite = await Invitation.findOne({ token });
  if (!invite) {
    return res.status(404).json({ message: "Invite not found" });
  }

  const otp = await OTP.findOne({ inviteId: invite._id, code });
  if (!otp) {
    return res.status(401).json({ message: "Invalid OTP" });
  }
  if (otp.expiresAt < new Date()) {
    return res.status(410).json({ message: "OTP expired" });
  }

  const workspace = await Workspace.findById(invite.workspaceId);
  if (!workspace) {
    return res.status(404).json({ message: "Workspace not found" });
  }

  let user = await User.findOne({ email: invite.email });
  if (invite.status === "accepted" && user) {
    await OTP.deleteMany({ inviteId: invite._id });
    req.session.userId = user._id;
    req.session.role = user.role;
    return res.json({
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      workspaceId: user.workspaceId,
    });
  }

  if (user) {
    const sameWorkspace =
      user.workspaceId?.toString() === workspace._id.toString();
    const alreadyInWorkspace = workspace.developers.some(
      (devId) => devId.toString() === user._id.toString()
    );

    if (sameWorkspace || alreadyInWorkspace) {
      invite.status = "accepted";
      await invite.save();
      try {
        const io = req.app.get('io');
        if (io) {
          io.to(workspace._id.toString()).emit('invite:accepted', {
            inviteId: invite._id,
            email: invite.email,
            userId: user._id,
            name: user.name,
            workspaceId: workspace._id
          });
        }
      } catch (e) { /* non-fatal */ }
      await OTP.deleteMany({ inviteId: invite._id });
      req.session.userId = user._id;
      req.session.role = user.role;
      return res.json({
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        workspaceId: user.workspaceId,
      });
    }

    // Existing user joining a different workspace: add them to this workspace
    if (!alreadyInWorkspace) {
      workspace.developers.push(user._id);
      await workspace.save();
    }
    user.workspaceId = workspace._id;
    await user.save();

    invite.status = "accepted";
    await invite.save();
    try {
      const io = req.app.get('io');
      if (io) {
        io.to(workspace._id.toString()).emit('invite:accepted', {
          inviteId: invite._id,
          email: invite.email,
          userId: user._id,
          name: user.name,
          workspaceId: workspace._id
        });
      }
    } catch (e) { /* non-fatal */ }
    await OTP.deleteMany({ inviteId: invite._id });
    req.session.userId = user._id;
    req.session.role = user.role;
    return res.json({
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      workspaceId: user.workspaceId,
    });
  }

  const tempPassword = crypto.randomBytes(16).toString("hex");
  const passwordHash = await bcrypt.hash(tempPassword, 10);
  user = await User.create({
    name: invite.name,
    email: invite.email,
    passwordHash,
    role: "developer",
    workspaceId: workspace._id,
  });

  const alreadyAdded = workspace.developers.some(
    (devId) => devId.toString() === user._id.toString(),
  );
  if (!alreadyAdded) {
    workspace.developers.push(user._id);
  }
  await workspace.save();

  invite.status = "accepted";
  await invite.save();
  // notify workspace listeners in real-time
  try {
    const io = req.app.get('io');
    if (io) {
      io.to(workspace._id.toString()).emit('invite:accepted', {
        inviteId: invite._id,
        email: invite.email,
        userId: user._id,
        name: user.name,
        workspaceId: workspace._id
      });
    }
  } catch (e) {
    // ignore
  }

  await OTP.deleteMany({ inviteId: invite._id });

  req.session.userId = user._id;
  req.session.role = user.role;

  return res.json({
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    workspaceId: user.workspaceId,
  });
});

module.exports = router;
