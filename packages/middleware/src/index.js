// packages/middleware/src/index.js
const fs = require('fs');
const path = require('path');

class KillSwitchGuard {
  constructor({ apiKey, productId, serverUrl, leasePath }) {
    this.apiKey    = apiKey;
    this.productId = productId;
    this.serverUrl = serverUrl;
    this.leaseFile = leasePath || path.join(process.cwd(), '.app-license-lease');
  }

  async syncVerify() {
    try {
      // 1. Check if a local lease exists
      if (fs.existsSync(this.leaseFile)) {
        const leaseData = JSON.parse(fs.readFileSync(this.leaseFile, 'utf8'));
        
        // If lease is still valid for the next few hours, pass silently
        if (new Date(leaseData.validUntil) > new Date()) {
          if (leaseData.status === 'REVOKED') {
            this.enforceLockout(leaseData.reason);
          }
          return true; // App is clear to run
        }
      }

      // 2. Lease expired or doesn't exist? Fetch fresh status from your MERN server
      const response = await fetch(`${this.serverUrl}/api/v1/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: this.apiKey, productId: this.productId })
      });

      const data = await response.json();

      // 3. Save the new lease locally
      const newLease = {
        status: data.status,
        reason: data.reason || "Subscription or Contract Terms Unverified",
        validUntil: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() // 24-hour lease
      };
      
      fs.writeFileSync(this.leaseFile, JSON.stringify(newLease, null, 2));

      if (data.status === 'REVOKED') {
        this.enforceLockout(data.reason);
      }

    } catch (error) {
      // Fail-Safe: If your central server is down, don't crash their app. Let it run.
      console.warn("Licensing server unreachable. Utilizing temporary local grace period.");
      return true;
    }
  }

  enforceLockout(reason) {
    console.error("=================================================");
    console.error(`CRITICAL ERROR: ACCESS REVOKED.`);
    console.error(`Reason: ${reason}`);
    console.error("=================================================");
    
    // Terminate execution or trigger application lock logic
    process.exit(1); 
  }
}

module.exports = KillSwitchGuard;