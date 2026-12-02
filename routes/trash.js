const express = require('express');
const router = express.Router();
const { db } = require('../config/database');

function requireAuth(req, res, next) {
  if (!req.session.userId) return res.status(401).json({ error: 'Please login' });
  next();
}
router.use(requireAuth);

// Get all trash items for user
router.get('/', (req, res) => {
  const userId = req.session.userId;
  
  // Auto-delete items older than 30 days
  db.run(
    'DELETE FROM trash WHERE user_id = ? AND deleted_at < datetime("now", "-30 days")',
    [userId],
    (err) => {
      if (err) console.error('Auto-delete error:', err);
      
      db.all(
        'SELECT * FROM trash WHERE user_id = ? ORDER BY deleted_at DESC',
        [userId],
        (err, rows) => {
          if (err) return res.status(500).json({ error: err.message });
          res.json(rows);
        }
      );
    }
  );
});

// Restore a trash item
router.post('/:id/restore', (req, res) => {
  const { id } = req.params;
  const userId = req.session.userId;
  
  db.get('SELECT * FROM trash WHERE id = ? AND user_id = ?', [id, userId], (err, trashItem) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!trashItem) return res.status(404).json({ error: 'Trash item not found' });
    
    const data = JSON.parse(trashItem.data);
    
    if (trashItem.type === 'note') {
      db.run('UPDATE notes SET is_trashed = 0 WHERE id = ? AND user_id = ?', 
        [trashItem.original_id, userId], (err) => {
          if (err) return res.status(500).json({ error: err.message });
          db.run('DELETE FROM trash WHERE id = ? AND user_id = ?', [id, userId], (err) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true });
          });
        });
    } else if (trashItem.type === 'folder') {
      // Recreate folder
      db.run('INSERT INTO folders (id, user_id, name, color, created_at) VALUES (?, ?, ?, ?, ?)',
        [trashItem.original_id, userId, data.name, data.color || 'White', data.created_at],
        (err) => {
          if (err) return res.status(500).json({ error: err.message });
          db.run('DELETE FROM trash WHERE id = ? AND user_id = ?', [id, userId], (err) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true });
          });
        });
    } else {
      res.status(400).json({ error: 'Unsupported type' });
    }
  });
});

// Permanently delete trash item
router.delete('/:id', (req, res) => {
  const { id } = req.params;
  const userId = req.session.userId;
  
  db.run('DELETE FROM trash WHERE id = ? AND user_id = ?', [id, userId], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) return res.status(404).json({ error: 'Trash item not found' });
    res.json({ success: true });
  });
});

// Permanently delete all trash for user
router.delete('/all', (req, res) => {
  const userId = req.session.userId;
  db.run('DELETE FROM trash WHERE user_id = ?', [userId], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});

module.exports = router;