import { handle } from '@astrojs/cloudflare/handler';
import type { FoundationEnv } from './server/foundation.ts';

export default {
  async fetch(...[request, env, ctx]: Parameters<typeof handle>) {
    const config = env as typeof env & FoundationEnv;
    if (
      config.ATELIER_MODE === 'protected-test' &&
      new URL(request.url).pathname.startsWith('/__foundation/')
    ) {
      const { foundationFetch } = await import('./server/foundation.ts');
      return foundationFetch(request, config);
    }
    return handle(request, env, ctx);
  },
  async scheduled(_controller: unknown, env: FoundationEnv) {
    if (env.ATELIER_MODE === 'protected-test') {
      const { scheduledFoundation } = await import('./server/foundation.ts');
      await scheduledFoundation(env);
    }
  },
};
