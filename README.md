# J&J Power Washing — custom website
Portable, dependency-free static website. No GoDaddy builder or proprietary runtime required. Python 3 builds crawlable HTML; browser JavaScript is limited to the menu, price calculator and estimate email preparation.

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
- `src/estimate.js`: estimator and mailto form behavior.
- `build.py`: generates static HTML routes and robots settings.
- `dist/`: generated site suitable for static hosting; never edit directly.
- `test_site.py` and `test_estimate.js`: checks for links, metadata, preview protections and pricing.

## Deployment
This is a private preview, not a migration. No live DNS, Google integration or GoDaddy account settings were changed. For independent Cloudflare Pages hosting, move this source into your own private Git repo, use a Python build command `python build.py`, with output directory `dist`. Before live cutover, inventory every existing URL and metadata, verify the new URL handling (including slash/no-slash redirects), configure a real form-delivery backend, test lead delivery, preserve DNS/email records, configure Google Search Console & analytics, and remove preview restrictions only after approval. The explicit `python build.py --production` command enables indexing and generates the canonical-domain sitemap. Verify domain and HTTPS before pointing traffic. Maintain a rollback plan.

## SEO bot integration
The portable JSON content makes controlled changes possible: bots can propose diffs to service title, meta description, copy, FAQ, project metadata and navigation. Agents should not edit generated dist HTML. Use scoped Git credentials, separate branches, automated checks, preview deployment and explicit owner approval before merger and production publish. Protect business identity, pricing, DNS, form handling and security settings from automatic modification. Use Git history for rollback. No live agent connection, automated publication, remote admin, API keys or budget controls have been installed in this first build.

## Contact form
The preview opens a pre-filled email in the customer's mail app; it is not a server submission and does not collect or store leads. Configure an approved, spam-protected server-side form endpoint and verified email recipient before production. The direct dial and email links are based on the public business contact information.

## Scope
Preserved six existing service/contact paths and homepage; added service areas, recent projects, and estimate calculator. Pricing follows the business's provided tiers. All migrated copy and imagery should be reviewed prior to public launch. No unsupported review counts or testimonials are added.

## Signature experience upgrade
- Actual J&J fence and deck photo pairs plus original house and concrete comparisons in a keyboard-accessible results explorer.
- Multi-service project estimator: sum standard house, concrete and fence estimates using the existing rate rules, identify custom quotes for deck work and larger homes, and transfer an itemized list into the contact email draft.
- The preview does not send emails automatically. No marketing claims, prices, or external account settings changed. The new builder is entirely browser-local; no customer data is stored.
Cloudflare deployment test.
