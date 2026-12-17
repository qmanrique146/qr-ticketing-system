const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { frontendOrigin } = require('./config');
const tickets = require('./routes/tickets');
const attendance = require('./routes/attendance');
const statistics = require('./routes/statistics');

const app = express();
app.use(helmet());
app.use(cors({ origin: frontendOrigin === '*' ? true : frontendOrigin }));
app.use(express.json({ limit: '10kb' }));
app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api/tickets', tickets);
app.use('/api/attendance', attendance);
app.use('/api/statistics', statistics);
app.use((error, req, res, next) => { console.error(error); res.status(500).json({ error: 'Internal server error.' }); });
module.exports = app;
