const express = require('express');
const cors = require('cors');
const path = require('path');
const session = require('express-session');
const multer = require('multer');
const { initDb } = require('./config/database');

const app = express();
const PORT = 3000;

// Session middleware (for user authentication)
app.use(session({
  secret: 'note-it-super-secret-key-2026',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 7 * 24 * 60 * 60 * 1000 } // 7 days
}));

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// File upload setup
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    // Ensure uploads folder exists
    const uploadsDir = path.join(__dirname, 'uploads');
    if (!require('fs').existsSync(uploadsDir)) {
      require('fs').mkdirSync(uploadsDir, { recursive: true });
    }
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ storage });

// ===== AUTH ROUTES =====
const authRoutes = require('./routes/auth');
app.use('/api/auth', authRoutes);

// ===== API ROUTES =====
const notesRoutes = require('./routes/notes');
const foldersRoutes = require('./routes/folders');
const checklistsRoutes = require('./routes/checklists');
const calendarRoutes = require('./routes/calendar');
const trashRoutes = require('./routes/trash');
const settingsRoutes = require('./routes/settings');
const uploadsRoutes = require('./routes/uploads');

app.use('/api/notes', notesRoutes);
app.use('/api/folders', foldersRoutes);
app.use('/api/checklists', checklistsRoutes);
app.use('/api/calendar', calendarRoutes);
app.use('/api/trash', trashRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/uploads', uploadsRoutes);

// Serve frontend
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Initialize database and start server
initDb().then(() => {
  app.listen(PORT, () => {
    console.log(`📝 NOTE IT ! server running on http://localhost:${PORT}`);
  });
}).catch(err => {
  console.error('❌ Failed to initialize database:', err);
  process.exit(1);
});