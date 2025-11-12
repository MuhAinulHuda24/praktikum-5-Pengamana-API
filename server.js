require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('./database');
const authenticateToken = require('./middleware/authMiddleware');

const app = express();
const PORT = process.env.PORT || 3300;
const JWT_SECRET = process.env.JWT_SECRET;

app.use(cors());
app.use(express.json());

// === STATUS CHECK ===
app.get('/status', (req, res) => {
  res.json({ ok: true, service: 'film-api' });
});

// === AUTH ROUTES ===
app.post('/auth/register', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password || password.length < 6)
    return res.status(400).json({ error: 'Username dan password (min 6 char) harus diisi' });

  bcrypt.hash(password, 10, (err, hashedPassword) => {
    if (err) return res.status(500).json({ error: 'Gagal memproses pendaftaran' });

    const sql = 'INSERT INTO users (username, password) VALUES (?, ?)';
    db.run(sql, [username.toLowerCase(), hashedPassword], function (err) {
      if (err) {
        if (err.message.includes('UNIQUE constraint'))
          return res.status(409).json({ error: 'Username sudah digunakan' });
        return res.status(500).json({ error: 'Gagal menyimpan pengguna' });
      }
      res.status(201).json({ message: 'Registrasi berhasil', userId: this.lastID });
    });
  });
});

app.post('/auth/login', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password)
    return res.status(400).json({ error: 'Username dan password harus diisi' });

  db.get("SELECT * FROM users WHERE username = ?", [username.toLowerCase()], (err, user) => {
    if (err || !user) return res.status(401).json({ error: 'Kredensial tidak valid' });

    bcrypt.compare(password, user.password, (err, isMatch) => {
      if (err || !isMatch) return res.status(401).json({ error: 'Kredensial tidak valid' });

      const payload = { user: { id: user.id, username: user.username } };
      jwt.sign(payload, JWT_SECRET, { expiresIn: '1h' }, (err, token) => {
        if (err) return res.status(500).json({ error: 'Gagal membuat token' });
        res.json({ message: 'Login berhasil', token });
      });
    });
  });
});

// === MOVIE ROUTES ===
app.get('/movies', (req, res) => {
  db.all('SELECT * FROM movies', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/movies', authenticateToken, (req, res) => {
  const { title, director, year } = req.body;
  db.run('INSERT INTO movies (title, director, year) VALUES (?, ?, ?)',
    [title, director, year],
    function (err) {
      if (err) return res.status(500).json({ error: err.message });
      res.status(201).json({ message: 'Film berhasil ditambahkan', id: this.lastID });
    });
});

app.put('/movies/:id', authenticateToken, (req, res) => {
  const { title, director, year } = req.body;
  db.run('UPDATE movies SET title=?, director=?, year=? WHERE id=?',
    [title, director, year, req.params.id],
    function (err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ message: 'Film berhasil diperbarui' });
    });
});

app.delete('/movies/:id', authenticateToken, (req, res) => {
  db.run('DELETE FROM movies WHERE id=?', [req.params.id], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Film berhasil dihapus' });
  });
});

// === DIRECTOR ROUTES ===
app.get('/directors', (req, res) => {
  db.all('SELECT * FROM directors', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/directors', authenticateToken, (req, res) => {
  const { name, nationality, birth_year } = req.body;
  if (!name) return res.status(400).json({ error: 'Nama wajib diisi' });

  db.run('INSERT INTO directors (name, nationality, birth_year) VALUES (?, ?, ?)',
    [name, nationality, birth_year],
    function (err) {
      if (err) return res.status(500).json({ error: err.message });
      res.status(201).json({ message: 'Sutradara berhasil ditambahkan', id: this.lastID });
    });
});

// === START SERVER ===
app.listen(PORT, () => console.log(`Server berjalan di http://localhost:${PORT}`));
