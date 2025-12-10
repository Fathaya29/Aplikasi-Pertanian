const express = require('express');
const router = express.Router();
const db = require('../db');

// simple auth middleware (Authorization: Bearer <token>)
function authMiddleware(req, res, next) {
  console.log('>>> Incoming request headers:', req.headers);
  const h = req.headers.authorization || req.headers.Authorization || '';
  console.log('>>> Authorization header raw:', h);
  const parts = (h || '').split(' ');
  if (parts.length !== 2) return res.status(401).json({ error: 'No token' });
  const token = parts[1];
  db.query('SELECT id, name, email, points FROM users WHERE token = ?', [token], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!rows || rows.length === 0) return res.status(401).json({ error: 'Invalid token' });
    req.user = rows[0];
    next();
  });
}

// GET /api/plots - list user plots
router.get('/', authMiddleware, (req, res) => {
  const userId = req.user.id;
  db.query('SELECT id, crop, area, photo, description, created_at FROM plots WHERE user_id = ? ORDER BY created_at DESC', [userId], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ plots: rows });
  });
});

// POST /api/plots - add plot and award achievement if first plot
router.post('/', authMiddleware, (req, res) => {
  const userId = req.user.id;
  const { crop, area, photo, description } = req.body;
  if (!crop) return res.status(400).json({ error: 'Field crop required' });

  db.query('INSERT INTO plots (user_id, crop, area, photo, description) VALUES (?, ?, ?, ?, ?)', [userId, crop, area || '', photo || '', description || ''], (err, result) => {
    if (err) return res.status(500).json({ error: err.message });

    const plotId = result.insertId;

    // award 'plot_created' achievement if not already awarded
    const key = 'plot_created';
    db.query('SELECT 1 FROM user_achievements WHERE user_id = ? AND achievement_key = ?', [userId, key], (err, rows) => {
      if (err) console.error(err);
      if (!rows || rows.length === 0) {
        // lookup points reward
        db.query('SELECT points_reward FROM achievements WHERE key_name = ?', [key], (err, arows) => {
          const reward = (arows && arows[0]) ? arows[0].points_reward : 0;
          db.query('INSERT INTO user_achievements (user_id, achievement_key) VALUES (?, ?)', [userId, key], (err) => {
            if (err) console.error(err);
            if (reward && reward > 0) {
              db.query('UPDATE users SET points = points + ? WHERE id = ?', [reward, userId], (err) => { if (err) console.error(err); });
            }
            // optionally create voucher for buyer etc. (skip here)
            // respond with created plot id and awarded flag
            return res.json({ success: true, plotId, achievementAwarded: true });
          });
        });
      } else {
        return res.json({ success: true, plotId, achievementAwarded: false });
      }
    });
  });
});

module.exports = router;