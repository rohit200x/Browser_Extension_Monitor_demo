const express = require('express');
const router = express.Router();
const Client = require('../models/Client');

// list clients
router.get('/', async (req, res) => {
  const clients = await Client.find({});
  res.json(clients);
});

// create client with keywords
router.post('/', async (req, res) => {
  const { name, keywords } = req.body;
  if (!name) return res.status(400).json({ error: 'name required' });
  const c = new Client({ name, keywords: keywords || [] });
  await c.save();
  res.json(c);
});

// update keywords
router.put('/:id/keywords', async (req, res) => {
  const { keywords } = req.body;
  const c = await Client.findByIdAndUpdate(req.params.id, { keywords }, { new: true });
  res.json(c);
});

module.exports = router;
