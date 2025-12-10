const express = require('express');
const router = express.Router();
const db = require('../db');
const bcrypt = require('bcryptjs');

// Register
router.post('/register', (req, res) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email, dan password wajib diisi' });
  }

  // Cek email sudah terdaftar
  db.query('SELECT * FROM users WHERE email = ?', [email], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    if (rows.length > 0) {
      return res.status(400).json({ error: 'Email sudah terdaftar' });
    }

    // Hash password
    bcrypt.hash(password, 10, (err, hash) => {
      if (err) return res.status(500).json({ error: err.message });

      // Insert user baru
      db.query(
        'INSERT INTO users (name, email, password) VALUES (?, ?, ?)',
        [name, email, hash],
        (err, result) => {
          if (err) return res.status(500).json({ error: err.message });
          const token = `token_${result.insertId}_${Date.now()}`;
          db.query('UPDATE users SET token = ? WHERE id = ?', [token, result.insertId], (err2) => {
            if (err2) return res.status(500).json({ error: err2.message });
            res.json({
              success: true,
              message: 'Register berhasil',
              userId: result.insertId,
              name: name,
              email: email,
              token: token,
            });
          });
        }
      );
    });
  });
});

// Login
router.post('/login', (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email dan password wajib diisi' });
  }

  db.query('SELECT * FROM users WHERE email = ?', [email], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Email tidak ditemukan' });
    }

    const user = rows[0];

    // Bandingkan password
    bcrypt.compare(password, user.password, (err, isMatch) => {
      if (err) return res.status(500).json({ error: err.message });
      if (!isMatch) {
        return res.status(401).json({ error: 'Password salah' });
      }

      // Generate simple token (ganti dengan JWT nanti)
      const token = `token_${user.id}_${Date.now()}`;
      db.query('UPDATE users SET token = ? WHERE id = ?', [token, user.id], (err2) => {
        if (err2) return res.status(500).json({ error: err2.message });
        res.json({
          success: true,
          message: 'Login berhasil',
          token: token,
          userId: user.id,
          name: user.name,
          email: user.email,
        });
      });
    });
  });
});

module.exports = router;
