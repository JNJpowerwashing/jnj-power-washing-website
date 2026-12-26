# Test release checklist for little-voice-3646

Local review only. A push to main can publish automatically. Wait for explicit approval before committing, pushing or releasing.

## Preflight

1. In Cloudflare Workers Builds, match the connected GitHub owner/repository, root directory, branch main and current successful commit. Check authenticated GitHub access and compare the remote main contents with the local changes. The source checkout originated in Sites. Never push it blindly or replace unrelated GitHub files. Preserve other workflows and bindings.
2. Confirm only the test workers.dev hostname is attached. Keep GoDaddy, DNS, custom domains and production routes untouched. Record the working Cloudflare version ID, GitHub SHA and build settings before release.
3. Confirm RESEND_API_KEY and ESTIMATE_TO are encrypted runtime secrets and ESTIMATE_FROM is the dashboard text variable onboarding@resend.dev. Do not export values to Git or build logs. Wrangler retains secrets by default. keep_vars retains dashboard text and JSON variables. Do not pass replacement values. Verify the rate limit namespace 573209 is not shared unintentionally.
4. Keep the existing build command `python3 build.py`. Never use --production for the test site. Verify the 10 preview pages carry noindex,nofollow, robots.txt disallows crawling and no sitemap exists. These are indexing controls, not access restrictions.

## Automatic deployment after approval

Keep the GitHub integration and main trigger. The current deploy command works with the updated root config using Wrangler 4.177.0.

```sh
npx wrangler deploy --assets=./dist --compatibility-date=2026-12-26
```

Optional replacement to avoid duplicating the compatibility date and asset directory in the dashboard:

```sh
npx wrangler deploy --config wrangler.jsonc
```

Use one command only, through Workers Builds. Do not trigger a second manual deployment. Both dry runs produced identical Worker code and reported 37 static files, ASSETS and ESTIMATE_LIMIT (5 per 60 seconds). The local dry run cannot check remote settings.

After approval, release the reviewed changes via the verified GitHub workflow. Check the build log and active version. Verify the test hostname, dashboard binding names, calculators, public contact details and indexing protections. GET /api/estimate should return 405. Only with authorization, submit one synthetic request to the registered Resend mailbox and check acceptance, inbox delivery and Reply-To. A successful API response alone cannot establish inbox delivery.

## Rollback

If the form, assets or protections fail, prevent another automatic release while recovering. In Workers & Pages select little-voice-3646, Deployments, the previous known-good version and Roll back. Check its assets and runtime bindings, since older versions can carry older configuration. If rollback is unavailable, restore the recorded known-good source through the approved GitHub release process. Revert the release commit on the verified branch through normal review before resuming automatic builds. Restore the saved build settings if changed. Check the workers.dev site and its prior form behavior, robots controls and calculator again. No DNS changes are needed. Already accepted emails cannot be recalled.
