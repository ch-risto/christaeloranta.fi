# AI accessibility and crawler diagnostics

The public site is built with Astro and hosted on Vercel. These changes improve discoverability, but cannot guarantee access by every AI tool.

## Public machine-readable entry points

- `/robots.txt`: search and user-requested reading are allowed. GPTBot, ClaudeBot, Google-Extended, Applebot-Extended and CCBot are disallowed to opt out of training and training-dataset collection. Google-Extended also controls certain non-Search grounding uses. Robots rules depend on crawler compliance and cannot undo past collection or guarantee that all third parties refrain from training.
- `/llms.txt`: optional index for AI readers; not a universal standard.
- `/llms-full.txt`: public professional summary sourced from site pages.
- `/sitemap-index.xml`: Astro sitemap.
- `/about`: canonical public biography and experience.

## Deployment checks (perform after preview deployment and after merge)

Run these from an external network, not only a local browser:

```sh
curl -IL https://christaeloranta.fi/
curl -IL https://www.christaeloranta.fi/
curl -i https://www.christaeloranta.fi/robots.txt
curl -i https://www.christaeloranta.fi/llms.txt
curl -i https://www.christaeloranta.fi/llms-full.txt
curl -i https://www.christaeloranta.fi/sitemap-index.xml
curl -I -A 'OAI-SearchBot' https://www.christaeloranta.fi/
curl -I -A 'ChatGPT-User' https://www.christaeloranta.fi/
```

Expected: public 200 responses on canonical URLs and a stable redirect (prefer 308) from the alternate apex host to the canonical www host; content-type text/plain for llms files, XML for sitemap. Verify with GET if HEAD is unsupported. Check robots rules, response headers and HTML canonical links. Do not infer successful crawling from a 200 response alone.

## If bots still cannot access the site

1. Inspect Vercel Firewall / Bot Protection logs and any CDN/WAF rules for 403, 429, challenges, geoblocking, or managed bot rules.
2. Compare response to normal browser, curl and declared bot user agents. User-Agent alone is not authentication; validate published bot IP ranges before allowlisting.
3. Check DNS, IPv4/IPv6, TLS certificate and redirects for both hostnames; eliminate redirect loops.
4. If a protection rule blocks legitimate traffic, narrowly exempt verified crawler IP ranges or the specific public paths. Never disable all security controls or expose protected endpoints.
5. Retry with an independent external client. Some AI tools may still restrict a URL independently of site configuration.

## Findings checked on 2026-12-05

- At inspection time the apex host redirected with HTTP 307 to the www host. The project uses `https://www.christaeloranta.fi/` consistently in canonical URLs, structured data, robots and LLM files to match the current Vercel domain settings. Keep the existing apex-to-www redirect; no repository-level redirect is needed. A permanent HTTP 308 redirect can be configured in Vercel if desired.
- External curl GET requests reached the homepage and `/about` (including a ChatGPT-User request) with HTTP 200. This does not authenticate OpenAI traffic or prove that its IP ranges are allowed.
- The ChatGPT web retrieval tool could not open the homepage, robots or LLM index. It did not expose a status code or reason, so a firewall block is unconfirmed.
- Live robots content differs from this checkout: deploy the changes before verifying them in production.
- Home, About and Contact are prerendered to serve HTML without a runtime function. Reveal content is visible by default; only successfully observed elements are hidden for animation.
- The thank-you confirmation is excluded from the discovery sitemap.

If ChatGPT access still fails after deployment, inspect Cloudflare Security Events / AI Crawl Control and Vercel Firewall logs during an actual ChatGPT request. Allow verified OAI-SearchBot and ChatGPT-User traffic using OpenAI's published IP ranges. For signed browser visits use the provider's verified ChatGPT Agent rule; changing a User-Agent is not verification. These account settings cannot be changed from this repository.

References: https://developers.openai.com/api/docs/bots and https://developers.openai.com/commerce/agent-access
