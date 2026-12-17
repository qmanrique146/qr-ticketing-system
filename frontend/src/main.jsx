import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import gsap from 'gsap';
import { Howl } from 'howler';
import './styles.css';
import './extra.css';
import './cinematic.css';
import './cinematic-fixes.css';

const configuredApi = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const API = window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1' && configuredApi.includes('localhost')
  ? configuredApi.replace('localhost', window.location.hostname)
  : configuredApi;
const headers = () => ({ 'Content-Type': 'application/json', 'x-staff-key': import.meta.env.VITE_STAFF_API_KEY || '' });
const extractToken = value => { const match = typeof value === 'string' ? value.trim().match(/[a-f0-9]{64}/i) : null; return match ? match[0].toLowerCase() : ''; };

function Registration() {
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', ticketType: 'General' }); const [ticket, setTicket] = useState(null); const [error, setError] = useState(''); const [qrError, setQrError] = useState(''); const [qrSrc, setQrSrc] = useState('');
  useEffect(() => {
    if (!ticket) return undefined;
    let active = true; let objectUrl = '';
    setQrError(''); setQrSrc('');
    fetch(`${API}/api/tickets/${ticket.token}/qr?v=${ticket.token}`).then(async response => {
      if (!response.ok) throw new Error(`QR request failed with HTTP ${response.status}`);
      const blob = await response.blob();
      if (active) { objectUrl = URL.createObjectURL(blob); setQrSrc(objectUrl); }
    }).catch(error => { if (active) setQrError(error.message); });
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [ticket]);
  async function register(e) {
    e.preventDefault(); setError('');
    if (extractToken(form.fullName)) { setError('This looks like a QR ticket value. Open /records to scan tickets.'); return; }
    try {
      const response = await fetch(`${API}/api/tickets/register`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      const data = await response.json(); if (!response.ok) return setError(data.error || 'Registration failed.'); setTicket(data.ticket);
    } catch { setError(`Cannot reach the backend at ${API}. Check that the laptop and phone share Wi-Fi and that Windows Firewall allows port 3000.`); }
  }
  const update = event => setForm({ ...form, [event.target.name]: event.target.value });
  return <main className="card narrow registration-page"><section className="registration-invitation"><div className="invitation-card"><img src="/assets/golden-anniversary-calligraphy.png" alt="50th Wedding Anniversary" /><div className="invitation-details"><span>Yolando<br />&amp;<br />Marilou</span><b>Velasco</b><i>With gratitude and joy, please join us<br />as we celebrate a beautiful life together.</i></div><div className="invitation-rule" /><small>PLEASE COMPLETE YOUR DETAILS<br />TO CONFIRM YOUR ATTENDANCE</small></div></section><section className="registration-panel"><p className="eyebrow">ATTENDEE REGISTRATION</p><h1>Enter your details</h1><p className="muted registration-subtitle">For your attendance.</p>
    <form onSubmit={register}><label>Full name<input name="fullName" value={form.fullName} onChange={update} placeholder="Juan Dela Cruz" required minLength="2" maxLength="200" autoFocus /></label><label>Email address<input name="email" type="email" value={form.email} onChange={update} placeholder="juan@example.com" required /></label><label>Phone number<input name="phone" type="tel" value={form.phone} onChange={update} placeholder="09XX XXX XXXX" required minLength="7" /></label><label>Ticket type<select name="ticketType" value={form.ticketType} onChange={update}><option>General</option><option>VIP</option></select></label><button>Generate QR ticket</button></form>
    {error && <p className="error">{error}</p>}
    {ticket && <section className="ticket"><h2>Your QR ticket</h2>{qrError ? <p className="error">{qrError}</p> : qrSrc ? <img src={qrSrc} alt="Your ticket QR code" /> : <p className="muted">Loading QR code…</p>}<p>{ticket.fullName}</p><p className="muted">Show this QR code at check-in.</p><a className="status-link" href={`/status/${ticket.token}`}>View ticket status</a></section>}
  </section></main>;
}

function StatusPage() {
  const token = location.pathname.split('/').pop(); const [status, setStatus] = useState(null); const [error, setError] = useState('');
  useEffect(() => { fetch(`${API}/api/tickets/${token}/status`).then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.error); setStatus(data); }).catch(error => setError(error.message)); }, [token]);
  return <main className="card narrow"><p className="eyebrow">TICKET STATUS</p><h1>Attendance status</h1>{error ? <p className="error">{error}</p> : !status ? <p className="muted">Loading…</p> : <><h2>{status.fullName}</h2><div className={`status-pill ${status.status === 'CHECKED_IN' ? 'checked' : ''}`}>{status.status === 'CHECKED_IN' ? 'CHECKED IN' : 'REGISTERED'}</div><p className="muted">{status.checkedInAt ? `Checked in ${new Date(status.checkedInAt).toLocaleString()}` : 'Not checked in yet.'}</p></>}</main>;
}

function RecordsPage() {
  const [records, setRecords] = useState([]); const [query, setQuery] = useState(''); const [filter, setFilter] = useState('ALL'); const [page, setPage] = useState(1); const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const pageSize = 10;
  const load = async () => { setLoading(true); setError(''); try { const response = await fetch(`${API}/api/tickets`, { headers: headers() }); const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Could not load records.'); setRecords(data.records); } catch (error) { setError(error.message); } finally { setLoading(false); } };
  const removeOne = async id => { if (!window.confirm('Delete this attendee record and its attendance record? This cannot be undone.')) return; const response = await fetch(`${API}/api/tickets/${id}`, { method: 'DELETE', headers: headers() }); if (!response.ok) { const data = await response.json(); return setError(data.error || 'Delete failed.'); } load(); };
  const resetAll = async () => { if (!window.confirm(`Reset all ${records.length} attendee records?`)) return; if (!window.confirm('This permanently deletes every ticket and attendance record. Continue?')) return; const response = await fetch(`${API}/api/tickets`, { method: 'DELETE', headers: headers() }); if (!response.ok) { const data = await response.json(); return setError(data.error || 'Reset failed.'); } setQuery(''); setFilter('ALL'); setPage(1); load(); };
  useEffect(() => { load(); }, []); useEffect(() => { setPage(1); }, [query, filter]);
  const visible = records.filter(row => { const matchesFilter = filter === 'ALL' || row.status === filter; const needle = query.trim().toLowerCase(); return matchesFilter && (!needle || row.fullName.toLowerCase().includes(needle) || row.token.toLowerCase().includes(needle)); }).sort((a, b) => (b.checkedInAt || '').localeCompare(a.checkedInAt || ''));
  const pageCount = Math.max(1, Math.ceil(visible.length / pageSize)); const pageRows = visible.slice((page - 1) * pageSize, page * pageSize); const checkedIn = records.filter(row => row.status === 'CHECKED_IN').length;
  return <main className="records-page"><div className="records-heading"><div><p className="eyebrow">ATTENDEE RECORDS</p><h1>Attendee Records</h1></div><div className="record-actions"><button className="refresh-button" onClick={load}>Refresh</button><button className="reset-button" onClick={resetAll} disabled={!records.length}>Reset test records</button></div></div><div className="summary-cards"><div><span>Total Registered</span><strong>{records.length}</strong></div><div><span>Checked In</span><strong>{checkedIn}</strong></div><div><span>Pending</span><strong>{records.length - checkedIn}</strong></div></div><input className="record-search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search attendee or ticket ID..." aria-label="Search attendee or ticket ID" /><div className="record-tabs" role="tablist">{[['ALL', 'All'], ['CHECKED_IN', 'Checked in'], ['PENDING', 'Pending']].map(([value, label]) => <button key={value} className={filter === value ? 'active' : ''} onClick={() => setFilter(value)} role="tab" aria-selected={filter === value}>{label}</button>)}</div>{error && <p className="error">{error}</p>}<section className="record-table-wrap">{loading ? <p className="table-message">Loading attendee records…</p> : !pageRows.length ? <p className="table-message">No attendee records found.</p> : <table className="record-table"><thead><tr><th>Attendee</th><th>Type</th><th>Status</th><th>Time in</th><th>Gate</th></tr></thead><tbody>{pageRows.map(row => <tr key={row.id}><td><strong>{row.fullName}</strong><small>Ticket ID: {row.token}</small><button className="record-delete" onClick={() => removeOne(row.id)}>Delete record</button></td><td>{row.type || 'General'}</td><td><span className={`record-badge ${row.status === 'CHECKED_IN' ? 'checked' : 'pending'}`}>{row.status === 'CHECKED_IN' ? 'Checked in' : 'Pending'}</span></td><td>{row.checkedInAt ? new Date(row.checkedInAt).toLocaleString() : '—'}</td><td>{row.gate || '—'}</td></tr>)}</tbody></table>}</section><div className="pagination"><span>{visible.length ? `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, visible.length)} of ${visible.length}` : '0 records'}</span><div><button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><button disabled={page >= pageCount} onClick={() => setPage(page + 1)}>Next</button></div></div></main>;
}

function RecordsPageV2() {
  const input = useRef(); const tableInput = useRef(); const [value, setValue] = useState(''); const [feedback, setFeedback] = useState(null); const [lastScannedToken, setLastScannedToken] = useState(''); const [records, setRecords] = useState([]); const [query, setQuery] = useState(''); const [filter, setFilter] = useState('ALL'); const [page, setPage] = useState(1); const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const lastAutoSubmit = useRef(0); const lastSubmittedToken = useRef(''); const scanBuffer = useRef(''); const lastKeyAt = useRef(0);
  const pageSize = 10;
  const load = async () => { setLoading(true); try { const response = await fetch(`${API}/api/tickets`, { headers: headers() }); const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Could not load records.'); setRecords(data.records); } catch (error) { setError(error.message); } finally { setLoading(false); } };
  useEffect(() => {
    const focusScanner = () => input.current?.focus();
    const captureScanner = event => {
      const now = Date.now();
      if (now - lastKeyAt.current > 500) scanBuffer.current = '';
      lastKeyAt.current = now;
      if (event.key === 'Enter') { const token = extractToken(scanBuffer.current); scanBuffer.current = ''; if (token) { event.preventDefault(); submit(token); } return; }
      if (event.key.length === 1) { scanBuffer.current += event.key; const token = extractToken(scanBuffer.current); if (token) { scanBuffer.current = ''; submit(token); } }
    };
    focusScanner(); window.addEventListener('focus', focusScanner); document.addEventListener('keydown', captureScanner); load();
    return () => { window.removeEventListener('focus', focusScanner); document.removeEventListener('keydown', captureScanner); };
  }, []); useEffect(() => { setPage(1); }, [query, filter]);
  async function submit(rawValue) { const token = extractToken(rawValue); if (!token || (lastSubmittedToken.current === token && Date.now() - lastAutoSubmit.current < 1500)) return; lastSubmittedToken.current = token; lastAutoSubmit.current = Date.now(); setLastScannedToken(token); const response = await fetch(`${API}/api/tickets/scan`, { method: 'POST', headers: headers(), body: JSON.stringify({ token }) }); const data = await response.json(); setFeedback(data); setValue(''); input.current?.focus(); await load(); }
  function onChange(event) { const next = event.target.value; setValue(next); const token = extractToken(next); if (token) submit(token); }
  function onKeyDown(event) { if (event.key === 'Enter' && extractToken(value)) { event.preventDefault(); submit(value); } }
  const visible = records.filter(row => { const matchesFilter = filter === 'ALL' || row.status === filter; const needle = query.trim().toLowerCase(); return matchesFilter && (!needle || row.fullName.toLowerCase().includes(needle) || row.token.toLowerCase().includes(needle)); }).sort((a, b) => (b.checkedInAt || '').localeCompare(a.checkedInAt || ''));
  const pageCount = Math.max(1, Math.ceil(visible.length / pageSize)); const pageRows = visible.slice((page - 1) * pageSize, page * pageSize); const checkedIn = records.filter(row => row.status === 'CHECKED_IN').length; const color = feedback?.status === 'VALID' ? 'valid' : feedback?.status === 'ALREADY_USED' ? 'duplicate' : feedback ? 'invalid' : '';
  const download = () => fetch(`${API}/api/attendance/export`, { headers: headers() }).then(async response => { if (!response.ok) throw new Error('Export failed'); const blob = await response.blob(); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'attendance.xlsx'; link.click(); URL.revokeObjectURL(url); }).catch(error => setError(error.message));
  const resetAll = async () => { if (!window.confirm(`Reset all ${records.length} attendee records?`)) return; if (!window.confirm('This permanently deletes every ticket and attendance record. Continue?')) return; const response = await fetch(`${API}/api/tickets`, { method: 'DELETE', headers: headers() }); if (!response.ok) { const data = await response.json(); return setError(data.error || 'Reset failed.'); } setRecords([]); setFeedback(null); };
  return <main className="records-page"><div className="records-heading"><div><p className="eyebrow">ATTENDEE RECORDS</p><h1>Attendee Records</h1></div><div className="record-actions"><button className="refresh-button" onClick={load}>Refresh</button><button className="export" onClick={download}>Export Excel</button><button className="reset-button" onClick={resetAll} disabled={!records.length}>Reset test records</button></div></div><section className={`scanner records-scanner ${color}`}><label>Scanner input</label><input ref={input} value={value} onChange={onChange} onKeyDown={onKeyDown} placeholder="Scan or paste a QR ticket..." autoComplete="off" />{feedback && <div className={`feedback ${color}`}><strong>{feedback.status === 'VALID' ? 'CHECK-IN SUCCESSFUL' : feedback.status === 'ALREADY_USED' ? 'ALREADY CHECKED IN' : 'INVALID TICKET'}</strong>{feedback.attendee && <span>{feedback.attendee.fullName}</span>}<small>Ticket: {lastScannedToken.slice(0, 16)}…</small></div>}</section><div className="summary-cards"><div><span>Total Registered</span><strong>{records.length}</strong></div><div><span>Checked In</span><strong>{checkedIn}</strong></div><div><span>Pending</span><strong>{records.length - checkedIn}</strong></div></div><input className="record-search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search attendee or ticket ID..." aria-label="Search attendee or ticket ID" /><div className="record-tabs" role="tablist">{[['ALL', 'All'], ['CHECKED_IN', 'Checked in'], ['PENDING', 'Pending']].map(([status, label]) => <button key={status} className={filter === status ? 'active' : ''} onClick={() => setFilter(status)} role="tab" aria-selected={filter === status}>{label}</button>)}</div>{error && <p className="error">{error}</p>}<section className="record-table-wrap">{loading ? <p className="table-message">Loading attendee records…</p> : !pageRows.length ? <p className="table-message">No attendee records found.</p> : <table className="record-table"><thead><tr><th>Attendee<input className="table-scan-input" ref={tableInput} value={value} onChange={onChange} onKeyDown={onKeyDown} placeholder="Scan ticket..." aria-label="Scan ticket" /></th><th>Type</th><th>Status</th><th>Time in</th></tr></thead><tbody>{pageRows.map(row => <tr className={row.token === lastScannedToken ? 'recent-scan' : ''} key={row.id}><td><strong>{row.fullName}</strong><small>Ticket ID: {row.token}</small><button className="record-delete" onClick={async () => { if (!window.confirm('Delete this attendee record and its attendance record?')) return; await fetch(`${API}/api/tickets/${row.id}`, { method: 'DELETE', headers: headers() }); load(); }}>Delete record</button></td><td>{row.type || 'General'}</td><td><span className={`record-badge ${row.status === 'CHECKED_IN' ? 'checked' : 'pending'}`}>{row.status === 'CHECKED_IN' ? 'Checked in' : 'Pending'}</span></td><td>{row.checkedInAt ? new Date(row.checkedInAt).toLocaleString() : '—'}</td></tr>)}</tbody></table>}</section><div className="pagination"><span>{visible.length ? `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, visible.length)} of ${visible.length}` : '0 records'}</span><div><button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><button disabled={page >= pageCount} onClick={() => setPage(page + 1)}>Next</button></div></div></main>;
}

function CheckIn() {
  const input = useRef(); const [value, setValue] = useState(''); const [feedback, setFeedback] = useState(null); const [records, setRecords] = useState([]); const [stats, setStats] = useState({ registered: 0, checkedIn: 0 }); const scanStarted = useRef(0); const lastAutoSubmit = useRef(0);
  const refresh = async () => { const [a, s] = await Promise.all([fetch(`${API}/api/attendance`, { headers: headers() }), fetch(`${API}/api/statistics`, { headers: headers() })]); if (a.ok) setRecords((await a.json()).attendance); if (s.ok) setStats(await s.json()); };
  useEffect(() => { input.current?.focus(); refresh(); }, []);
  async function submit(token) { const response = await fetch(`${API}/api/tickets/scan`, { method: 'POST', headers: headers(), body: JSON.stringify({ token, gate: import.meta.env.VITE_CHECKIN_GATE || '' }) }); const data = await response.json(); setFeedback(data); setValue(''); input.current?.focus(); refresh(); }
  function onChange(e) { const next = e.target.value; setValue(next); const now = Date.now(); if (now - scanStarted.current > 100) scanStarted.current = now; const token = extractToken(next); if (token && now - lastAutoSubmit.current >= 1000) { lastAutoSubmit.current = now; submit(token); } }
  function onKeyDown(e) { const token = extractToken(value); if (e.key === 'Enter' && token && Date.now() - lastAutoSubmit.current >= 1000) { e.preventDefault(); submit(token); } }
  const color = feedback?.status === 'VALID' ? 'valid' : feedback?.status === 'ALREADY_USED' ? 'duplicate' : feedback ? 'invalid' : '';
  const download = () => fetch(`${API}/api/attendance/export`, { headers: headers() }).then(async response => { if (!response.ok) throw new Error('Export failed'); const blob = await response.blob(); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'attendance.xlsx'; a.click(); URL.revokeObjectURL(url); }).catch(() => setFeedback({ status: 'INVALID', attendee: { fullName: 'Could not export attendance.' } }));
  return <main className="staff"><div className="staff-head"><div><p className="eyebrow">STAFF CHECK-IN</p><h1>Scan tickets</h1></div><div className="stats"><span><b>{stats.checkedIn}</b> checked in</span><span><b>{stats.registered}</b> registered</span><button className="export" onClick={download}>Export Excel</button></div></div>
    <section className={`scanner ${color}`}><label>Scanner input</label><input ref={input} value={value} onChange={onChange} onKeyDown={onKeyDown} placeholder="Scan a QR code…" autoComplete="off" /></section>
    {feedback && <div className={`feedback ${color}`}><strong>{feedback.status === 'VALID' ? 'CHECK-IN SUCCESSFUL' : feedback.status === 'ALREADY_USED' ? 'ALREADY CHECKED IN' : 'INVALID TICKET'}</strong>{feedback.attendee && <span>{feedback.attendee.fullName}</span>}</div>}
    <section className="records"><h2>Attendance records</h2><table><thead><tr><th>Attendee</th><th>Checked in</th></tr></thead><tbody>{records.map(row => <tr key={row.id}><td>{row.fullName}</td><td>{new Date(row.checkedInAt).toLocaleString()}</td></tr>)}</tbody></table></section>
  </main>;
}

function DustLayer() {
  return <div className="dust-layer" aria-hidden="true"><i /><i /><i /><i /><i /><i /></div>;
}

const cabinetPhotos = ['/assets/portrait-him.jpg', '/assets/portrait-her.jpg', '/assets/wedding.jpg', '/assets/marriage-gathering.jpg', '/assets/family-journey.jpg'];

function PortraitFrame({ person, src, active, onSelect }) {
  const [missing, setMissing] = useState(false);
  return <button className={`portrait-frame ${person} ${active ? 'is-active' : ''}`} onClick={onSelect} aria-label={`Open ${person === 'him' ? 'his' : 'her'} portrait`}>
    <span className="frame-shadow" />
    <span className="frame-edge"><span className="frame-photo">
      {!missing ? <img src={src} alt={`${person === 'him' ? 'His' : 'Her'} vintage portrait`} onError={() => setMissing(true)} /> : <span className="photo-missing"><span>PLACE PORTRAIT</span><small>{person === 'him' ? 'THE GROOM' : 'THE BRIDE'}</small></span>}
    </span></span>
    <span className="frame-plaque">{person === 'him' ? 'HIS STORY' : 'HER STORY'} <i>✦</i></span>
  </button>;
}

function CinematicOpening() {
  const scene = useRef(null);
  const title = useRef(null);
  const [active, setActive] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedMemory, setSelectedMemory] = useState(null);
  const [memoryIndex, setMemoryIndex] = useState(0);
  const [photoOrientation, setPhotoOrientation] = useState('portrait');
  const [soundOn, setSoundOn] = useState(false);
  const music = useRef(null);
  const cabinet = useRef(null);
  const camera = useRef(null);
  const slide = useRef(null);
  const memoryPhotos = [
    { src: '/assets/portrait-him.jpg', label: 'Yolando / Before the beginning' },
    { src: '/assets/portrait-her.jpg', label: 'Marilou / Before the beginning' },
    { src: '/assets/wedding.jpg', label: 'The wedding day / 1974' },
    { src: '/assets/marriage-gathering.jpg', label: 'The people who gathered' },
    { src: '/assets/family-journey.jpg', label: 'A family in the making' }
  ];
  const memoryQuotes = [
    'Before there was a celebration, there was a beginning.',
    'Two separate lives, quietly moving toward the same story.',
    'A single day became the first page of everything that followed.',
    'The people around them became part of the memory too.',
    'Years passed, but the feeling stayed in the frame.'
  ];

  useEffect(() => {
    gsap.fromTo(scene.current, { opacity: 0 }, { opacity: 1, duration: 1.8, ease: 'power2.out' });
    gsap.fromTo(title.current?.children, { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: 1.1, stagger: 0.12, delay: .5, ease: 'power3.out' });
    music.current = new Howl({ src: ['/audio/anniversary-theme.mp3'], volume: .18, loop: true, html5: true });
    slide.current = new Howl({ src: ['/audio/drawer-slide.mp3'], volume: .28, html5: true });
    return () => { music.current?.unload(); slide.current?.unload(); };
  }, []);

  useEffect(() => {
    if (!drawerOpen) return undefined;
    music.current?.play();
    slide.current?.play();
    const timeline = gsap.timeline({ defaults: { ease: 'power3.inOut' } });
    timeline.to(title.current, { opacity: 0, duration: 1.15, ease: 'power2.out' }, 0)
      .to(camera.current, { scale: 1.08, x: '-2%', y: '-2%', duration: 2.4 }, 0)
      .to(cabinet.current?.querySelector('.documentary-copy'), { opacity: 1, x: 0, duration: 1.1 }, .15)
      .to(cabinet.current?.querySelector('.documentary-focus'), { opacity: 1, x: 0, duration: 1.25, ease: 'power2.out' }, .35)
      .to(cabinet.current?.querySelector('.documentary-progress'), { scaleX: 1, duration: 1.2 }, .65);
    return () => timeline.kill();
  }, [drawerOpen]);

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const focus = cabinet.current?.querySelector('.documentary-focus');
    const copy = cabinet.current?.querySelector('.documentary-copy');
    const timeline = gsap.timeline();
    timeline.to([focus, copy], { opacity: 0, y: 16, duration: .3, ease: 'power2.in' })
      .to([focus, copy], { opacity: 1, y: 0, duration: .8, ease: 'power3.out' });
    return () => timeline.kill();
  }, [memoryIndex]);

  const focusPortrait = person => {
    setActive(person);
    gsap.to(scene.current, { '--focus-x': person === 'him' ? '-3%' : '3%', duration: 1.15, ease: 'power3.out' });
  };
  const toggleSound = () => {
    if (!music.current) return;
    if (soundOn) music.current.pause(); else music.current.play();
    setSoundOn(!soundOn);
  };
  const advanceMemory = () => setMemoryIndex(index => (index + 1) % memoryPhotos.length);
  return <main className={`memory-room ${drawerOpen ? 'documentary-open' : ''}`} ref={scene}>
    <DustLayer />
    <div className="room-glow" />
    <header className="memory-nav"><span className="mark">M<span>+</span>R</span><span className="nav-rule" /><span className="nav-copy">AN OPENING MEMORY&nbsp; / &nbsp;1974—2024</span><a className="register-nav" href="/register">REGISTER NOW</a><button className={`sound-button ${soundOn ? 'on' : ''}`} onClick={toggleSound}><span className="sound-bars"><i /><i /><i /></span>{soundOn ? 'SOUND ON' : 'SOUND OFF'}</button></header>
    <section className="opening-copy velasco-opening" ref={title}><div className="gold-anniversary-mark" aria-label="50th Wedding Anniversary"><img src="/assets/golden-anniversary-calligraphy.png" alt="50th Wedding Anniversary" /></div><p className="memory-intro">Yolando &amp; Marilou</p><button className="begin-button" onClick={() => setDrawerOpen(true)}><span>{drawerOpen ? 'DOCUMENTARY REVEALED' : 'BEGIN THE DOCUMENTARY'}</span><b>↗</b></button><a className="register-button" href="/register">REGISTER FOR THE CELEBRATION</a></section>
    <div className="desk-scene" aria-label="Antique desk with two framed vintage portraits">
      <div className="back-wall" /><div className="wall-moulding" /><div className="desk-back" />
      <div className="portrait-cluster"><PortraitFrame person="him" src="/assets/portrait-him.jpg" active={active === 'him'} onSelect={() => focusPortrait('him')} /><PortraitFrame person="her" src="/assets/portrait-her.jpg" active={active === 'her'} onSelect={() => focusPortrait('her')} /></div>
      <div className="desk-top"><span className="desk-highlight" /><div className="album" onClick={() => setDrawerOpen(!drawerOpen)}><span>THE<br /><b>MEMORY</b><br />ALBUM</span><i>1974—2024</i></div><div className="letter"><span>My dearest,</span><small>wherever life takes us...</small><b>R</b></div><div className={`drawer ${drawerOpen ? 'open' : ''}`} onClick={() => setDrawerOpen(!drawerOpen)} role="button" tabIndex="0" aria-label="Open memories drawer" onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setDrawerOpen(!drawerOpen); } }}><span className="drawer-label">MEMORIES</span><span className="drawer-handle"><i /></span>{drawerOpen && <div className="drawer-memory"><small>THE FIRST CHAPTER</small><strong>1974</strong><em>A story began.</em><div className="drawer-gallery">{memoryPhotos.map(photo => <button key={photo.src} className="drawer-photo" aria-label={`Explore ${photo.label}`} onClick={event => { event.stopPropagation(); setSelectedMemory(photo); }}><img src={photo.src} alt="" /></button>)}</div></div>}</div></div>
      <div className="desk-front" />
    </div>
    <div className="documentary-canvas" ref={camera} aria-label="A photographic documentary of Yolando and Marilou"><div className="documentary-stage" ref={cabinet}><div className="documentary-copy"><small>THE ARCHIVE / 1974—2024</small><strong>{memoryPhotos[memoryIndex].label.split(' / ')[0]}</strong><span>{memoryPhotos[memoryIndex].label.split(' / ')[1]}</span><blockquote>“{memoryQuotes[memoryIndex]}”</blockquote><b className="documentary-count">0{memoryIndex + 1} <i>/ 05</i></b></div><button className={`documentary-focus ${photoOrientation}`} onClick={advanceMemory} aria-label="Show the next memory"><span className="documentary-focus-image"><img src={memoryPhotos[memoryIndex].src} alt={memoryPhotos[memoryIndex].label} onLoad={event => setPhotoOrientation(event.currentTarget.naturalWidth >= event.currentTarget.naturalHeight ? 'landscape' : 'portrait')} /></span><span className="documentary-focus-note">CLICK TO CONTINUE <b>↗</b></span></button><div className="documentary-progress"><span style={{ width: `${((memoryIndex + 1) / memoryPhotos.length) * 100}%` }} /></div></div></div>
    <div className="scene-footer"><span>THE BEGINNING</span><span className="footer-line" /><span>CLICK A PHOTOGRAPH TO EXPLORE</span></div>
    {active && <button className="close-focus" onClick={() => setActive(null)}>× <span>RETURN TO ROOM</span></button>}
    {selectedMemory && <button className="memory-focus" onClick={() => setSelectedMemory(null)} aria-label="Close memory preview"><span className="memory-focus-image"><img src={selectedMemory.src} alt={selectedMemory.label} /></span><span className="memory-focus-copy"><small>FROM THE DRAWER</small><strong>{selectedMemory.label}</strong><em>Tap to return to the collection</em></span></button>}
  </main>;
}

function GlobalScanner() {
  const buffer = useRef(''); const lastKeyAt = useRef(0); const lastToken = useRef(''); const lastScanAt = useRef(0);
  useEffect(() => {
    if (location.pathname.startsWith('/records') || location.pathname.startsWith('/staff') || location.pathname.startsWith('/status/')) return undefined;
    const onKeyDown = async event => {
      const now = Date.now();
      if (now - lastKeyAt.current > 500) buffer.current = '';
      lastKeyAt.current = now;
      if (event.key === 'Enter') {
        const token = extractToken(buffer.current); buffer.current = '';
        if (token) { event.preventDefault(); event.stopPropagation(); await scan(token); }
        return;
      }
      if (event.key.length === 1) {
        buffer.current += event.key;
        const token = extractToken(buffer.current);
        if (token && (lastToken.current !== token || now - lastScanAt.current > 1500)) { lastToken.current = token; lastScanAt.current = now; await scan(token); }
      }
    };
    async function scan(token) {
      const response = await fetch(`${API}/api/tickets/scan`, { method: 'POST', headers: headers(), body: JSON.stringify({ token }) });
      if (response.ok) { const data = await response.json(); if (data.status === 'VALID' || data.status === 'ALREADY_USED') window.location.assign('/records'); }
    }
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, []);
  return null;
}

function App() { return <><GlobalScanner />{location.pathname.startsWith('/staff') || location.pathname.startsWith('/records') ? <RecordsPageV2 /> : location.pathname.startsWith('/status/') ? <StatusPage /> : location.pathname.startsWith('/register') ? <Registration /> : <CinematicOpening />}</>; }
createRoot(document.getElementById('root')).render(<App />);
