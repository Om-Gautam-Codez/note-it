const express = require('express');
const router = express.Router();
const { db } = require('../config/database');

function requireAuth(req, res, next) {
  if (!req.session.userId) return res.status(401).json({ error: 'Please login' });
  next();
}
router.use(requireAuth);

// Add item to checklist
router.post('/:noteId/items', (req, res) => {
  const { noteId } = req.params;
  const userId = req.session.userId;
  const { text } = req.body;
  
  if (!text) return res.status(400).json({ error: 'Text required' });
  
  // Verify note belongs to user
  db.get('SELECT id FROM notes WHERE id = ? AND user_id = ?', [noteId, userId], (err, note) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!note) return res.status(404).json({ error: 'Note not found' });
    
    db.run(
      'INSERT INTO checklist_items (note_id, text, "order") VALUES (?, ?, (SELECT COALESCE(MAX("order"),0)+1 FROM checklist_items WHERE note_id = ?))',
      [noteId, text, noteId],
      function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.status(201).json({ id: this.lastID });
      }
    );
  });
});

// Toggle item completion
router.put('/items/:itemId', (req, res) => {
  const { itemId } = req.params;
  const userId = req.session.userId;
  const { is_completed } = req.body;
  
  // Verify item belongs to user's note
  db.get(
    `SELECT ci.id FROM checklist_items ci 
     JOIN notes n ON ci.note_id = n.id 
     WHERE ci.id = ? AND n.user_id = ?`,
    [itemId, userId],
    (err, item) => {
      if (err) return res.status(500).json({ error: err.message });
      if (!item) return res.status(404).json({ error: 'Item not found' });
      
      db.run('UPDATE checklist_items SET is_completed = ? WHERE id = ?', [is_completed ? 1 : 0, itemId], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
      });
    }
  );
});

// Delete item
router.delete('/items/:itemId', (req, res) => {
  const { itemId } = req.params;
  const userId = req.session.userId;
  
  db.get(
    `SELECT ci.id FROM checklist_items ci 
     JOIN notes n ON ci.note_id = n.id 
     WHERE ci.id = ? AND n.user_id = ?`,
    [itemId, userId],
    (err, item) => {
      if (err) return res.status(500).json({ error: err.message });
      if (!item) return res.status(404).json({ error: 'Item not found' });
      
      db.run('DELETE FROM checklist_items WHERE id = ?', [itemId], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
      });
    }
  );
});

// Update item text
router.put('/items/:itemId/text', (req, res) => {
  const { itemId } = req.params;
  const userId = req.session.userId;
  const { text } = req.body;
  
  db.get(
    `SELECT ci.id FROM checklist_items ci 
     JOIN notes n ON ci.note_id = n.id 
     WHERE ci.id = ? AND n.user_id = ?`,
    [itemId, userId],
    (err, item) => {
      if (err) return res.status(500).json({ error: err.message });
      if (!item) return res.status(404).json({ error: 'Item not found' });
      
      db.run('UPDATE checklist_items SET text = ? WHERE id = ?', [text, itemId], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
      });
    }
  );
});

module.exports = router;