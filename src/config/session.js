const session = require('express-session');
const MongoStore = require('connect-mongo');

const buildSession = ({ mongoUri, sessionSecret }) =>
  session({
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({ mongoUrl: mongoUri }),
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: false,
      maxAge: 1000 * 60 * 60 * 24 * 7
    }
  });

module.exports = { buildSession };
