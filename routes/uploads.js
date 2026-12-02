const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { db } = require('../config/database');

function requireAuth(req, res, next) {
  if (!req.session.userId) return res.status(401).json({ error: 'Please login' });
  next();
}
router.use(requireAuth);

// Ensure uploads folder exists
const uploadsDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ storage });

router.post('/', upload.single('file'), (req, res) => {
  const userId = req.session.userId;
  const { note_id, folder_id } = req.body;
  const file = req.file;
  
  if (!file) return res.status(400).json({ error: 'No file uploaded' });
  
  db.run(
    'INSERT INTO uploads (user_id, note_id, folder_id, filename, path) VALUES (?, ?, ?, ?, ?)',
    [userId, note_id || null, folder_id || null, file.originalname, file.path],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.status(201).json({ id: this.lastID, path: file.path });
    }
  );
});

// Get uploads for a note/folder
router.get('/', (req, res) => {
  const userId = req.session.userId;
  const { note_id, folder_id } = req.query;
  
  let query = 'SELECT * FROM uploads WHERE user_id = ?';
  const params = [userId];
  
  if (note_id) { query += ' AND note_id = ?'; params.push(note_id); }
  if (folder_id) { query += ' AND folder_id = ?'; params.push(folder_id); }
  
  query += ' ORDER BY uploaded_at DESC';
  
  db.all(query, params, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// Delete upload
router.delete('/:id', (req, res) => {
  const userId = req.session.userId;
  const { id } = req.params;
  
  db.get('SELECT * FROM uploads WHERE id = ? AND user_id = ?', [id, userId], (err, upload) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!upload) return res.status(404).json({ error: 'Upload not found' });
    
    // Delete file from disk
    try {
      if (fs.existsSync(upload.path)) {
        fs.unlinkSync(upload.path);
      }
    } catch (e) { /* ignore */ }
    
    db.run('DELETE FROM uploads WHERE id = ? AND user_id = ?', [id, userId], function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ success: true });
    });
  });
});

module.exports = router;