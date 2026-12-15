import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser=await chromium.launch(process.env.BYES_BROWSER?{executablePath:process.env.BYES_BROWSER}:{});
try{
 for(const width of [390,1366]){
  const page=await browser.newPage({viewport:{width,height:880}});
  const errors=[];page.on("pageerror",e=>errors.push(e));
  page.setDefaultTimeout(4000);
  await page.goto("http://127.0.0.1:5174/trademania/");
  const click=action=>page.locator('[data-act="'+action+'"]').click();
  await page.getByText("The first 10,000 runners").waitFor();
  await page.getByText("Trade any of the six companies").waitFor();
  await click("setup");await page.locator("#round").selectOption("0");await click("start");
  await page.getByText("The stadium sells out").waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
  await click("trade-5");await click("apply");await click("review");await click("submit");
  await page.reload();await page.locator(".saved").waitFor();
  for(let i=0;i<14;i++){
   if(i===1){await click("trade-5");await click("sell");await click("qty-40");await click("apply")}
   if(i===2||i===8){
    await page.locator('[data-act="trade-0"]:not(:disabled)').waitFor();
    assert.equal(await page.locator('[data-act="answer-0"],[data-act="bulletin"]').count(),0);
   }
   if(i===2)for(let j=0;j<6;j++){await click("trade-"+j);await click("apply")}
   if(i===3){await click("liquidate");assert.equal(await page.locator(".ticket .row").count(),6)}
   if(i>=9)await click("bulletin");
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
   if(await page.locator('[data-act="answer-0"]').count())await click("answer-0");
   if(i){await click("review");await click("submit")}
   await click("fast");await click("skip");
   if(i===0)assert.match(await page.locator(".stats").innerText(),/10,060/);
   if(i===2)assert.match(await page.locator(".stats").innerText(),/10,090/);
   if(i===3)assert.match(await page.locator(".stats").innerText(),/10,090/);
   await click("next");
  }
  await page.locator('nav [data-act="tab-podium"]').click();await click("mode-host");
  for(const key of ["results","audit","ledger"]){
   const [download]=await Promise.all([page.waitForEvent("download"),page.locator('.paper [data-act="'+key+'"]').click()]);
   assert.match(download.suggestedFilename(),/csv$/);
  }
  await click("mode-screen");await click("mode-team");await click("setup");await click("start");
  await page.getByText("The stadium sells out").waitFor();
  assert.deepEqual(errors,[]);await page.close();
 }
}finally{await browser.close()}
