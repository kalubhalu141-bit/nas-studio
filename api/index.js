// Vercel serverless entry — reuses the same shared app.
const { createApp } = require('../server/app');
module.exports = createApp();
