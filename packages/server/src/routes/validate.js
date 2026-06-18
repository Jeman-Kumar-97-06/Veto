// packages/server/src/routes/validate.js
const express = require('express');
const router = express.Router();
const License = require('../models/License');

router.post('/validate', async (req, res) => {
  // Destructure the payload sent by our middleware guard
  const { apiKey, productId, telemetry } = req.body;
  const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress;

  try {
    const license = await License.findOne({ apiKey, productId });

    if (!license) {
      return res.status(404).json({ status: 'REVOKED', reason: 'Invalid activation credentials.' });
    }

    // 1. Log incoming telemetry data
    if (telemetry) {
      license.telemetry.lastSeenHost = telemetry.host || 'Unknown';
      license.telemetry.nodeEnv = telemetry.nodeEnv || 'Unknown';
      license.telemetry.platform = telemetry.platform || 'Unknown';
    }
    license.telemetry.lastSeenIp = clientIp || 'Unknown';
    license.telemetry.totalHits += 1;
    
    // 2. Domain Whitelisting Policy Enforcement
    if (license.allowedDomains.length > 0 && telemetry?.host) {
      const isApproved = license.allowedDomains.some(domain => telemetry.host.includes(domain));
      if (!isApproved) {
        // Soft lock or flag rule violation
        await license.save();
        return res.status(403).json({ 
          status: 'REVOKED', 
          reason: `Security Violation: Host environment "${telemetry.host}" is unauthorized for deployment.` 
        });
      }
    }

    // 3. Status Switch Check
    if (!license.isActive) {
      await license.save();
      return res.json({ status: 'REVOKED', reason: license.revocationReason });
    }

    await license.save();
    return res.json({ status: 'ACTIVE' });

  } catch (err) {
    return res.status(500).json({ error: 'Licensing cluster validation error' });
  }
});

module.exports = router;