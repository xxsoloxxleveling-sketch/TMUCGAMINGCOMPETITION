import { expect, test } from "@playwright/test";

const player={id:"test-entry",reference:"CET-FIXTURE",full_name:"Synthetic Player",game_id:"tekken",payment_status:"pending",status:"pending",
  created_at:"2026-12-04T12:00:00+05:00",email:"player@example.invalid",id_mode:"full_cnic",payment_amount:600};
const screenshot=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGM4wSUCAAKEAOcA1FO6AAAAAElFTkSuQmCC","base64");

for(const width of [1280,390]) {
  test(`organisers can preview submitted images at ${width}px`,async({page})=>{
    await page.setViewportSize({width,height:900});
    const images:string[]=[];
    await page.route("**/api/admin/**",async route=>{
      const {pathname,searchParams}=new URL(route.request().url());
      const path=pathname.replace("/api/admin/","");
      if(path==="login")return route.fulfill({json:{token:"fixture-session"}});
      expect(route.request().headers().authorization).toBe("Bearer fixture-session");
      if(path==="overview")return route.fulfill({json:{total:1,pending:1,confirmed:0,rejected:0,settings:{event_name:"CET Gaming League"},
        games:[{id:"tekken",name:"Tekken 8",registrations:1,capacity:8}]}});
      if(path==="list"){
        const rows=searchParams.get("status")==="rejected"?[]:[player];
        return route.fulfill({json:{total:rows.length,rows}});
      }
      if(path===`entry/${player.id}`)return route.fulfill({json:player});
      if([`entry/${player.id}/receipt-image`,`entry/${player.id}/cnic-photo`].includes(path)){
        images.push(path);
        return route.fulfill({contentType:"image/png",body:screenshot});
      }
      return route.fulfill({status:404});
    });

    await page.goto("/admin");
    await page.getByLabel("Email address").fill("fixture@example.invalid");
    await page.getByLabel("Password").fill("test-fixture");
    await page.getByRole("button",{name:"Sign in"}).click();
    await expect(page.getByRole("heading",{name:"League control"})).toBeVisible();
    await page.getByRole("button",{name:/Rejected registrations/}).click();
    await expect(page.getByText("No registrations match these filters.")).toBeVisible();
    await page.getByRole("button",{name:"Clear filters"}).click();
    await page.getByRole("button",{name:`Review ${player.full_name}`}).click();
    await expect(page.getByRole("heading",{name:"Submitted images"})).toBeVisible();
    expect(images).toEqual([]);
    for(const label of ["Payment screenshot","CNIC photo"]) {
      await page.getByRole("button",{name:`View ${label}`}).click();
      await page.getByRole("button",{name:`Enlarge ${label}`}).click();
      const dialog=page.getByRole("dialog",{name:label});
      await expect(dialog.getByRole("img",{name:label})).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
    }
    expect(images).toEqual([`entry/${player.id}/receipt-image`,`entry/${player.id}/cnic-photo`]);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    await expect(page.getByRole("button",{name:"Approve registration"})).toBeDisabled();
  });
}
