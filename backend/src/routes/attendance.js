const express = require('express');
const supabase = require('../db/supabase');
const ExcelJS = require('exceljs');
const staffAuth = require('../middleware/staffAuth');
const router = express.Router();

router.get('/export', staffAuth, async (req, res, next) => {
  try {
    const { data, error } = await supabase.from('tickets').select('id, attendee_name, token, created_at, attendance(id, checked_in_at)').order('created_at', { ascending: false });
    if (error) throw error;
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Attendance');
    sheet.columns = [
      { header: 'Ticket ID', key: 'id', width: 14 },
      { header: 'Attendee', key: 'fullName', width: 30 },
      { header: 'Ticket Token', key: 'token', width: 70 },
      { header: 'Status', key: 'status', width: 16 },
      { header: 'Registered At', key: 'registeredAt', width: 28 },
      { header: 'Checked In At', key: 'checkedInAt', width: 28 }
    ];
    data.forEach(row => { const checkIn = row.attendance?.[0]; sheet.addRow({ id: row.id, fullName: row.attendee_name, token: row.token, status: checkIn ? 'CHECKED_IN' : 'REGISTERED', registeredAt: row.created_at, checkedInAt: checkIn?.checked_in_at || '' }); });
    sheet.getRow(1).font = { bold: true };
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
    const buffer = await workbook.xlsx.writeBuffer();
    res.set({ 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': 'attachment; filename="attendance.xlsx"' }).send(buffer);
  } catch (error) { next(error); }
});

router.get('/', staffAuth, async (req, res, next) => {
  try {
    const { data, error } = await supabase.from('attendance').select('id, checked_in_at, tickets!inner(attendee_name)').order('checked_in_at', { ascending: false });
    if (error) throw error;
    res.json({ attendance: data.map(row => ({ id: row.id, fullName: row.tickets.attendee_name, checkedInAt: row.checked_in_at })) });
  } catch (error) { next(error); }
});
module.exports = router;
