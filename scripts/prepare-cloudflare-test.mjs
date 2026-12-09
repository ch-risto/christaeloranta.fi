import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { prepareDeploymentManifest } from './prepare-cloudflare-deployment.mjs';

// Retain the reviewed test command while both targets share one validator.
export function prepareTestManifest(config) {
  return prepareDeploymentManifest(config, 'test');
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const config = JSON.parse(readFileSync('dist/server/wrangler.json', 'utf8'));
  writeFileSync(
    'dist/server/wrangler.test.json',
    JSON.stringify(prepareTestManifest(config), null, 2) + '\n',
  );
}
