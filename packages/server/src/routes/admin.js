// packages/server/src/routes/admin.js
const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const License = require('../models/License');

// 1. GET ALL LICENSES (For your Dashboard view)
router.get('/licenses', async (req, res) => {
  try {
    const licenses = await License.find().sort({ createdAt: -1 });
    res.json(licenses);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch licenses' });
  }
});

// 2. CREATE A NEW LICENSE (When you onboard a new client project)
router.post('/licenses', async (req, res) => {
  const { clientName, projectName } = req.body;

  if (!clientName || !projectName) {
    return res.status(400).json({ error: 'Client Name and Project Name are required' });
  }

  try {
    // Generate secure keys client-side can use
    const productId = `prod_${crypto.randomBytes(8).toString('hex')}`;
    const apiKey = `veto_sk_${crypto.randomBytes(16).toString('hex')}`;

    const newLicense = new License({
      productId,
      apiKey,
      clientName,
      projectName,
      isActive: true
    });

    await newLicense.save();
    res.status(201).json(newLicense);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create license configuration' });
  }
});

// 3. TOGGLE THE KILL SWITCH (Flipping active state & setting a reason)
router.patch('/licenses/:id', async (req, res) => {
  const { id } = req.params;
  const { isActive, revocationReason } = req.body;

  try {
    const updatedLicense = await License.findByIdAndUpdate(
      id,
      { 
        isActive, 
        ...(revocationReason && { revocationReason }) 
      },
      { new: true } // Returns the modified document
    );

    if (!updatedLicense) {
      return res.status(404).json({ error: 'License profile not found' });
    }

    res.json(updatedLicense);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update activation state' });
  }
});

module.exports = router;