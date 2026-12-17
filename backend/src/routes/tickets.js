const express = require('express');
const crypto = require('node:crypto');
const QRCode = require('qrcode');
const supabase = require('../db/supabase');
const staffAuth = require('../middleware/staffAuth');

const router = express.Router();
const cleanName = (value) => typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
const cleanText = (value, max = 100) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const extractToken = value => { const match = typeof value === 'string' ? value.trim().match(/[a-f0-9]{64}/i) : null; return match ? match[0].toLowerCase() : ''; };

router.delete('/', staffAuth, async (req, res, next) => {
  try {
    const { data, error } = await supabase.rpc('delete_all_ticket_records');
    if (error) throw error;
    res.json({ deleted: data });
  } catch (error) { next(error); }
});

router.delete('/:id', staffAuth, async (req, res, next) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid ticket ID.' });
  try {
    const { data, error } = await supabase.rpc('delete_ticket_record', { ticket_record_id: id });
    if (error) throw error;
    if (!data) return res.status(404).json({ error: 'Ticket not found.' });
    res.json({ deleted: true });
  } catch (error) { next(error); }
});

router.get('/', staffAuth, async (req, res, next) => {
  try {
    const [{ data, error }, { data: checkIns, error: checkInError }] = await Promise.all([
      supabase.from('tickets').select('id, token, attendee_name, ticket_type, created_at').order('created_at', { ascending: false }),
      supabase.from('attendance').select('ticket_id, checked_in_at, gate')
    ]);
    if (error) throw error;
    if (checkInError) throw checkInError;
    const byTicket = new Map(checkIns.map(checkIn => [checkIn.ticket_id, checkIn]));
    res.json({ records: data.map(ticket => { const checkIn = byTicket.get(ticket.id); return { id: ticket.id, token: ticket.token, fullName: ticket.attendee_name, type: ticket.ticket_type, registeredAt: ticket.created_at, status: checkIn ? 'CHECKED_IN' : 'PENDING', checkedInAt: checkIn?.checked_in_at || null, gate: checkIn?.gate || null }; }) });
  } catch (error) { next(error); }
});

router.post('/register', async (req, res, next) => {
  const attendeeName = cleanName(req.body?.fullName);
  const email = cleanText(req.body?.email, 200).toLowerCase();
  const phone = cleanText(req.body?.phone, 40);
  const ticketType = cleanText(req.body?.ticketType, 50) || 'General';
  if (extractToken(attendeeName)) return res.status(400).json({ error: 'This looks like a QR ticket value. Open the records page to scan tickets.' });
  if (attendeeName.length < 2 || attendeeName.length > 200) {
    return res.status(400).json({ error: 'Full name must be between 2 and 200 characters.' });
  }
  if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'A valid email address is required.' });
  if (phone.length < 7) return res.status(400).json({ error: 'A valid phone number is required.' });
  if (!['General', 'VIP'].includes(ticketType)) return res.status(400).json({ error: 'Invalid ticket type.' });
  try {
    const token = crypto.randomBytes(32).toString('hex');
    const { data: ticket, error } = await supabase.from('tickets').insert({ token, attendee_name: attendeeName, email, phone, ticket_type: ticketType }).select('token, attendee_name, email, phone, ticket_type, created_at').single();
    if (error) throw error;
    res.status(201).json({ ticket: { token: ticket.token, fullName: ticket.attendee_name, email: ticket.email, phone: ticket.phone, type: ticket.ticket_type, createdAt: ticket.created_at }, qrUrl: `/api/tickets/${ticket.token}/qr` });
  } catch (error) { next(error); }
});

router.get('/:token/qr', async (req, res, next) => {
  if (!/^[a-f0-9]{64}$/.test(req.params.token)) return res.status(404).json({ error: 'Ticket not found.' });
  try {
    const { data: ticket, error } = await supabase.from('tickets').select('token').eq('token', req.params.token).maybeSingle();
    if (error) throw error;
    if (!ticket) return res.status(404).json({ error: 'Ticket not found.' });
    const png = await QRCode.toBuffer(req.params.token, { type: 'png', width: 480, margin: 2, errorCorrectionLevel: 'M' });
    res.type('png').send(png);
  } catch (error) { next(error); }
});

router.get('/:token/status', async (req, res, next) => {
  if (!/^[a-f0-9]{64}$/.test(req.params.token)) return res.status(404).json({ error: 'Ticket not found.' });
  try {
    const { data: ticket, error } = await supabase.from('tickets').select('id, token, attendee_name, ticket_type, created_at').eq('token', req.params.token).maybeSingle();
    if (error) throw error;
    if (!ticket) return res.status(404).json({ error: 'Ticket not found.' });
    const { data: checkIn, error: checkInError } = await supabase.from('attendance').select('checked_in_at, gate').eq('ticket_id', ticket.id).maybeSingle();
    if (checkInError) throw checkInError;
    res.json({ token: ticket.token, fullName: ticket.attendee_name, type: ticket.ticket_type, registeredAt: ticket.created_at, status: checkIn ? 'CHECKED_IN' : 'PENDING', checkedInAt: checkIn?.checked_in_at || null, gate: checkIn?.gate || null });
  } catch (error) { next(error); }
});

router.post('/scan', staffAuth, async (req, res, next) => {
  const token = extractToken(req.body?.token);
  if (!/^[a-f0-9]{64}$/.test(token)) return res.json({ status: 'INVALID' });
  try {
    const gate = typeof req.body?.gate === 'string' ? req.body.gate.trim().slice(0, 100) : null;
    const { data, error } = await supabase.rpc('check_in_ticket', { scan_token: token, scan_gate: gate });
    if (error) throw error;
    if (data.status === 'INVALID') return res.json(data);
    return res.json({ status: data.status, attendee: { fullName: data.fullName }, checkedInAt: data.checkedInAt, gate: data.gate || null });
  } catch (error) { next(error); }
});

module.exports = router;
