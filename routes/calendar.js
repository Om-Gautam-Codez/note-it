const express = require('express');
const router = express.Router();
const { db } = require('../config/database');

function requireAuth(req, res, next) {
  if (!req.session.userId) return res.status(401).json({ error: 'Please login' });
  next();
}
router.use(requireAuth);

// Get entries for a specific month
router.get('/:year/:month', (req, res) => {
  const userId = req.session.userId;
  const { year, month } = req.params;
  const paddedMonth = month.padStart(2, '0');
  const start = `${year}-${paddedMonth}-01`;
  const end = `${year}-${paddedMonth}-31`;
  
  db.all(
    `SELECT * FROM calendar_entries WHERE user_id = ? AND date BETWEEN ? AND ? ORDER BY date ASC`,
    [userId, start, end],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows);
    }
  );
});

// Get entry for a specific date
router.get('/date/:date', (req, res) => {
  const userId = req.session.userId;
  const { date } = req.params;
  
  db.get(
    'SELECT * FROM calendar_entries WHERE user_id = ? AND date = ?',
    [userId, date],
    (err, row) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(row || null);
    }
  );
});

// Create or update entry for a date
router.post('/', (req, res) => {
  const userId = req.session.userId;
  const { date, message, color, font_style, font_family, reminder_time, reminder_note_id } = req.body;
  
  if (!date) return res.status(400).json({ error: 'Date required' });
  
  db.run(
    `INSERT INTO calendar_entries (user_id, date, message, color, font_style, font_family, reminder_time, reminder_note_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, date) DO UPDATE SET
       message = excluded.message,
       color = excluded.color,
       font_style = excluded.font_style,
       font_family = excluded.font_family,
       reminder_time = excluded.reminder_time,
       reminder_note_id = excluded.reminder_note_id`,
    [userId, date, message || '', color || 'White', font_style || 'Arial', font_family || 'Arial', reminder_time || null, reminder_note_id || null],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ success: true });
    }
  );
});

// Delete entry
router.delete('/:date', (req, res) => {
  const userId = req.session.userId;
  const { date } = req.params;
  
  db.run(
    'DELETE FROM calendar_entries WHERE user_id = ? AND date = ?',
    [userId, date],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ success: true });
    }
  );
});

// Get all calendar entries (for notifications)
router.get('/all', (req, res) => {
  const userId = req.session.userId;
  db.all(
    'SELECT * FROM calendar_entries WHERE user_id = ? AND reminder_time IS NOT NULL ORDER BY reminder_time ASC',
    [userId],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows);
    }
  );
});

// Get all calendar entries with reminders (for notification check)
router.get('/all', (req, res) => {
  const userId = req.session.userId;
  db.all(
    `SELECT * FROM calendar_entries WHERE user_id = ? AND reminder_time IS NOT NULL ORDER BY reminder_time ASC`,
    [userId],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows);
    }
  );
});

module.exports = router;