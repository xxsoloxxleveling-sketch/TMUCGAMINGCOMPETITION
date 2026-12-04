import assert from "node:assert/strict";
import test from "node:test";
import { onRequest, csvCell } from "../functions/api/admin/[[path]]";
const admin="c57075ff-603d-4f80-bb58-97a13e7ce3f5";
const env={SUPABASE_URL:"https://database.invalid",SUPABASE_SERVICE_ROLE_KEY:"fixture-service",SUPABASE_ANON_KEY:"fixture-public"};
function run(path:string,method="GET",body?:unknown,token="fixture-session"){
  return onRequest({request:new Request("https://event.invalid/api/admin/"+path,{method,headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:body===undefined?undefined:JSON.stringify(body)}),env,params:{path:path.split("?")[0].split("/")}});
}
test("administrator actions require an authenticated allowlisted account",async t=>{
  const fake=t.mock.method(globalThis,"fetch",async (url:RequestInfo|URL)=>Response.json(String(url).endsWith("/auth/v1/user")?{id:admin}:[]));
  for(const path of ["overview","list","csv","entry/"+admin,"entry/"+admin+"/receipt","entry/"+admin+"/receipt-image","entry/"+admin+"/cnic-photo","settings","games/"+admin,"entry/"+admin+"/review"]){
    assert.equal((await run(path)).status,403);
  }
  assert.equal((await run("list","GET",undefined,"")).status,401);
  assert.ok(fake.mock.calls.every(c=>!String(c.arguments[0]).includes("registrations")));
});
test("payment preview fetches a private unexpired image and avoids caching",async t=>{
  let expired=false;
  let storageReads=0;
  const audit:unknown[]=[];
  const fixture=new Uint8Array([1,2,3]);
  t.mock.method(globalThis,"fetch",async (url:RequestInfo|URL,init?:RequestInit)=>{
    const {pathname,searchParams}=new URL(String(url));
    if(pathname.endsWith("/user"))return Response.json({id:admin});
    if(pathname.endsWith("/admin_users"))return Response.json([{user_id:admin}]);
    if(pathname.endsWith("/registrations")){
      assert.match(searchParams.get("delete_after")??"",/^gt\./);
      assert.equal(searchParams.get("select"),"receipt_path");
      return Response.json(expired?[]:[{receipt_path:"synthetic.png"}]);
    }
    if(pathname.endsWith("/audit_log")){
      audit.push(JSON.parse(init?.body as string));
      return new Response(null,{status:201});
    }
    assert.equal(pathname,"/storage/v1/object/authenticated/receipts/synthetic.png");
    storageReads++;
    return new Response(fixture,{headers:{"Content-Type":"image/png"}});
  });
  const path="entry/"+admin+"/receipt-image";
  assert.equal((await run(path,"GET",undefined,"")).status,401);
  const image=await run(path);
  assert.equal(image.status,200);
  assert.equal(image.headers.get("cache-control"),"private, no-store");
  assert.equal(image.headers.get("cross-origin-resource-policy"),"same-origin");
  assert.deepEqual(new Uint8Array(await image.arrayBuffer()),fixture);
  assert.deepEqual(audit,[{administrator_id:admin,registration_id:admin,action:"view_payment_screenshot"}]);
  expired=true;
  assert.equal((await run(path)).status,404);
  assert.equal(storageReads,1);
});
test("allowlisted admin can review verified transactions and retrieve a short-lived receipt link",async t=>{
  const operations:unknown[]=[];
  t.mock.method(globalThis,"fetch",async (url:RequestInfo|URL,init?:RequestInit)=>{
    const p=new URL(String(url)).pathname;
    if(p.endsWith("/user"))return Response.json({id:admin});
    if(p.endsWith("/admin_users"))return Response.json([{user_id:admin}]);
    if(p.endsWith("/registrations"))return Response.json([{receipt_path:"synthetic.png"}]);
    operations.push(JSON.parse(init?.body as string));
    return Response.json(p.includes("/sign/")?{signedURL:"/object/sign/receipts/synthetic.png?token=fixture"}:{});
  });
  assert.equal((await run("entry/"+admin+"/review","POST",{payment:"verified",notes:"",checked:false})).status,400);
  for(const payment of ["verified","rejected"])assert.equal((await run("entry/"+admin+"/review","POST",{payment,notes:"Fixture",checked:true})).status,200);
  const result=await run("entry/"+admin+"/receipt");assert.match((await result.json()).url,/^https:\/\/database\.invalid\/storage\/v1\/object\/sign/);
  assert.deepEqual(operations,[{p_admin:admin,p_registration:admin,p_payment:"verified",p_notes:"Fixture"},{p_admin:admin,p_registration:admin,p_payment:"rejected",p_notes:"Fixture"},{expiresIn:60}]);
});
test("CSV protects player-supplied cells and excludes personal ID and receipt paths",async t=>{
  assert.equal(csvCell(' =1+1'),'"\' =1+1"');
  t.mock.method(globalThis,"fetch",async(url:RequestInfo|URL)=>{
    const p=new URL(String(url)).pathname;
    if(p.endsWith("/user"))return Response.json({id:admin});
    if(p.endsWith("/admin_users"))return Response.json([{user_id:admin}]);
    if(p.endsWith("/games"))return Response.json([{id:admin,name:"Tekken 8"}]);
    return Response.json([{full_name:"=1+1",game_id:admin,receipt_path:"PRIVATE-FILE",identification_cipher:"PRIVATE-ID"}]);
  });
  const res=await run("csv");assert.equal(res.status,200);const body=await res.text();
  assert.match(body,/"'=1\+1"/);assert.match(body,/Tekken 8/);assert.doesNotMatch(body,/PRIVATE-/);
});
