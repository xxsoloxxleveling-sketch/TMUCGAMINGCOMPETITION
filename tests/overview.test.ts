import test from "node:test";
import assert from "node:assert/strict";
import {PGlite} from "@electric-sql/pglite";
import {readFile} from "node:fs/promises";
test("overview counts confirmed people from rosters and releases rejected entries",async t=>{
  const db=new PGlite();t.after(()=>db.close());
  await db.exec("create role anon;create role authenticated;create role service_role;create table registrations(game_id uuid,team_members jsonb,payment_status text,status text)");
  await db.exec(await readFile(new URL("../supabase/migrations/202612030002_overview.sql",import.meta.url),"utf8"));
  await db.exec("insert into registrations values ('00000000-0000-4000-a000-000000000001','[\"Teammate\"]','verified','confirmed'),('00000000-0000-4000-a000-000000000001','[]','rejected','rejected')");
  const {rows}=await db.query("select league_overview() as metrics");
  assert.deepEqual(rows[0].metrics,{total:2,confirmed:2,rejected:1,pending:0,per_game:{"00000000-0000-4000-a000-000000000001":1}});
});
