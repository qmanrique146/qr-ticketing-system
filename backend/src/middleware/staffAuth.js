const { staffApiKey } = require('../config');

module.exports = (req, res, next) => {
  if (!staffApiKey || req.get('x-staff-key') !== staffApiKey) {
    return res.status(401).json({ error: 'Staff authentication required.' });
  }
  next();
};
