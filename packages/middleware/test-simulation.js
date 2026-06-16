const KillSwitchGuard = require('./src/index.js');
const CONFIG          = {
    apiKey    : "veto_sk_cb907a56763549745978bb2d35a5c815",
    productId : "prod_e05141ff3761635c",
    serverUrl : 'http://localhost:5000'
};

async function runMockClientApplication() {
  console.log("🚀 Initializing application core...");
  
  const guard = new KillSwitchGuard({
    apiKey: CONFIG.apiKey,
    productId: CONFIG.productId,
    serverUrl: CONFIG.serverUrl
  });

  // Execute the structural handshake check
  console.log("🔍 Contacting Veto authorization matrix...");
  await guard.syncVerify();

  // If the guard permits execution, this next block runs uninterrupted
  console.log("✅ Authorization verified successfully.");
  console.log("🖥️  Simulated client app is running smoothly on port 3000.");
  
  let heartbeatCount = 0;
  const interval = setInterval(() => {
    heartbeatCount++;
    console.log(`[Heartbeat] App executing background operations... (${heartbeatCount}s)`);
    if (heartbeatCount >= 5) {
      console.log("⏹️ Simulation run finished cleanly.");
      clearInterval(interval);
    }
  }, 1000);
}

// Execute simulation pipeline
if (CONFIG.apiKey !== 'veto_sk_cb907a56763549745978bb2d35a5c815') {
  console.error("❌ ERROR: You must paste a real API Key and Product ID from your Veto Web UI dashboard into the CONFIG object inside this test file first!");
  process.exit(1);
} else {
  runMockClientApplication();
}