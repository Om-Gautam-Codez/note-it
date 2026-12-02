const express = require('express');
const router = express.Router();
const { db } = require('../config/database');

function requireAuth(req, res, next) {
  if (!req.session.userId) return res.status(401).json({ error: 'Please login' });
  next();
}
router.use(requireAuth);

// Get all folders for user
router.get('/', (req, res) => {
  const userId = req.session.userId;
  db.all('SELECT * FROM folders WHERE user_id = ? ORDER BY created_at DESC', [userId], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// Create folder
router.post('/', (req, res) => {
  const userId = req.session.userId;
  const { name, color } = req.body;
  const defaultName = name || new Date().toLocaleDateString();
  
  db.run('INSERT INTO folders (user_id, name, color) VALUES (?, ?, ?)', 
    [userId, defaultName, color || 'White'], 
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.status(201).json({ id: this.lastID });
    }
  );
});

// Rename folder
router.put('/:id', (req, res) => {
  const { id } = req.params;
  const userId = req.session.userId;
  const { name, color } = req.body;
  
  let query = 'UPDATE folders SET ';
  const params = [];
  if (name) { query += 'name = ?,'; params.push(name); }
  if (color) { query += 'color = ?,'; params.push(color); }
  query = query.slice(0, -1);
  query += ' WHERE id = ? AND user_id = ?';
  params.push(id, userId);
  
  db.run(query, params, function(err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) return res.status(404).json({ error: 'Folder not found' });
    res.json({ success: true });
  });
});

// Delete folder (move to trash)
router.delete('/:id', (req, res) => {
  const { id } = req.params;
  const userId = req.session.userId;
  
  db.get('SELECT * FROM folders WHERE id = ? AND user_id = ?', [id, userId], (err, folder) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!folder) return res.status(404).json({ error: 'Folder not found' });
    
    const data = JSON.stringify(folder);
    db.run('INSERT INTO trash (user_id, original_id, type, data) VALUES (?, ?, ?, ?)', 
      [userId, id, 'folder', data], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        db.run('UPDATE notes SET folder_id = NULL WHERE folder_id = ? AND user_id = ?', [id, userId], (err) => {
          if (err) return res.status(500).json({ error: err.message });
          db.run('DELETE FROM folders WHERE id = ? AND user_id = ?', [id, userId], (err) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true });
          });
        });
      });
  });
});

// Get folder contents (notes + checklists inside)
router.get('/:id/contents', (req, res) => {
  const { id } = req.params;
  const userId = req.session.userId;
  
  db.all(
    `SELECT * FROM notes WHERE folder_id = ? AND user_id = ? AND is_trashed = 0 AND is_archived = 0`,
    [id, userId],
    (err, notes) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(notes);
    }
  );
});

module.exports = router;