const app = require('./app');
const { getPool, getMode } = require('./db');

const PORT = process.env.PORT || 5000;

getPool().then(() => {
  app.listen(PORT, () => {
    console.log(`StackHive API on http://localhost:${PORT} (database: ${getMode()})`);
  });
});
