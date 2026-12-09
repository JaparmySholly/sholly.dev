import { createApp } from './app';
import { env } from './config/env';

const app = createApp();

app.listen(env.port, () => {
  console.log(
    `[server] Japarmy Sholly Portfolio API running on port ${env.port} (${env.nodeEnv})`
  );
});

export default app;
