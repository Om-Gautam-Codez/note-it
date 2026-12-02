const express = require('express');
const router = express.Router();
const { db } = require('../config/database');

// Middleware to check authentication
function requireAuth(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Please login first' });
  }
  next();
}

// Apply auth middleware to all routes
router.use(requireAuth);

// Get all notes for current user (not trashed, not archived)
router.get('/', (req, res) => {
  const { sort, folder_id, view } = req.query;
  const userId = req.session.userId;
  
  let orderBy = 'created_at DESC';
  switch (sort) {
    case 'created': orderBy = 'created_at DESC'; break;
    case 'modified': orderBy = 'updated_at DESC'; break;
    case 'color': orderBy = 'color ASC'; break;
    case 'alphabetical': orderBy = 'title COLLATE NOCASE ASC'; break;
    case 'reminder':
      orderBy = `CASE WHEN reminder_time IS NOT NULL THEN 0 ELSE 1 END, reminder_time ASC`; break;
    default: orderBy = 'created_at DESC';
  }
  
  let query = `
    SELECT *, 
      (SELECT COUNT(*) FROM checklist_items WHERE note_id = notes.id) as item_count,
      (SELECT COUNT(*) FROM checklist_items WHERE note_id = notes.id AND is_completed = 1) as completed_count
    FROM notes 
    WHERE user_id = ? AND is_trashed = 0 AND is_archived = 0
  `;
  const params = [userId];
  
  if (folder_id) {
    query += ' AND folder_id = ?';
    params.push(folder_id);
  } else {
    query += ' AND folder_id IS NULL';
  }
  
  query += ` ORDER BY ${orderBy}`;
  
  db.all(query, params, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// Get archived notes
router.get('/archived', (req, res) => {
  const userId = req.session.userId;
  db.all('SELECT * FROM notes WHERE user_id = ? AND is_trashed = 0 AND is_archived = 1 ORDER BY updated_at DESC', [userId], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// Get locked notes
router.get('/locked', (req, res) => {
  const userId = req.session.userId;
  db.all('SELECT * FROM notes WHERE user_id = ? AND is_trashed = 0 AND is_locked = 1 ORDER BY updated_at DESC', [userId], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// Get a single note
router.get('/:id', (req, res) => {
  const { id } = req.params;
  const userId = req.session.userId;
  
  db.get('SELECT * FROM notes WHERE id = ? AND user_id = ?', [id, userId], (err, note) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!note) return res.status(404).json({ error: 'Note not found' });
    
    if (note.type === 'checklist') {
      db.all('SELECT * FROM checklist_items WHERE note_id = ? ORDER BY "order" ASC', [id], (err, items) => {
        if (err) return res.status(500).json({ error: err.message });
        note.items = items;
        res.json(note);
      });
    } else {
      res.json(note);
    }
  });
});

// Create a new note/checklist
router.post('/', (req, res) => {
  const userId = req.session.userId;
  const { title, content, color, font_family, font_size, font_color, type, folder_id } = req.body;
  
  const defaultTitle = title || new Date().toLocaleDateString();
  const query = `
    INSERT INTO notes (user_id, title, content, color, font_family, font_size, font_color, type, folder_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;
  db.run(query, [userId, defaultTitle, content || '', color || 'White', font_family || 'Arial', font_size || 'Medium', font_color || '#000000', type || 'note', folder_id || null], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.status(201).json({ id: this.lastID });
  });
});

// Update a note
router.put('/:id', (req, res) => {
  const { id } = req.params;
  const userId = req.session.userId;
  const { title, content, color, font_family, font_size, font_color, reminder_time, is_locked, is_archived, folder_id } = req.body;
  
  const query = `
    UPDATE notes SET 
      title = COALESCE(?, title),
      content = COALESCE(?, content),
      color = COALESCE(?, color),
      font_family = COALESCE(?, font_family),
      font_size = COALESCE(?, font_size),
      font_color = COALESCE(?, font_color),
      reminder_time = COALESCE(?, reminder_time),
      is_locked = COALESCE(?, is_locked),
      is_archived = COALESCE(?, is_archived),
      folder_id = COALESCE(?, folder_id),
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ? AND user_id = ?
  `;
  db.run(query, [title, content, color, font_family, font_size, font_color, reminder_time, is_locked, is_archived, folder_id, id, userId], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) return res.status(404).json({ error: 'Note not found' });
    res.json({ success: true });
  });
});

// Move to trash (soft delete)
router.delete('/:id', (req, res) => {
  const { id } = req.params;
  const userId = req.session.userId;
  
  db.get('SELECT * FROM notes WHERE id = ? AND user_id = ?', [id, userId], (err, note) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!note) return res.status(404).json({ error: 'Note not found' });
    
    const data = JSON.stringify(note);
    db.run('INSERT INTO trash (user_id, original_id, type, data) VALUES (?, ?, ?, ?)', [userId, id, 'note', data], (err) => {
      if (err) return res.status(500).json({ error: err.message });
      db.run('UPDATE notes SET is_trashed = 1 WHERE id = ? AND user_id = ?', [id, userId], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
      });
    });
  });
});

// Search notes
router.get('/search/:term', (req, res) => {
  const userId = req.session.userId;
  const { term } = req.params;
  const searchTerm = `%${term}%`;
  
  db.all(
    `SELECT * FROM notes WHERE user_id = ? AND is_trashed = 0 AND (title LIKE ? OR content LIKE ?)`,
    [userId, searchTerm, searchTerm],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows);
    }
  );
});

module.exports = router;