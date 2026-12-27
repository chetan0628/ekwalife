import { createApp } from './app';
import { loadConfig } from './config';

const config = loadConfig();
const app = createApp();

app.listen(config.API_PORT, () => {
  // Never log secrets or personal data on startup.
  console.log(`Ekwalife API (${config.NODE_ENV}) listening on http://localhost:${config.API_PORT}`);
});
