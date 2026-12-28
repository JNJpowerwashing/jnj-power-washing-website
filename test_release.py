"""Offline checks for the workers.dev preview build and deployment configuration."""
import json
from pathlib import Path

root = Path(__file__).resolve().parent
config = json.loads((root / "wrangler.jsonc").read_text())
assert config["name"] == "little-voice-3646" and config["workers_dev"] is True
assert config["main"] == "worker.mjs" and (root / config["main"]).is_file()
assert config["compatibility_date"] == "2026-12-26"
assert config["keep_vars"] is True
assert not {"vars", "route", "routes", "env", "account_id"} & config.keys()
assert config["assets"] == dict(directory="./dist", binding="ASSETS", run_worker_first=["/api/*"])
assert config["ratelimits"] == [dict(name="ESTIMATE_LIMIT",namespace_id="573209",
                                      simple=dict(limit=5, period=60))]
dist = root / "dist"
assert not (dist / "sitemap.xml").exists()
assert (dist / "robots.txt").read_text().strip() == "User-agent: *\nDisallow: /"
for path in dist.rglob("*"):
    if path.is_file():
        data = path.read_bytes()
        assert not any(key in data for key in (b"RESEND_API_KEY", b"ESTIMATE_TO", b"ESTIMATE_FROM"))
        if path.suffix == ".html":
            assert b'content="noindex,nofollow"' in data
for asset in ("style.css", "estimate.js", "project-builder.js"):
    assert (root/"src"/asset).read_bytes() == (dist/"assets"/asset).read_bytes()
print("PASS: Worker target, dashboard variable retention setting, bindings, preview protections and assets.")
obs = config["observability"]
assert obs["enabled"] and not obs["traces"]["enabled"]
assert obs["logs"] == dict(enabled=True, head_sampling_rate=1, persist=True, invocation_logs=False)
print("PASS: persistent application logs, full sampling, automatic invocation logs and tracing disabled.")
