// packages/middleware/test-simulation.js
const express = require('express'); // Mocking the presence of express
const VetoGuard = require('./src/index.js');

const CONFIG = {
  apiKey: 'PASTE_YOUR_API_KEY_HERE', 
  productId: 'PASTE_YOUR_PRODUCT_ID_HERE',
  serverUrl: 'http://localhost:5000'
};

async function startClientApplication() {
  console.log("🚀 Booting target client web server application...");

  const guard = new VetoGuard({
    apiKey: CONFIG.apiKey,
    productId: CONFIG.productId,
    serverUrl: CONFIG.serverUrl
  });

  // SIMULATING EXPRESS APP INITIALIZATION
  const app = express();

  // INSTEAD OF: app.use(express.json())
  // WE INJECT:
  app.use(guard.secureParser(express)); 

  console.log("✅ Main initialization layer hook processed.");
  
  // If the guard fails or exits inside secureParser, this app simulation completely halts here
  console.log("🖥️  Application routes are fully live.");
}

if (CONFIG.apiKey === 'PASTE_YOUR_API_KEY_HERE') {
  console.error("❌ Add your credentials to the test file CONFIG block first!");
} else {
  startClientApplication();
}