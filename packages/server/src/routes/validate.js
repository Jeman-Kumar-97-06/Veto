// packages/server/src/routes/validate.js
const express = require('express');
const router = express.Router();
// Assuming a basic Mongo/Mongoose model for deployments
const License = require('../models/License'); 

router.post('/validate', async (req, res) => {
  const { apiKey, productId } = req.body;

  try {
    const license = await License.findOne({ apiKey, productId });

    if (!license) {
      return res.status(404).json({ status: 'REVOKED', reason: 'Invalid or missing Activation Key.' });
    }

    // If active, return clear status
    if (license.isActive) {
      return res.json({ status: 'ACTIVE' });
    } else {
      // If you flipped the switch to false on the React frontend
      return res.json({ 
        status: 'REVOKED', 
        reason: license.revocationReason || 'Application suspended by administrator.' 
      });
    }
  } catch (err) {
    return res.status(500).json({ error: 'Internal licensing server error' });
  }
});

module.exports = router;