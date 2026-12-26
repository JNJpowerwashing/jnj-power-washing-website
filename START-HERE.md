# J&J Power Washing | Independent hosting handoff

This is the website source and prebuilt preview from December 26, 2026, including the enlarged service photography and removal of window cleaning from both estimate calculators. No hosting credentials or ChatGPT-specific deployment identity are included.

## 1. GitHub Desktop (Windows)

1. Sign in to GitHub Desktop.
2. Use File > New repository. Name it `jnj-power-washing-website`; select a local parent path. Do not add a license, template, or starter files (the archive has a README).
3. Extract the ZIP, then copy its contents, including the `content`, `src`, and `dist` folders plus the root files, directly into the new repository folder. Do not copy the ZIP itself or add an extra containing folder.
4. In GitHub Desktop, review the changes, enter a summary such as "Initial website import", and commit to the default branch (normally `main`).
5. Click Publish repository, keep the code private, and publish.

## 2. Cloudflare Pages preview deployment

Visit https://dash.cloudflare.com/ in a web browser. In Workers & Pages, create a Pages application from an existing Git repository, authorize access to the new private repository, and select it.

Use these settings:
- Framework preset: None
- Production branch: main (or the actual default branch)
- Build command: python3 build.py
- Build output directory: dist
- Root directory: blank (repository root)

If Python is not available in the build environment, the archive also includes the already-built preview in dist; use build command exit 0 temporarily, and then fix the automated Python build before enabling ongoing bot updates.

The deployed pages.dev URL is a staging website, not private access control. The HTML is marked noindex, and robots.txt disallows crawling; neither setting prevents people with the URL from visiting. Keep the preview URL private or use Cloudflare Access if needed.

## 3. Before connecting jnjpowerwashing.com

- Test every page, navigation item, mobile layout, quote calculator and contact form.
- Replace the email-draft-only contact flow with an approved backend, verify delivery to jnjpowerwashing@gmail.com, and test spam protections.
- Review the existing live URL inventory. Preserve paths or add permanent redirects as needed.
- Configure analytics, Search Console and production indexing. Run `python3 build.py --production` only after readiness and approval; change the Cloudflare build command accordingly.
- Back up all GoDaddy DNS records, especially email and verification records, and preserve them in Cloudflare before changing nameservers. Keep the domain registered at GoDaddy.
- Add the custom domain and confirm HTTPS and both www/non-www behavior. Keep the old GoDaddy website until the transition and rollback checks are complete.
- After launch, confirm the canonical sitemap and search indexing. Protect quote logic, privacy and DNS from autonomous bot changes. Use bot branches and reviewed pull requests.

No GoDaddy changes, account connections, DNS cutover, email provider, or SEO bot integration were performed by this export.

## 4. Local verification

```sh
python3 build.py
python3 test_site.py
node test_estimate.js
node test_project_builder.js
```

The package includes the full website, the source, and preview protections. ZIP file is intended for initial GitHub import, not for uploading a zip directly to GitHub.
