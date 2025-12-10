const express = require('express');
const router = express.Router();
const db = require('../db');

// middleware simple auth: expect header Authorization: Bearer <token>
async function authMiddleware(req, res, next) {
  const h = req.headers.authorization || '';
  const parts = h.split(' ');
  if (parts.length !== 2) return res.status(401).json({ error: 'No token' });
  const token = parts[1];
  db.query('SELECT id, name, email, points FROM users WHERE token = ?', [token], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!rows || rows.length === 0) return res.status(401).json({ error: 'Invalid token' });
    req.user = rows[0];
    next();
  });
}

// get current gamification state for authenticated user
router.get('/me', authMiddleware, (req, res) => {
  const userId = req.user.id;
  db.query('SELECT achievement_key, awarded_at FROM user_achievements WHERE user_id = ?', [userId], (err, rowsA) => {
    if (err) return res.status(500).json({ error: err.message });
    db.query(
      `SELECT v.id, v.code, v.discount_percent, uv.used, uv.used_at
       FROM user_vouchers uv JOIN vouchers v ON uv.voucher_id = v.id
       WHERE uv.user_id = ?`,
      [userId],
      (err, rowsV) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({
          points: req.user.points || 0,
          achievements: rowsA.map(r => r.achievement_key),
          vouchers: rowsV
        });
      }
    );
  });
});

// award achievement (body: { key })
router.post('/award', authMiddleware, (req, res) => {
  const userId = req.user.id;
  const key = req.body.key;
  if (!key) return res.status(400).json({ error: 'Missing key' });

  // check already awarded
  db.query('SELECT 1 FROM user_achievements WHERE user_id = ? AND achievement_key = ?', [userId, key], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    if (rows.length > 0) return res.status(200).json({ ok: true, message: 'Already awarded' });

    // lookup achievement points
    db.query('SELECT points_reward FROM achievements WHERE key_name = ?', [key], (err, rows2) => {
      const reward = (rows2 && rows2[0]) ? rows2[0].points_reward : 0;
      db.query('INSERT INTO user_achievements (user_id, achievement_key) VALUES (?, ?)', [userId, key], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        // add points to user
        db.query('UPDATE users SET points = points + ? WHERE id = ?', [reward, userId], (err) => {
          if (err) return res.status(500).json({ error: err.message });
          // optionally create a voucher for specific keys (example: buyer -> create voucher and assign)
          if (key === 'buyer') {
            db.query('INSERT IGNORE INTO vouchers (code, discount_percent) VALUES (?, ?)', ['VOUCHER_BUY10', 10], (err) => {
              if (err) return res.status(500).json({ error: err.message });
              // get voucher id then assign
              db.query('SELECT id FROM vouchers WHERE code = ?', ['VOUCHER_BUY10'], (err, vs) => {
                if (err) return res.status(500).json({ error: err.message });
                const vid = vs[0].id;
                db.query('INSERT INTO user_vouchers (user_id, voucher_id) VALUES (?, ?)', [userId, vid], (err) => {
                  if (err) console.error(err);
                  return res.json({ ok: true });
                });
              });
            });
          } else {
            return res.json({ ok: true });
          }
        });
      });
    });
  });
});

// redeem voucher (body: { voucherId })
router.post('/redeem', authMiddleware, (req, res) => {
  const userId = req.user.id;
  const voucherId = req.body.voucherId;
  if (!voucherId) return res.status(400).json({ error: 'Missing voucherId' });
  db.query('SELECT used FROM user_vouchers WHERE id = ? AND user_id = ?', [voucherId, userId], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!rows || rows.length === 0) return res.status(404).json({ error: 'Voucher not found' });
    if (rows[0].used) return res.status(400).json({ error: 'Already used' });
    db.query('UPDATE user_vouchers SET used = 1, used_at = NOW() WHERE id = ?', [voucherId], (err) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ ok: true });
    });
  });
});

module.exports = router;