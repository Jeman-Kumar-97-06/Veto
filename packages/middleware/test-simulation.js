// packages/middleware/test-simulation.js
const express = require('express');
const VetoGuard = require('./src/index.js');

const CONFIG = {
  apiKey: 'PASTE_YOUR_API_KEY_HERE', 
  productId: 'PASTE_YOUR_PRODUCT_ID_HERE',
  serverUrl: 'http://localhost:5000'
};

async function startClientApplication() {
  console.log("🚀 Booting target client web server application...");

  // We explicitly configure enforcementMode as 'SOFT' for the Graceful Freeze
  const guard = new VetoGuard({
    apiKey: CONFIG.apiKey,
    productId: CONFIG.productId,
    serverUrl: CONFIG.serverUrl,
    enforcementMode: 'SOFT' 
  });

  const app = express();

  // Inject our security mesh layers
  app.use(guard.secureParser(express)); 

  console.log("✅ Main initialization layer hook processed.");
  console.log("🖥️  Application routes are fully live.");

  // --- MOCK INCOMING LIVE REQUEST SIMULATIONS ---
  console.log("\n--- Simulating Live Traffic Handling ---");

  // 1. Simulate a safe read operation (GET request)
  const mockGetReq = { method: 'GET', url: '/api/v1/products' };
  const mockRes = {
    status: (code) => ({
      json: (obj) => console.log(`[Response ${code}]:`, JSON.stringify(obj, null, 2))
    })
  };

  console.log(`\n📥 Incoming Request: GET /api/v1/products`);
  await app._router ? app._router.handle(mockGetReq, mockRes, () => {
    console.log("➡️ [App Core Router]: GET request passed processing successfully. (Products loaded)");
  }) : console.log("➡️ Passed validation cleanly (Read-only Allowed)");


  // 2. Simulate a data manipulation operation (POST request)
  const mockPostReq = { method: 'POST', url: '/api/v1/checkout', originalUrl: '/api/v1/checkout' };
  
  console.log(`\n📥 Incoming Request: POST /api/v1/checkout`);
  
  // Directly trigger our secure parser middleware to trace its response format
  const middleware = guard.secureParser(express);
  await middleware(mockPostReq, mockRes, () => {
    console.log("➡️ [App Core Router]: Success! POST request allowed to hit database.");
  });
}

if (CONFIG.apiKey === 'PASTE_YOUR_API_KEY_HERE') {
  console.error("❌ Add your credentials to the test file CONFIG block first!");
} else {
  startClientApplication();
}