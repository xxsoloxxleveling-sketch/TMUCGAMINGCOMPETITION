import { test,expect } from "@playwright/test";

test("organiser reviews a payment, exports entries and saves settings",async({page})=>{
  let payment="pending",saved=false;
  const game={name:"Tekken 8",id:"test-game",registrations:1,fee_pkr:500};
  const entry=()=>({id:"test-entry",reference:"CET-TEST",game_id:game.id,full_name:"Fixture player",email:"fixture@example.invalid",university_affiliation:"tmuc",team_members:[],payment_status:payment,status:payment==="verified"?"confirmed":"pending",transaction_id:"TX-FIXTURE",payment_amount:500});
  await page.route("**/api/admin/**",async route=>{
    const p=new URL(route.request().url()).pathname.slice("/api/admin/".length);
    if(p==="csv"){await route.fulfill({contentType:"text/csv",body:"Reference\nCET-TEST"});return}
    if(p==="entry/test-entry/review"){const body=route.request().postDataJSON();expect(body.checked).toBe(true);payment=body.payment}
    if(p==="settings"){expect(route.request().postDataJSON().venue).toBe("QA venue");saved=true}
    const json=p==="login"?{token:"test-token"}:p==="overview"?{total:1,confirmed:payment==="verified"?1:0,pending:payment==="verified"?0:1,rejected:0,games:[game],settings:{event_name:"CET Gaming League",id_mode:"student_id"}}:p==="list"?{rows:[entry()],total:1}:p==="entry/test-entry"?entry():{ok:true};
    await route.fulfill({json});
  });
  await page.goto("/admin");await page.getByLabel("Email address").fill("fixture@example.invalid");await page.getByLabel("Password").fill("fixture-password");
  await page.getByRole("button",{name:"Sign in",exact:true}).click();
  await page.getByRole("button",{name:"Review",exact:true}).click();
  await expect(page.getByRole("button",{name:"Confirm payment"})).toBeDisabled();
  await page.getByRole("checkbox").check();await page.getByRole("button",{name:"Confirm payment"}).click();
  await expect(page.getByRole("cell",{name:"verified"})).toBeVisible();
  const download=page.waitForEvent("download");await page.getByRole("button",{name:"Export CSV"}).click();expect((await download).suggestedFilename()).toBe("cet-registrations.csv");
  await page.getByRole("button",{name:"Settings",exact:true}).click();await page.getByLabel("Venue").fill("QA venue");await page.getByRole("button",{name:"Save event settings"}).click();await expect(page.getByRole("status")).toHaveText("Changes saved.");expect(saved).toBe(true);
});

