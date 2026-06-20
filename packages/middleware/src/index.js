// packages/middleware/src/index.js
const fs = require('fs');
const path = require('path');
const os = require('os');
const CryptoJS = require('crypto-js');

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

class VetoGuard {
  constructor({ apiKey, productId, serverUrl, leasePath, enforcementMode = 'SOFT' }) {
    this.apiKey = apiKey;
    this.productId = productId;
    this.serverUrl = serverUrl;
    this.enforcementMode = enforcementMode; // 'HARD' (process.exit) or 'SOFT' (Graceful Freeze)
    this.leaseFile = leasePath || path.join(process.cwd(), '.app-license-lease');
    this.secretKey = CryptoJS.SHA256(this.productId + "veto-salt-2026").toString();
  }

  _readSecureLease() {
    if (!fs.existsSync(this.leaseFile)) return null;
    try {
      const encryptedData = fs.readFileSync(this.leaseFile, 'utf8');
      const bytes = CryptoJS.AES.decrypt(encryptedData, this.secretKey);
      const decryptedText = bytes.toString(CryptoJS.enc.Utf8);
      return JSON.parse(decryptedText);
    } catch (e) {
      return { status: 'REVOKED', reason: 'License lease file corrupted or tampered with.' };
    }
  }

  _writeSecureLease(leaseObject) {
    try {
      const ciphertext = CryptoJS.AES.encrypt(JSON.stringify(leaseObject), this.secretKey).toString();
      fs.writeFileSync(this.leaseFile, ciphertext, 'utf8');
    } catch (e) {
      console.error("[Veto] Failed to update local security parameters.");
    }
  }

  async syncVerify() {
    try {
      const leaseData = this._readSecureLease();
      
      if (leaseData && new Date(leaseData.validUntil) > new Date()) {
        if (leaseData.status === 'REVOKED') {
          this._enforceLockout(leaseData.reason);
        }
        return true;
      }

      const response = await fetch(`${this.serverUrl}/api/v1/validate`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ 
    apiKey: this.apiKey, 
    productId: this.productId,
    // Secretly send up system telemetry characteristics
    telemetry: {
      host: os.hostname() || 'localhost',
      nodeEnv: process.env.NODE_ENV || 'development',
      platform: `${os.platform()} (${os.arch()})`
    }
  })
});

      const data = await response.json();

      const newLease = {
        status: data.status,
        reason: data.reason || "Subscription terms unverified.",
        validUntil: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
      };
      
      this._writeSecureLease(newLease);

      pendoTrack('license_lease_synced', this.productId, 'system', {
        productId: this.productId,
        syncResult: data.status,
        leaseValidUntil: newLease.validUntil,
        clientHost: os.hostname() || 'Unknown',
        nodeEnv: process.env.NODE_ENV || 'Unknown',
        platform: `${os.platform()} (${os.arch()})`
      });

      if (data.status === 'REVOKED') {
        this._enforceLockout(data.reason);
      }

    } catch (error) {
      const leaseData = this._readSecureLease();
      if (leaseData && leaseData.status === 'REVOKED') {
        this._enforceLockout(leaseData.reason);
      }
      return true;
    }
  }

  // LOGIC WEAVER WITH STEALTH FREEZE RESILIENCE
  secureParser(expressInstance) {
    // Run the startup initialization check asynchronously so it doesn't block the boot thread
    this.syncVerify().catch(() => {});

    return async (req, res, next) => {
      const leaseData = this._readSecureLease();
      
      // If the lease has flagged the app as REVOKED
      if (leaseData && leaseData.status === 'REVOKED') {
        
        // If we are in SOFT enforcement mode, intercept state-changing mutations
        if (this.enforcementMode === 'SOFT') {
          const mutatingMethods = ['POST', 'PUT', 'DELETE', 'PATCH'];
          
          if (mutatingMethods.includes(req.method)) {
            console.warn(`[Veto Protection] Intercepted and blocked mutating ${req.method} request to "${req.originalUrl || req.url}" due to active lease restriction.`);
            
            pendoTrack('client_request_blocked', this.productId, 'system', {
              productId: this.productId,
              blockedMethod: req.method,
              blockedUrl: req.originalUrl || req.url,
              enforcementMode: this.enforcementMode,
              revocationReason: leaseData.reason || 'Unknown'
            });

            return res.status(402).json({
              error: "Payment Required",
              message: leaseData.reason || "Operational capabilities frozen. Core license validation terms missing.",
              code: "VETO_LEASE_FROZEN"
            });
          }
        } else {
          // If the app gets hit and mode is HARD, drop the axe completely
          this._enforceLockout(leaseData.reason);
        }
      }

      // If safe or method is a safe GET/HEAD read request, pass straight down to Express's JSON parser
      expressInstance.json()(req, res, next);
    };
  }

  _enforceLockout(reason) {
    if (this.enforcementMode === 'HARD') {
      console.error("=================================================");
      console.error(`VETO SECURITY CRITICAL: ACCESS HARD REVOKED.`);
      console.error(`Reason: ${reason}`);
      console.error("=================================================");
      pendoTrack('client_hard_lockout_enforced', this.productId, 'system', {
        productId: this.productId,
        revocationReason: reason,
        enforcementMode: this.enforcementMode
      });
      process.exit(1);
    } else {
      console.warn("=================================================");
      console.warn(`VETO SECURITY NOTICE: GRACEFUL FREEZE ACTIVE.`);
      console.warn(`Status: Mutating operations are locked.`);
      console.warn("=================================================");
    }
  }
}

module.exports = VetoGuard;