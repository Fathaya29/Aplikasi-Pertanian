require("dotenv").config();
console.log("JWT present:", !!process.env.JWT_SECRET);
const express = require('express');
const cors = require('cors');
const db = require('./db');

const app = express();

// Middleware
app.use(cors());
app.use(express.json()); // <= wajib agar body JSON terbaca

// Test endpoint
app.get('/api/test', (req, res) => {
  res.json({ message: 'Backend running!' });
});

// Auth Routes - Register
app.post('/api/auth/register', (req, res) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Nama, email, dan password wajib diisi' });
  }

  // Cek email sudah terdaftar
  db.query('SELECT * FROM users WHERE email = ?', [email], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    if (rows.length > 0) {
      return res.status(400).json({ error: 'Email sudah terdaftar' });
    }

    // Untuk sementara simpan password plain
    db.query(
      'INSERT INTO users (name, email, password) VALUES (?, ?, ?)',
      [name, email, password],
      (err, result) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({
          success: true,
          message: 'Register berhasil',
          userId: result.insertId,
          name: name,
          email: email,
        });
      }
    );
  });
});

// Auth Routes - Login
app.post('/api/auth/login', (req, res) => {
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

    // Bandingkan plain password (sebaiknya pakai bcrypt di produksi)
    if (user.password !== password) {
      return res.status(401).json({ error: 'Password salah' });
    }

    // Generate simple token dan simpan ke DB agar middleware auth valid
    const token = `token_${user.id}_${Date.now()}`;

    db.query('UPDATE users SET token = ? WHERE id = ?', [token, user.id], (err2) => {
      if (err2) return res.status(500).json({ error: err2.message });

      console.log(`User ${user.id} logged in, token saved to DB`);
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

// gamification and plots routes are disabled — server only exposes auth + test
// If you want to re-enable later, require and use the route files again.

const PORT = process.env.PORT || 5000;
const HOST = process.env.HOST || '0.0.0.0';
const server = app.listen(PORT, HOST, () => {
  console.log(`Server berjalan di http://${HOST}:${PORT}`);
  console.log('Endpoints:');
  console.log('  POST /api/auth/register');
  console.log('  POST /api/auth/login');
  console.log('  GET  /api/test');
});
server.on('error', (err) => console.error('Server error:', err));
process.on('uncaughtException', (err) => console.error('uncaughtException', err));
process.on('unhandledRejection', (reason) => console.error('unhandledRejection', reason));


