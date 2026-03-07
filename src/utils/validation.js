const isEmail = (value) => /\S+@\S+\.\S+/.test(value);

module.exports = { isEmail };
