import { createApp } from './app';

const port = Number(process.env.API_PORT ?? 4000);
const app = createApp();

app.listen(port, () => {
  // Never log secrets or personal data on startup.
  console.log(`Ekwalife API listening on http://localhost:${port}`);
});
