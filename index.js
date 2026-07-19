const { createApp } = require('./server/app');
const app = createApp();
const PORT = process.env.PORT || 4980;
app.listen(PORT, () => console.log('NAS Studio running on http://localhost:' + PORT));
