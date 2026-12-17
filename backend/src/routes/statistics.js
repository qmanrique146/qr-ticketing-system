const express = require('express');
const supabase = require('../db/supabase');
const staffAuth = require('../middleware/staffAuth');
const router = express.Router();

router.get('/', staffAuth, async (req, res, next) => {
  try {
    const [registered, checkedIn] = await Promise.all([
      supabase.from('tickets').select('id', { count: 'exact', head: true }),
      supabase.from('attendance').select('id', { count: 'exact', head: true })
    ]);
    if (registered.error) throw registered.error;
    if (checkedIn.error) throw checkedIn.error;
    res.json({ registered: registered.count || 0, checkedIn: checkedIn.count || 0 });
  } catch (error) { next(error); }
});
module.exports = router;
