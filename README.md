# J&J Power Washing — custom website
Portable, dependency-free static website. No GoDaddy builder or proprietary runtime required. Python 3 builds crawlable HTML; browser JavaScript is limited to the menu, price calculator and estimate submission.

## Run locally
On Windows or macOS with Python 3 installed:
```
python build.py
python -m http.server 8000 --directory dist
```
Open http://localhost:8000. Preview builds are deliberately noindex and robots-blocked.

## Source layout
- `content/business.json`: reviewable company identity, service page copy, metadata, FAQs, images, projects and service areas.
- `src/assets/`: actual photographs and logo from the current company website; copied locally so the replacement does not depend on GoDaddy asset URLs.
- `src/style.css`: responsive styles.
- `src/estimate.js`: estimator and same-origin estimate submission.
- `build.py`: generates static HTML routes and robots settings.
- `dist/`: generated site suitable for static hosting; never edit directly.
- `test_site.py` and `test_estimate.js`: checks for links, metadata, preview protections and pricing.

## Deployment
The Cloudflare test site uses the existing Workers Builds integration on main. Follow [the release and rollback checklist](DEPLOYMENT.md). Keep preview mode enabled. Do not use the production build flag or change domain routes for this test.

## SEO bot integration
The portable JSON content makes controlled changes possible: bots can propose diffs to service title, meta description, copy, FAQ, project metadata and navigation. Agents should not edit generated dist HTML. Use scoped Git credentials, separate branches, automated checks, preview deployment and explicit owner approval before merger and production publish. Protect business identity, pricing, DNS, form handling and security settings from automatic modification. Use Git history for rollback. No live agent connection, automated publication, remote admin, API keys or budget controls have been installed in this first build.

## Contact form
The browser posts JSON to /api/estimate. The Worker validates it and sends a plain-text message through Resend. The customer address is Reply-To only. Success means Resend returned a successful response and message ID. Delivery and bounces must be checked separately. The public phone and direct email links remain available.

### Cloudflare setup before release

1. Verify the exact GitHub owner/repository and main branch in Workers Builds for little-voice-3646 before preparing a push.
2. Use python3 build.py from the project root. Wrangler reads worker.mjs, dist and the rate limiter from wrangler.jsonc. Both the existing command and the explicit configuration command are covered in DEPLOYMENT.md.
3. Confirm the test Worker has only its workers.dev hostname, no production custom domain or routes, and no pipeline targeting GoDaddy. Keep RESEND_API_KEY as an encrypted runtime secret with sending permission. Configure ESTIMATE_TO as a separate encrypted runtime secret. Never copy recipient values into source, public data, build variables or Git. For pre-verification testing use ESTIMATE_FROM=onboarding@resend.dev and only the exact Resend account email in ESTIMATE_TO. No Gmail credentials or DNS changes are necessary. After verifying a sending domain, set ESTIMATE_FROM to a bare mailbox on that domain. ESTIMATE_TO then accepts up to 50 comma-separated bare addresses. They share the email To header and can see each other. Keep the list internal. Blank entries and malformed addresses block sending. Changing runtime secrets can deploy a new version, so defer saving changes until approved.
4. Ensure namespace 573209 is available for ESTIMATE_LIMIT. The configured Cloudflare binding allows five attempts per minute per connecting IP per Cloudflare location. This is a local abuse deterrent, not a global quota. The hidden field, same-origin check, size limits and validation provide additional filtering. Monitor abuse and consider Turnstile if needed.
5. Resend idempotency keys use a digest of the complete normalized outgoing message. Identical retries share the provider's 24-hour deduplication window. Edited messages can send again. The Worker stores no lead database and logs no request bodies. The recipient and Resend receive the six submitted fields. After approval, verify one authorized test submission, inbox receipt, Reply-To and duplicate behavior before public cutover.

### Local verification

Use Python 3 and Node 24. Install jsdom 26 and Wrangler 4 as temporary development tools. No runtime packages or credentials are needed for these tests.

```sh
python3 build.py
python3 test_site.py
python3 test_release.py
node test_estimate.js
node test_project_builder.js
npm install --no-save --package-lock=false jsdom@26 wrangler@4
node test_worker.mjs
node test_form.cjs
npx wrangler deploy --dry-run --outdir .wrangler/check
```

The last command only bundles locally. Tests mock the provider. The simple Python static server above only previews pages. Avoid configuring real keys for local testing.

## Scope
Preserved six existing service/contact paths and homepage; added service areas, recent projects, and estimate calculator. Pricing follows the business's provided tiers. All migrated copy and imagery should be reviewed prior to public launch. No unsupported review counts or testimonials are added.

## Signature experience upgrade
- Actual J&J fence and deck photo pairs plus original house and concrete comparisons in a keyboard-accessible results explorer.
- Multi-service project estimator: sum standard house, concrete and fence estimates using the existing rate rules, identify custom quotes for deck work and larger homes, and transfer an itemized list into the contact form.
- The calculator runs locally. Sending the contact form requires the configured Worker.

Cloudflare deployment test.
