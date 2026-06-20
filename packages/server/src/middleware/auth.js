module.exports = (req, res, next) => {
  // Extract the custom authorization header
  const adminToken = req.headers['x-veto-admin-token'];

  const expectedToken = process.env.VETO_ADMIN_SECRET;

  if (!adminToken || adminToken !== expectedToken) {
    console.warn(`🔒 [Unauthorized Access Attempt]: Blocked request from ${req.ip} to ${req.originalUrl}`);
    return res.status(401).json({ 
      error: 'Unauthorized', 
      message: 'Veto Admin Secret Key is missing or invalid.' 
    });
  }

  // Tokens match! Pass through to your CRUD controllers
  next();
};