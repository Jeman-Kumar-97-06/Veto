// packages/server/src/routes/validate.js
const express = require('express');
const router = express.Router();
const License = require('../models/License');

async function pendoTrack(event, visitorId, accountId, properties) {
  try {
    await fetch('https://data.pendo.io/data/track', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-pendo-integration-key': '6f0c26c1-d0a2-4f31-a53e-19d7af3bf516'
      },
      body: JSON.stringify({
        type: 'track',
        event,
        visitorId,
        accountId,
        timestamp: Date.now(),
        properties
      })
    });
  } catch (err) {
    // Don't let tracking failures break application flow
  }
}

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
        pendoTrack('domain_violation_detected', license.productId, license.clientName, {
          productId: license.productId,
          clientName: license.clientName,
          projectName: license.projectName,
          violatingHost: telemetry.host,
          allowedDomains: license.allowedDomains.join(', '),
          clientIp: clientIp || 'Unknown'
        });
        return res.status(403).json({ 
          status: 'REVOKED', 
          reason: `Security Violation: Host environment "${telemetry.host}" is unauthorized for deployment.` 
        });
      }
    }

    // 3. Status Switch Check
    if (!license.isActive) {
      await license.save();
      pendoTrack('license_validation_completed', license.productId, license.clientName, {
        productId: license.productId,
        validationResult: 'REVOKED',
        clientHost: telemetry?.host || 'Unknown',
        clientIp: clientIp || 'Unknown',
        nodeEnv: telemetry?.nodeEnv || 'Unknown',
        platform: telemetry?.platform || 'Unknown',
        totalHits: license.telemetry.totalHits
      });
      return res.json({ status: 'REVOKED', reason: license.revocationReason });
    }

    await license.save();
    pendoTrack('license_validation_completed', license.productId, license.clientName, {
      productId: license.productId,
      validationResult: 'ACTIVE',
      clientHost: telemetry?.host || 'Unknown',
      clientIp: clientIp || 'Unknown',
      nodeEnv: telemetry?.nodeEnv || 'Unknown',
      platform: telemetry?.platform || 'Unknown',
      totalHits: license.telemetry.totalHits
    });
    return res.json({ status: 'ACTIVE' });

  } catch (err) {
    return res.status(500).json({ error: 'Licensing cluster validation error' });
  }
});

module.exports = router;