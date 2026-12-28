import test from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.mjs";

const origin = "https://example.test";
const sample = {
  name: "Test Person", phone: "(931) 555-0100", email: "person@example.test",
  property: "Clarksville", service: "House washing", details: "First line\nSecond line", website: ""
};
const env = {
  RESEND_API_KEY: "mock-only", ESTIMATE_FROM: "quotes@example.test", ESTIMATE_TO: "office@example.test",
  ESTIMATE_LIMIT: {limit: async () => ({success:true})}
};
function send(data=sample, overrides={}, options={}) {
  const request = new Request(origin + "/api/estimate", {
    method: "POST", headers: {origin, "content-type":"application/json"},
    body: JSON.stringify(data), ...options
  });
  return worker.fetch(request, {...env, ...overrides});
}

test("fixed destination, reply-to, six fields and deterministic retry key", async t => {
  const sent = new Map();
  const calls = t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(url, "https://api.resend.com/emails");
    assert.equal(init.headers.Authorization, "Bearer mock-only");
    const key = init.headers["Idempotency-Key"];
    assert.match(key, /^estimate\/[a-f0-9]{64}$/);
    sent.set(key, init.body);
    return Response.json({id:"mock-id"});
  });
  const res = await send({...sample, to:"unknown@example.test"});
  assert.deepEqual(await res.json(), {accepted:true});
  const message = JSON.parse(calls.mock.calls[0].arguments[1].body);
  assert.deepEqual(message.to, [env.ESTIMATE_TO]);
  assert.equal(message.from, env.ESTIMATE_FROM);
  assert.equal(message.reply_to, sample.email);
  for (const value of Object.values(sample)) assert.ok(message.text.includes(value));
  await send({...sample, name:" Test Person "});
  assert.equal(sent.size, 1);
  await send({...sample, property:"Nashville"});
  assert.equal(sent.size, 2);
});

test("invalid input and honeypot never reach Resend", async t => {
  const api = t.mock.method(globalThis, "fetch", () => {throw Error()});
  for (const invalid of [{email:"bad"}, {email:"x@example.test\r\nBcc: bad"},
    {name:" "}, {name:null}, {phone:"123"}, {property:"\t"}, {service:"unlisted"},
    {website:"bot"}, {details:"x".repeat(4001)}]) {
    assert.equal((await send({...sample,...invalid})).status,422);
  }
  assert.equal((await send(sample,{}, {body:"{"})).status,400);
  assert.equal((await send(sample,{}, {body:"x".repeat(25000)})).status,413);
  assert.equal((await send(sample,{}, {headers:{origin}})).status,415);
  assert.equal((await send(sample,{}, {headers:{origin:"https://other.test"}})).status,403);
  assert.equal((await send(sample,{}, {method:"GET",body:undefined})).status,405);
  assert.equal(api.mock.callCount(),0);
});

test("fail closed without settings and on rate limit", async t => {
  const api = t.mock.method(globalThis, "fetch", () => {throw Error()});
  for (const key of Object.keys(env)) assert.equal((await send(sample,{[key]:undefined})).status,503);
  const limited = {limit: async () => ({success:false})};
  assert.equal((await send(sample,{ESTIMATE_LIMIT:limited})).status,429);
  assert.equal(api.mock.callCount(),0);
});

test("no confirmation on rejection, incomplete result, bad JSON or timeout", async t => {
  const api = t.mock.method(globalThis, "fetch", async () => {throw Error("mock-only")});
  for (const response of [undefined, Response.json({id:"mock-only"},{status:403}),
    Response.json({}), Response.json({id:"",error:"mock-only"}), new Response("mock-only")]) {
    if (response) api.mock.mockImplementation(async () => response);
    const res = await send();
    assert.equal(res.ok,false);
    const result = await res.json();
    assert.equal(result.accepted,undefined);
    assert.ok(!JSON.stringify(result).includes("mock-only"));
  }
});

test("static paths are served by the original asset binding", async () => {
  const result = await worker.fetch(new Request(origin+"/estimate/"),
    {ASSETS:{fetch:async request=>new Response(request.url)}});
  assert.equal(await result.text(), origin+"/estimate/");
});

test("private recipients are server-controlled and deduplicated", async t => {
  const api = t.mock.method(globalThis, "fetch", async () => Response.json({id:"mock"}));
  const res = await send({...sample,ESTIMATE_TO:"other@example.test",bcc:"other@example.test"},
    {ESTIMATE_TO:"first@example.test, second@example.test,FIRST@example.test"});
  assert.deepEqual(await res.json(), {accepted:true});
  const mail = JSON.parse(api.mock.calls[0].arguments[1].body);
  assert.deepEqual(mail.to, ["first@example.test","second@example.test"]);
  assert.equal(mail.bcc,undefined);
});

test("reject malformed lists and multiple test destinations before any provider call",async t=>{
  const api = t.mock.method(globalThis,"fetch",()=>{throw Error()});
  for (const value of ["", "bad", "a@example.test,", "a@example.test, bad",
    "a@example.test,\nb@example.test", Array(51).fill("a@example.test").join(",")]) {
    assert.equal((await send(sample,{ESTIMATE_TO:value})).status,503);
  }
  assert.equal((await send(sample,{ESTIMATE_FROM:"onboarding@resend.dev",
    ESTIMATE_TO:"a@example.test,b@example.test"})).status,503);
  assert.equal(api.mock.callCount(),0);
});

function captureDiagnostics(t) {
  const logs = [];
  for (const method of ["log", "warn", "error"])
    t.mock.method(console, method, (...args) => logs.push(JSON.parse(JSON.stringify(args))));
  return logs;
}

test("configuration and limiter diagnostics identify pre-dispatch failures", async t => {
  const logs = captureDiagnostics(t);
  const api = t.mock.method(globalThis, "fetch", () => { throw Error("unexpected"); });
  for (const [changes, reason] of [
    [{RESEND_API_KEY:undefined}, "missing_key"],
    [{RESEND_API_KEY:"mock-only\n"}, "invalid_key_format"],
    [{ESTIMATE_FROM:"Bad sender"}, "invalid_sender"],
    [{ESTIMATE_TO:"recipient@example.test,"}, "invalid_recipients"],
    [{ESTIMATE_FROM:"onboarding@resend.dev", ESTIMATE_TO:"a@example.test,b@example.test"}, "test_recipient_count"],
    [{ESTIMATE_LIMIT:{}}, "invalid_limiter"],
    [{ESTIMATE_LIMIT:{limit:async()=>({})}}, "bad_result"],
    [{ESTIMATE_LIMIT:{limit:async()=>{throw Error(sample.email);}}}, "exception"]
  ]) {
    const res = await send(sample, changes);
    assert.equal(res.status,503);
    const stage = ["exception","bad_result"].includes(reason) ? "rate_limit" : "configuration";
    assert.deepEqual(logs.splice(0), [[{event:"estimate",stage,reason,status:503}]]);
  }
  assert.equal(api.mock.callCount(),0);
});

test("no private data or arbitrary provider strings enter logs or returned errors", async t => {
  const logs = captureDiagnostics(t);
  const secret = JSON.stringify([env, sample, "192.0.2.1"]);
  const api = t.mock.method(globalThis, "fetch", async () => { throw Error(secret); });
  const fixtures = [
    [()=>{throw Error(secret);}, "resend_request","exception",503],
    [()=>{throw new DOMException(secret,"TimeoutError");}, "resend_request","timeout",503],
    [()=>Response.json({name:secret,message:secret},{status:403}),"resend_response","rejected",502,403,"unknown"],
    [()=>Response.json({name:"invalid_api_key",message:secret},{status:401}),"resend_response","rejected",502,401,"invalid_api_key"],
    [()=>new Response("bad json"),"resend_decode","invalid_json",503,200],
    [()=>Response.json({error:secret}),"resend_decode","missing_confirmation",502,200],
    [()=>Response.json({id:secret}),"resend_decode","accepted",200,200]
  ];
  for (const [fake,stage,reason,status,providerStatus,providerCode] of fixtures) {
    api.mock.mockImplementation(async () => fake());
    const response = await send(sample,{}, {headers:{origin,"content-type":"application/json","CF-Connecting-IP":"192.0.2.1"}});
    assert.deepEqual(await response.json(),status===200 ? {accepted:true} : {error:"not_confirmed"});
    const terminal = {event:"estimate",stage,reason,status};
    if (providerStatus) terminal.providerStatus=providerStatus;
    if (providerCode) terminal.providerCode=providerCode;
    assert.deepEqual(logs.splice(0),[[{event:"estimate",stage:"resend_request",reason:"dispatch"}],[terminal]]);
  }
});

test("origin, invalid body, honeypot and field diagnostics are distinct", async t => {
  const logs = captureDiagnostics(t);
  const api = t.mock.method(globalThis,"fetch",()=>{ throw Error("unexpected"); });
  await send(sample,{}, {headers:{origin:"https://other.test"}});
  await send(sample,{}, {body:"{"});
  await send({...sample,website:"bot"});
  await send({...sample,phone:"bad"});
  assert.deepEqual(logs.map(([x])=>x.reason),["origin_mismatch","unreadable","honeypot","fields"]);
  assert.equal(api.mock.callCount(),0);
});
