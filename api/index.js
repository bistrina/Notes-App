const express = require('express');
const jwt = require('jsonwebtoken');
const serverless = require('serverless-http');
const cors = require('cors');
const uuid = require('uuid');

const app = express();
app.use(cors());
app.use(express.json());
const path = require('path');
app.use(express.static(path.join(__dirname, '../public')));

const jwtSecret = 'secret123';

const tenants = {
  'acme': { slug: 'acme', name: 'Acme', plan: 'free' },
  'globex': { slug: 'globex', name: 'Globex', plan: 'free' }
};

const users = [
  { id: 'acme-admin', email: 'admin@acme.test', password: 'password', role: 'admin', tenantId: 'acme' },
  { id: 'acme-member', email: 'user@acme.test', password: 'password', role: 'member', tenantId: 'acme' },
  { id: 'globex-admin', email: 'admin@globex.test', password: 'password', role: 'admin', tenantId: 'globex' },
  { id: 'globex-member', email: 'user@globex.test', password: 'password', role: 'member', tenantId: 'globex' }
];

const notes = [];

// Login
app.post('/login', (req, res) => {
  const { email, password } = req.body;
  const user = users.find(u => u.email === email && u.password === password);
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });
  const token = jwt.sign({ id: user.id, role: user.role, tenantId: user.tenantId }, jwtSecret, { expiresIn: '1h' });
  res.json({ token });
});

// Auth middleware
const authMiddleware = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'No token' });
  try {
    req.user = jwt.verify(token, jwtSecret);
    next();
  } catch (e) {
    res.status(401).json({ error: 'Invalid token' });
  }
};

// Admin middleware
const adminMiddleware = (req, res, next) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
  next();
};

// Notes CRUD
app.post('/notes', authMiddleware, (req, res) => {
  const { content } = req.body;
  const tenantId = req.user.tenantId;
  const tenant = tenants[tenantId];
  const tenantNotes = notes.filter(n => n.tenantId === tenantId);
  if (tenant.plan === 'free' && tenantNotes.length >= 3) return res.status(403).json({ error: 'Upgrade to create more notes' });
  const newNote = { id: uuid.v4(), tenantId, content };
  notes.push(newNote);
  res.json(newNote);
});

app.get('/notes', authMiddleware, (req, res) => {
  const tenantId = req.user.tenantId;
  res.json(notes.filter(n => n.tenantId === tenantId));
});

app.get('/notes/:id', authMiddleware, (req, res) => {
  const { id } = req.params;
  const note = notes.find(n => n.id === id && n.tenantId === req.user.tenantId);
  if (!note) return res.status(404).json({ error: 'Not found' });
  res.json(note);
});

app.put('/notes/:id', authMiddleware, (req, res) => {
  const { id } = req.params;
  const { content } = req.body;
  const index = notes.findIndex(n => n.id === id && n.tenantId === req.user.tenantId);
  if (index === -1) return res.status(404).json({ error: 'Not found' });
  notes[index].content = content;
  res.json(notes[index]);
});

app.delete('/notes/:id', authMiddleware, (req, res) => {
  const { id } = req.params;
  const index = notes.findIndex(n => n.id === id && n.tenantId === req.user.tenantId);
  if (index === -1) return res.status(404).json({ error: 'Not found' });
  notes.splice(index, 1);
  res.json({ success: true });
});

// Upgrade
app.post('/tenants/:slug/upgrade', authMiddleware, adminMiddleware, (req, res) => {
  const { slug } = req.params;
  if (slug !== req.user.tenantId) return res.status(403).json({ error: 'Invalid tenant' });
  tenants[slug].plan = 'pro';
  res.json({ success: true });
});

// Invite user
app.post('/users', authMiddleware, adminMiddleware, (req, res) => {
  const { email, password, role } = req.body;
  if (!['admin', 'member'].includes(role)) return res.status(400).json({ error: 'Invalid role' });
  const existing = users.find(u => u.email === email);
  if (existing) return res.status(409).json({ error: 'User exists' });
  const newUser = { id: uuid.v4(), email, password, role, tenantId: req.user.tenantId };
  users.push(newUser);
  res.json({ success: true });
});

// Health
app.get('/health', (req, res) => res.json({ status: 'ok' }));

// Export for Vercel
module.exports = serverless(app);

if (require.main === module) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log(`Server running on port ${port}`));
}