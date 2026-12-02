const express = require('express');
const router = express.Router();
const { db } = require('../config/database');
const bcrypt = require('bcrypt');

function requireAuth(req, res, next) {
  if (!req.session.userId) return res.status(401).json({ error: 'Please login' });
  next();
}
router.use(requireAuth);

// Get all settings for user
router.get('/', (req, res) => {
  const userId = req.session.userId;
  db.all('SELECT key, value FROM settings WHERE user_id = ?', [userId], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    const settings = {};
    rows.forEach(row => { settings[row.key] = row.value; });
    res.json(settings);
  });
});

// Update font settings
router.post('/font', (req, res) => {
  const userId = req.session.userId;
  const { font_family, font_color, font_size } = req.body;
  
  const updates = [
    { key: 'font_family', value: font_family || 'Arial' },
    { key: 'font_color', value: font_color || '#000000' },
    { key: 'font_size', value: font_size || 'Medium' }
  ];
  
  db.serialize(() => {
    updates.forEach(({ key, value }) => {
      db.run(
        'INSERT OR REPLACE INTO settings (user_id, key, value) VALUES (?, ?, ?)',
        [userId, key, value]
      );
    });
    res.json({ success: true });
  });
});

// Set password
router.post('/password', async (req, res) => {
  const userId = req.session.userId;
  const { password } = req.body;
  
  if (!password || password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters' });
  }
  
  try {
    const hash = await bcrypt.hash(password, 10);
    db.run(
      'INSERT OR REPLACE INTO settings (user_id, key, value) VALUES (?, ?, ?)',
      [userId, 'password_hash', hash],
      (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
      }
    );
  } catch (err) {
    res.status(500).json({ error: 'Hashing error' });
  }
});

// Verify password
router.post('/verify', (req, res) => {
  const userId = req.session.userId;
  const { password } = req.body;
  
  db.get(
    'SELECT value FROM settings WHERE user_id = ? AND key = ?',
    [userId, 'password_hash'],
    async (err, row) => {
      if (err) return res.status(500).json({ error: err.message });
      if (!row) return res.status(404).json({ error: 'No password set' });
      
      try {
        const match = await bcrypt.compare(password, row.value);
        res.json({ valid: match });
      } catch (err) {
        res.status(500).json({ error: 'Verification error' });
      }
    }
  );
});

module.exports = router;