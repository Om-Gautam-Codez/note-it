const express = require('express');
const router = express.Router();
const { db } = require('../config/database');

// Get all reminders (triggered or not)
router.get('/', (req, res) => {
  db.all('SELECT * FROM reminders ORDER BY reminder_time ASC', (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// Set reminder for a note
router.post('/', (req, res) => {
  const { note_id, reminder_time } = req.body;
  if (!note_id || !reminder_time) return res.status(400).json({ error: 'Missing fields' });
  db.run('INSERT INTO reminders (note_id, reminder_time) VALUES (?, ?)', [note_id, reminder_time], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    // Also update note's reminder_time
    db.run('UPDATE notes SET reminder_time = ? WHERE id = ?', [reminder_time, note_id], (err) => {
      if (err) return res.status(500).json({ error: err.message });
      res.status(201).json({ id: this.lastID });
    });
  });
});

// Mark reminder as triggered
router.put('/:id/trigger', (req, res) => {
  const { id } = req.params;
  db.run('UPDATE reminders SET triggered = 1 WHERE id = ?', [id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});

// Delete reminder
router.delete('/:id', (req, res) => {
  const { id } = req.params;
  db.run('DELETE FROM reminders WHERE id = ?', [id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});

module.exports = router;