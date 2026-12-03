import 'dotenv/config';
import { createApp } from './app.ts';

const port = Number(process.env.PORT || 3001);
const app = createApp();

app.listen(port, () => {
  console.log(`[Chronos API] Proxy seguro escuchando en http://localhost:${port}`);
});
