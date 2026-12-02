const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const { db } = require('../config/database');

// ===== SIGN UP =====
router.post('/signup', async (req, res) => {
  const { name, phone, email, password } = req.body;
  
  // Validate
  if (!name || !phone || !email || !password) {
    return res.status(400).json({ error: 'All fields are required' });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters' });
  }
  
  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    
    db.run(
      'INSERT INTO users (name, phone, email, password_hash) VALUES (?, ?, ?, ?)',
      [name, phone, email, hashedPassword],
      function(err) {
        if (err) {
          if (err.message.includes('UNIQUE constraint')) {
            return res.status(400).json({ error: 'Email already registered' });
          }
          return res.status(500).json({ error: err.message });
        }
        
        // Auto-login after signup
        req.session.userId = this.lastID;
        req.session.userName = name;
        
        res.status(201).json({ 
          success: true, 
          user: { id: this.lastID, name, email, phone }
        });
      }
    );
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// ===== LOGIN =====
router.post('/login', (req, res) => {
  const { name, password } = req.body;
  
  if (!name || !password) {
    return res.status(400).json({ error: 'Name and password required' });
  }
  
  db.get('SELECT * FROM users WHERE name = ?', [name], async (err, user) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!user) {
      return res.status(401).json({ error: 'Invalid name or password' });
    }
    
    try {
      const match = await bcrypt.compare(password, user.password_hash);
      if (!match) {
        return res.status(401).json({ error: 'Invalid name or password' });
      }
      
      req.session.userId = user.id;
      req.session.userName = user.name;
      
      res.json({ 
        success: true, 
        user: { id: user.id, name: user.name, email: user.email, phone: user.phone }
      });
    } catch (err) {
      res.status(500).json({ error: 'Server error' });
    }
  });
});

// ===== LOGOUT =====
router.post('/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) return res.status(500).json({ error: 'Logout failed' });
    res.json({ success: true });
  });
});

// ===== SIGN OUT (delete account) =====
router.post('/signout', async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Not logged in' });
  }
  
  const userId = req.session.userId;
  
  // Delete all user data (cascading will handle due to foreign keys)
  db.run('DELETE FROM users WHERE id = ?', [userId], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    
    req.session.destroy((err) => {
      if (err) return res.status(500).json({ error: 'Session destroy failed' });
      res.json({ success: true });
    });
  });
});

// ===== GET CURRENT USER =====
router.get('/me', (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Not logged in' });
  }
  
  db.get('SELECT id, name, email, phone, created_at FROM users WHERE id = ?', [req.session.userId], (err, user) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!user) {
      req.session.destroy();
      return res.status(404).json({ error: 'User not found' });
    }
    res.json(user);
  });
});

module.exports = router;