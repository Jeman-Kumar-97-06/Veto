// packages/server/src/index.js
require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const validateRouter = require('./routes/validate');
const adminRouter = require('./routes/admin');
const requireAdminAuth = require('./middleware/auth');
const app = express();
const PORT = process.env.PORT || 5000;

// 1. Middleware
app.use(cors()); // Allows your React dashboard to make API requests

app.use(express.json()); // Parses incoming JSON payloads

// 2. Database Connection
// For local development, we use a local MongoDB URI. Change this to an Atlas URI in production.
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/killswitch';

mongoose.connect(MONGO_URI)
  .then(() => console.log('Successfully connected to MongoDB.'))
  .catch((err) => console.error('MongoDB connection error:', err));

// 3. Mount Routes
app.use('/api/v1', validateRouter);
app.use('/api/v1/admin', requireAdminAuth, adminRouter);

// Basic health check route
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date() });
});

// 4. Start Server
app.listen(PORT, () => {
  console.log(`Licensing Authority Server running on port ${PORT}`);
}); 