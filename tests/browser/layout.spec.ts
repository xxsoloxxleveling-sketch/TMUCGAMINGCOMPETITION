import { test,expect } from "@playwright/test";
import { resolve } from "node:path";
import { closedConfig } from "../../src/lib/publicEvent";

for(const width of [360,390,768,1024,1440]){
  test("public layout and navigation at "+width,async({page})=>{
    const errors:string[]=[];
    page.on("pageerror",e=>errors.push(e.message));
    await page.setViewportSize({width,height:width<500?844:960});
    await page.emulateMedia({reducedMotion:"reduce"});
    // Match the layout to a deterministic API response. The separate integration
    // suite exercises real configuration and registration using PostgreSQL.
    await page.route("**/api/config",route=>route.fulfill({json:closedConfig}));
    const configReady=page.waitForResponse(response=>response.url().endsWith("/api/config") && response.ok());
    await page.goto("/");
    await configReady;
    await expect(page.getByRole("heading",{level:1})).toContainText("CET GAMING");
    await page.evaluate(()=>document.fonts.ready);
    await expect(page.locator("canvas")).toHaveCount(5);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    if(width===390||width===1440){
      const label=width===390?"mobile":"desktop";
      await page.screenshot({path:resolve("artifacts",label+".png"),fullPage:true});
      await page.screenshot({path:resolve("artifacts",label+"-hero.png")});
    }
    await page.keyboard.press("Tab");await expect(page.getByRole("link",{name:"Skip to content"})).toBeFocused();
    await expect(page.getByRole("heading",{name:"Thank you for playing!",exact:true})).toBeVisible();
    await expect(page.locator("#registration form")).toHaveCount(0);
    await expect(page.locator("#registration")).toContainText("REGISTRATIONS CLOSED");
    if(width===1440){
      for(const [i,canvas] of (await page.locator("canvas").all()).entries()){
        await canvas.scrollIntoViewIfNeeded();
        const first=await canvas.evaluate((c:HTMLCanvasElement)=>c.toDataURL());
        await page.waitForTimeout(160);
        expect(await canvas.evaluate((c:HTMLCanvasElement)=>c.toDataURL())).toBe(first);
        await canvas.screenshot({path:resolve("artifacts","scene-"+i+".png")});
      }
    }
    expect(errors).toEqual([]);
  })
}
test("organiser sign-in has no public signup",async({page})=>{
  await page.goto("/admin");
  await expect(page.getByRole("heading",{name:"Organiser sign-in"})).toBeVisible();
  await expect(page.getByRole("button",{name:"Sign in"})).toBeVisible();
  await expect(page.getByRole("button",{name:"Confirm payment"})).toHaveCount(0);
});

