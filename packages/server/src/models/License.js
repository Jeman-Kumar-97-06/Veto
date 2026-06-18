// packages/server/src/models/License.js
const mongoose = require('mongoose');

const LicenseSchema = new mongoose.Schema({
  productId: { type: String, required: true, unique: true, index: true },
  apiKey: { type: String, required: true, unique: true, index: true },
  clientName: { type: String, required: true },
  projectName: { type: String, required: true },
  isActive: { type: Boolean, default: true },
  revocationReason: { type: String, default: 'Application suspended.' },
  
  // --- NEW TELEMETRY FIELDS ---
  allowedDomains: { 
    type: [String], 
    default: [] // Leave empty to allow any domain, or add specific ones like ['api.client.com']
  },
  telemetry: {
    lastSeenHost: { type: String, default: 'Unknown' },
    lastSeenIp: { type: String, default: 'Unknown' },
    nodeEnv: { type: String, default: 'Unknown' },
    platform: { type: String, default: 'Unknown' },
    totalHits: { type: Number, default: 0 }
  }
}, { timestamps: true });

module.exports = mongoose.model('License', LicenseSchema);