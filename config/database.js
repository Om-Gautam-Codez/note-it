const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

// Ensure data directory exists
const dataDir = path.join(__dirname, '..', 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
  console.log('📁 Created data directory');
}

const dbPath = path.join(dataDir, 'noteit.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('❌ Database connection error:', err.message);
  } else {
    console.log('✅ Database connected successfully');
  }
});

function initDb() {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      // ===== USERS TABLE =====
      db.run(`
        CREATE TABLE IF NOT EXISTS users (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          phone TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `, (err) => {
        if (err) console.error('❌ Error creating users table:', err.message);
        else console.log('✅ Users table ready');
      });

      // ===== NOTES TABLE =====
      db.run(`
        CREATE TABLE IF NOT EXISTS notes (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          title TEXT,
          content TEXT,
          color TEXT DEFAULT 'White',
          font_family TEXT DEFAULT 'Arial',
          font_size TEXT DEFAULT 'Medium',
          font_color TEXT DEFAULT '#000000',
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          reminder_time DATETIME,
          is_locked INTEGER DEFAULT 0,
          is_archived INTEGER DEFAULT 0,
          is_trashed INTEGER DEFAULT 0,
          folder_id INTEGER DEFAULT NULL,
          type TEXT DEFAULT 'note',
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
      `, (err) => {
        if (err) console.error('❌ Error creating notes table:', err.message);
        else console.log('✅ Notes table ready');
      });

      // ===== CHECKLIST ITEMS =====
      db.run(`
        CREATE TABLE IF NOT EXISTS checklist_items (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          note_id INTEGER NOT NULL,
          text TEXT NOT NULL,
          is_completed INTEGER DEFAULT 0,
          "order" INTEGER DEFAULT 0,
          FOREIGN KEY (note_id) REFERENCES notes(id) ON DELETE CASCADE
        )
      `, (err) => {
        if (err) console.error('❌ Error creating checklist_items table:', err.message);
        else console.log('✅ Checklist items table ready');
      });

      // ===== FOLDERS =====
      db.run(`
        CREATE TABLE IF NOT EXISTS folders (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          name TEXT NOT NULL,
          color TEXT DEFAULT 'White',
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
      `, (err) => {
        if (err) console.error('❌ Error creating folders table:', err.message);
        else console.log('✅ Folders table ready');
      });

      // ===== UPLOADS =====
      db.run(`
        CREATE TABLE IF NOT EXISTS uploads (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          note_id INTEGER,
          folder_id INTEGER,
          filename TEXT NOT NULL,
          path TEXT NOT NULL,
          uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
      `, (err) => {
        if (err) console.error('❌ Error creating uploads table:', err.message);
        else console.log('✅ Uploads table ready');
      });

      // ===== CALENDAR ENTRIES =====
      db.run(`
        CREATE TABLE IF NOT EXISTS calendar_entries (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          date TEXT NOT NULL,
          message TEXT,
          color TEXT DEFAULT 'White',
          font_style TEXT DEFAULT 'Arial',
          font_family TEXT DEFAULT 'Arial',
          reminder_time DATETIME,
          reminder_note_id INTEGER,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
      `, (err) => {
        if (err) console.error('❌ Error creating calendar_entries table:', err.message);
        else console.log('✅ Calendar entries table ready');
      });

      // ===== TRASH =====
      db.run(`
        CREATE TABLE IF NOT EXISTS trash (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          original_id INTEGER NOT NULL,
          type TEXT NOT NULL,
          data TEXT NOT NULL,
          deleted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
      `, (err) => {
        if (err) console.error('❌ Error creating trash table:', err.message);
        else console.log('✅ Trash table ready');
      });

      // ===== SETTINGS =====
      db.run(`
        CREATE TABLE IF NOT EXISTS settings (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          key TEXT NOT NULL,
          value TEXT,
          UNIQUE(user_id, key),
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
      `, (err) => {
        if (err) console.error('❌ Error creating settings table:', err.message);
        else console.log('✅ Settings table ready');
      });

      // Indexes
      db.run(`CREATE INDEX IF NOT EXISTS idx_notes_user ON notes(user_id)`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_notes_folder ON notes(folder_id)`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_notes_trash ON notes(is_trashed)`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_notes_archive ON notes(is_archived)`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_checklist_note ON checklist_items(note_id)`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_folders_user ON folders(user_id)`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_trash_user ON trash(user_id)`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_calendar_user ON calendar_entries(user_id)`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_settings_user ON settings(user_id)`);

      console.log('✅ Database initialization complete');
      resolve();
    });
  });
}

module.exports = { db, initDb };