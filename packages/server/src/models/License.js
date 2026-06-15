// packages/server/src/models/License.js
const mongoose = require('mongoose');

const LicenseSchema = new mongoose.Schema({
  productId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  apiKey: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  clientName: {
    type: String,
    required: true
  },
  projectName: {
    type: String,
    required: true
  },
  isActive: {
    type: Boolean,
    default: true // Active by default when created
  },
  revocationReason: {
    type: String,
    default: 'Application suspended by administrator.'
  },
  lastHeartbeat: {
    type: Date,
    default: Date.now
  }
}, { timestamps: true });

module.exports = mongoose.model('License', LicenseSchema);