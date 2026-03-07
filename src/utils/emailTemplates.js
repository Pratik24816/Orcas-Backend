const inviteEmail = (inviteLink) => ({
  subject: 'You are invited to join a workspace',
  text: `You are invited to join a team workspace. Open this link: ${inviteLink}`,
  html: `
    <div style="font-family: Arial, sans-serif; line-height: 1.5;">
      <h2>Workspace Invitation</h2>
      <p>You have been invited to join a team workspace.</p>
      <p><a href="${inviteLink}">Click here to accept the invite</a></p>
      <p>If the button does not work, copy this link:</p>
      <p>${inviteLink}</p>
    </div>
  `
});

const otpEmail = (code) => ({
  subject: 'Your OTP Code',
  text: `Your OTP code is: ${code}. It expires in 10 minutes.`,
  html: `
    <div style="font-family: Arial, sans-serif; line-height: 1.5;">
      <h2>OTP Verification</h2>
      <p>Your one-time code is:</p>
      <div style="font-size: 24px; font-weight: bold; letter-spacing: 4px;">${code}</div>
      <p>This code expires in 10 minutes.</p>
    </div>
  `
});

module.exports = { inviteEmail, otpEmail };
