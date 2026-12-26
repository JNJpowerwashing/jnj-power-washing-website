const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const {JSDOM} = require("jsdom");
const url = "https://example.test/contact-us/";
function page(query) {
  const {window} = new JSDOM(fs.readFileSync("dist/contact-us/index.html", "utf8"),
    {url:url+query,runScripts:"outside-only"});
  window.AbortController = globalThis.AbortController;
  window.eval(fs.readFileSync("dist/assets/estimate.js", "utf8"));
  const form = window.document.querySelector("#contact-form");
  for (const [name,value] of Object.entries({name:"Test",phone:"9315550100",email:"a@example.test",property:"Clarksville"}))
    form.elements.namedItem(name).value=value;
  return {window,form,button:form.querySelector("button"),status:form.querySelector("#mail-status")};
}
const settle = () => new Promise(resolve => setImmediate(resolve));

test("project handoff, pending lock, duplicate clicks and accepted response", async t => {
  const {default:worker} = await import("./worker.mjs");
  const {window,form,button,status} = page("?project=Mock%20project");
  let release;
  const api = t.mock.method(globalThis, "fetch", () => new Promise(resolve => release = resolve));
  const env = {RESEND_API_KEY:"mock-only",ESTIMATE_FROM:"sender@example.test",ESTIMATE_TO:"to@example.test",
    ESTIMATE_LIMIT:{limit:async()=>({success:true})}};
  let count = 0;
  window.fetch = (path, options) => {
    count++;
    assert.equal(path,"/api/estimate");
    options.headers.origin = window.location.origin;
    return worker.fetch(new Request(new URL(path,url),options), env);
  };
  assert.equal(button.textContent,"Request Free Estimate");
  assert.equal(window.getComputedStyle(form.elements.website.parentElement).display,"none");
  button.click();
  form.dispatchEvent(new window.Event("submit",{cancelable:true}));
  assert.equal(count,1);
  assert.equal(button.disabled,true);
  assert.equal(status.hidden,true);
  for (let i=0;i<50 && !release;i++) await new Promise(resolve=>setTimeout(resolve,5));
  assert.equal(api.mock.callCount(),1);
  assert.match(api.mock.calls[0].arguments[1].body,/Mock project/);
  release(Response.json({id:"mock-id"}));
  await settle();
  assert.match(status.textContent,/accepted for sending/);
  button.click();
  assert.equal(count,1);
  window.close();
});

test("calculator prefill and recoverable failure without false success", async () => {
  const {window,form,button,status} = page("?service=House%20washing&estimate=%24300");
  assert.equal(form.elements.details.value,"Online estimate: $300");
  for (const response of [Response.json({}),Response.json({accepted:true},{status:502}),
      Response.json({},{status:429}),null]) {
    window.fetch = async () => {if (!response) throw Error("offline");return response;};
    button.click();
    await settle();
    assert.equal(button.disabled,false);
    assert.equal(status.hidden,false);
    assert.doesNotMatch(status.textContent,/accepted for sending/);
    assert.equal(form.elements.email.value,"a@example.test");
  }
  window.close();
});
