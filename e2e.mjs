import { chromium } from "playwright-core";
const BASE = "http://localhost:3456";
const OUT = process.argv[2] ?? "docs/screenshots"; // run: npm run build && npm start -- -p 3456, then node e2e.mjs
const browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "hi-IN" });

// Scripted speech: each recognizer start pops the next {text, confidence}; TTS is logged and ends at once.
await ctx.addInitScript(() => {
  window.__q = [];
  window.__spoken = [];
  window.__opened = [];
  window.open = (u) => (window.__opened.push(u), null);
  class FakeRec {
    start() {
      setTimeout(() => {
        const n = window.__q.shift();
        if (!n) { this.onerror?.({ error: "no-speech" }); this.onend?.(); return; }
        const alt = { transcript: n.text, confidence: n.confidence ?? 0.9 };
        const res = Object.assign([alt], { isFinal: true });
        this.onresult?.({ results: [res] });
        this.onend?.();
      }, 120);
    }
    stop() {}
    abort() { this.onerror?.({ error: "aborted" }); this.onend?.(); }
  }
  window.SpeechRecognition = FakeRec;
  window.speechSynthesis.speak = (u) => { window.__spoken.push(u.text); setTimeout(() => u.onend?.(), 30); };
  window.__cancels = 0;
  window.speechSynthesis.cancel = () => { window.__cancels++; };
  navigator.mediaDevices.getUserMedia = () => Promise.reject(new Error("no mic in test"));
});

const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const results = [];
const check = (name, ok, detail = "") => results.push(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
const shot = (n) => page.screenshot({ path: `${OUT}/${n}.png` });
const q = (...items) => page.evaluate((i) => window.__q.push(...i), items);
const spoken = () => page.evaluate(() => window.__spoken.splice(0));
const entries = () => page.evaluate(() => JSON.parse(localStorage.getItem("hazri.entries.v1")));
const waitSpoken = (re) => page.waitForFunction((r) => window.__spoken.some((s) => new RegExp(r).test(s)), re.source, { timeout: 8000 });

// 1. First run tutorial
await page.goto(BASE);
await page.getByText("बोलो, लिखना नहीं").waitFor();
await shot("01-tutorial");
check("tutorial shows on first run", true);
await page.getByRole("button", { name: "आगे" }).click();
await page.getByRole("button", { name: "आगे" }).click();
await shot("02-tutorial-last");
await page.getByRole("button", { name: "शुरू करो" }).click();
await page.getByText("कुल बाकी").waitFor();
await shot("03-home");
const body = await page.locator("main").innerText();
check("seed owed ₹3,500", body.includes("₹3,500"));
check("owed for 11 days", body.includes("11 दिन से"));
await page.reload();
check("tutorial not shown again", !(await page.getByText("बोलो, लिखना नहीं").isVisible()));

// 2. Full voice flow with a correction
await spoken();
await q({ text: "Aaj Wakad site, Sharma thekedar, 9 ghante, 700 roz, 200 mile" }, { text: "nahi" }, { text: "mile 300" });
await page.getByRole("button", { name: "बटन दबाओ और बोलो" }).click();
await waitSpoken(/मिले 300/);
await page.waitForTimeout(250);
await shot("04-readback-after-correction");
let said = await spoken();
check("reads back full entry", said.some((s) => s.includes("9 घंटे") && s.includes("700 रुपये रोज़") && s.includes("200 मिले") && s.includes("500 बाकी")), said[0]);
check("after correction repeats only changed part", said.some((s) => /^300 मिले, 400 बाकी/.test(s)), said.find((s) => s.startsWith("300")));
await page.getByRole("button", { name: "हाँ, सही" }).click(); // tap fallback
await waitSpoken(/लिख लिया/);
let all = await entries();
let last = all.at(-1);
check("saved after tap-yes with corrected amount", last.paid === 300 && last.due === 400 && last.rate === 700 && last.hours === 9, JSON.stringify(last));
await page.waitForTimeout(600);
said = await spoken();
check("tap-yes: nothing spoken after 'saved'", said.at(-1) === "लिख लिया।" || !said.some((s, i) => i > said.indexOf("लिख लिया।") && s.includes("दोबारा")), said.join(" | "));
await shot("05-home-after-save");

// 2b. Math mismatch: the answer to "how much is due" is stored as due, paid derived
await q({ text: "Sharma thekedar 700 roz 200 mile 600 baaki" }, { text: "400" }, { text: "haan" });
await page.getByRole("button", { name: "बटन दबाओ और बोलो" }).click();
await waitSpoken(/लिख लिया/);
last = (await entries()).at(-1);
check("math mismatch: answer taken as due", last.due === 400 && last.paid === 300, JSON.stringify(last));

// 2c. Correcting only the due
await spoken();
await q({ text: "Sharma thekedar 700 roz 200 mile" }, { text: "nahi" }, { text: "baaki 400" }, { text: "haan" });
await page.getByRole("button", { name: "बटन दबाओ और बोलो" }).click();
await waitSpoken(/लिख लिया/);
said = await spoken();
last = (await entries()).at(-1);
check("due-only correction keeps rate, fixes paid", last.due === 400 && last.paid === 300 && last.rate === 700, said.find((x) => x.startsWith("400")));

// 3. Missing field is asked, never guessed
await spoken();
const before = (await entries()).length;
await q({ text: "शर्मा ठेकेदार 700 रोज" }, { text: "teen sau" }, { text: "haan" });
await page.getByRole("button", { name: "बटन दबाओ और बोलो" }).click();
await waitSpoken(/लिख लिया/);
said = await spoken();
check("asks for missing paid amount", said.includes("कितने रुपये मिले?"), said.join(" | "));
last = (await entries()).at(-1);
check("voice-yes saves filled field", (await entries()).length === before + 1 && last.paid === 300, JSON.stringify(last));

// 4. Noise: low confidence never saves
await spoken();
const n0 = (await entries()).length;
await q({ text: "sharma 700 kuchh", confidence: 0.2 });
await page.getByRole("button", { name: "बटन दबाओ और बोलो" }).click();
await waitSpoken(/शोर ज़्यादा/);
check("low confidence -> 'shor zyada hai', nothing saved", (await entries()).length === n0);

// 5. Silence
await spoken();
await page.getByRole("button", { name: "बटन दबाओ और बोलो" }).click();
await waitSpoken(/दोबारा बोलिए/);
check("silence -> 'dobara boliye'", true);

// 6. No on readback three times -> nothing saved
// 7. Weekly recap
await spoken();
await page.getByRole("button", { name: "हिसाब सुनाओ" }).click();
await waitSpoken(/बाकी हैं/);
said = await spoken();
check("recap speaks contractor balance", said.some((s) => /शर्मा ठेकेदार के \d+ रुपये बाकी हैं, \d+ दिन से/.test(s)), said[0]);

// 8. Marathi UI + readback language
await page.getByRole("radio", { name: "मराठी" }).click();
await spoken();
await q({ text: "पाटील मुकादम साडेसातशे रोज दीडशे मिळाले" }, { text: "हो" });
await page.getByRole("button", { name: "बटण दाबा आणि बोला" }).click();
await waitSpoken(/लिहून घेतलं/);
said = await spoken();
check("Marathi readback", said.some((s) => s.includes("750 रुपये रोज") && s.includes("150 मिळाले") && s.includes("बरोबर आहे?")), said[0]);
await page.getByRole("radio", { name: "हिंदी" }).click();

// 8b. Speaking another language: Hazri asks to switch, in that language, then continues in it
await spoken();
await q({ text: "Today Wakad site, Sharma contractor, 9 hours, 700 a day, got 200" }, { text: "yes" }, { text: "yes" });
await page.getByRole("button", { name: "बटन दबाओ और बोलो" }).click();
await waitSpoken(/^Saved\.$/);
said = await spoken();
check("asks to switch to English when English is spoken", said.includes("You're speaking English. Switch to English?"), said.join(" | "));
check("English readback after switching", said.some((s) => s.startsWith("Sharma, 9 hours, 700 rupees a day, 200 paid, 500 due") && s.endsWith("Correct?")), said.join(" | "));
check("screen switches to English", (await page.locator("main").innerText()).includes("Total owed to you"));
await shot("13-english-switch");
await q({ text: "आज वाकड साइट, पाटील मुकादम, 8 तास, 700 रोज, 200 मिळाले" }, { text: "नाही" }, { text: "yes" });
await page.getByRole("button", { name: "Tap the button and speak" }).click();
await waitSpoken(/^Saved\.$/);
said = await spoken();
check("asks in Marathi when Marathi is spoken; 'no' keeps English", said.includes("तुम्ही मराठीत बोलताय. मराठी करू का?") && said.some((s) => s.startsWith("पाटील, 8 hours")), said.join(" | "));
await page.getByRole("radio", { name: "हिंदी" }).click();

// 8c. English heard by the Hindi listener comes out in Devanagari (real case from a laptop test)
await spoken();
await q({ text: "सम पैड में रस 200 फॉर वर्किंग 3 हॉर्स", confidence: 0.3 }, { text: "यस" }, { text: "Sharma" }, { text: "700" }, { text: "yes" });
await page.getByRole("button", { name: "बटन दबाओ और बोलो" }).click();
await waitSpoken(/^Saved\.$/);
said = await spoken();
check("garbled English in Hindi mode: offers English, not 'too noisy'", said.filter(Boolean)[0] === "You're speaking English. Switch to English?" && !said.some((s) => /शोर|noisy/i.test(s)), said.join(" | "));
check("then completes the entry in English", said.some((s) => s.startsWith("Sharma, 3 hours, 700 rupees a day, 200 paid, 500 due")), said.join(" | "));
await page.getByRole("radio", { name: "हिंदी" }).click();

// 9. Contractor confirmation round trip with first-time coach
await page.locator("ul.ledger li button").first().click();
await page.getByText("समझ गया").waitFor();
await shot("06-coach-first-time");
await page.getByText("समझ गया").click();
await page.getByRole("button", { name: "ठेकेदार से पक्का कराओ" }).click();
const opened = await page.evaluate(() => window.__opened[0]);
check("WhatsApp share opened", opened?.startsWith("https://wa.me/?text="));
const link = decodeURIComponent(opened.split("text=")[1]).match(/http\S+/)[0];
await shot("07-sent");
const cpage = await ctx.newPage();
await cpage.goto(link);
await cpage.getByText("हाँ, सही है").waitFor();
await cpage.screenshot({ path: `${OUT}/08-contractor.png` });
await cpage.getByText("हाँ, सही है").click();
await cpage.getByText("पक्का किया").waitFor();
await cpage.screenshot({ path: `${OUT}/09-contractor-done.png` });
await cpage.close();
await page.reload();
await page.getByText("कुल बाकी").waitFor();
await page.waitForTimeout(500);
const stamps = await page.locator(".stamp").allInnerTexts();
check("contractor reply shows as stamp on worker phone", stamps.some((s) => s.split("\n")[0] === "पक्का"), stamps.join(","));
check("8-day-old unanswered entry shows 'no reply'", stamps.includes("जवाब नहीं") || (await page.goto(BASE + "/record"), (await page.locator("body").innerText()).includes("7 दिन से जवाब नहीं")));

// 10. Record page
await page.goto(BASE + "/record");
await page.getByText("मज़दूरी का निजी रिकॉर्ड").waitFor();
const rec = await page.locator("body").innerText();
check("record states not a legal document", rec.includes("कानूनी दस्तावेज़ नहीं") && rec.includes("not a legal document"));
await page.screenshot({ path: `${OUT}/10-record.png`, fullPage: true });

// 11. Test page
await page.setViewportSize({ width: 1200, height: 900 });
await page.goto(BASE + "/test");
await page.getByText("Stress test").waitFor();
const scores = await page.locator(".font-display.text-4xl").allInnerTexts();
check("test page scores", true, scores.join(" / ") + " (amount / hours / contractor)");
await page.screenshot({ path: `${OUT}/11-test.png`, fullPage: true });
await page.setViewportSize({ width: 390, height: 844 });

// 12. PIN
await page.goto(BASE);
await page.getByRole("button", { name: "PIN लगाओ" }).click();
for (const d of "1234") await page.getByRole("button", { name: d, exact: true }).click();
await page.getByText("वही PIN दोबारा").waitFor();
for (const d of "1235") await page.getByRole("button", { name: d, exact: true }).click();
check("mismatched PIN confirm does not save", !(await page.evaluate(() => localStorage.getItem("hazri.pin"))));
for (const d of "1234") await page.getByRole("button", { name: d, exact: true }).click();
await page.getByText("कुल बाकी").waitFor();
check("PIN set after typing twice", (await page.evaluate(() => localStorage.getItem("hazri.pin"))) === "1234");
const p2 = await ctx.newPage();
await p2.goto(BASE + "/record");
check("record page is PIN-locked in a fresh tab", (await p2.locator("body").innerText()).includes("PIN") && !(await p2.locator("body").innerText()).includes("निजी रिकॉर्ड"));
await p2.close();
await page.reload();
await page.getByText("PIN").first().waitFor();
await shot("12-pin");
for (const d of "9999") await page.getByRole("button", { name: d, exact: true }).click();
check("wrong PIN stays locked", !(await page.getByText("कुल बाकी").isVisible()));
for (const d of "1234") await page.getByRole("button", { name: d, exact: true }).click();
await page.getByText("कुल बाकी").waitFor();
check("right PIN unlocks", true);
await page.getByRole("button", { name: "PIN हटाओ" }).click();
for (const d of "1234") await page.getByRole("button", { name: d, exact: true }).click();
await page.getByText("कुल बाकी").waitFor();
check("PIN removal needs the PIN", !(await page.evaluate(() => localStorage.getItem("hazri.pin"))));

// 12b. API: first answer wins
const r1 = await page.evaluate(() => fetch("/api/confirm", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: "e2e-x", status: "confirmed" }) }).then((r) => r.json()));
const r2 = await page.evaluate(() => fetch("/api/confirm", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: "e2e-x", status: "disputed" }) }).then((r) => r.json()));
check("contractor answer cannot be flipped", r1.status === "confirmed" && r2.status === "confirmed");

// 12c. A tap anywhere stops Hazri talking
const cancels0 = await page.evaluate(() => window.__cancels);
await page.getByText("कुल बाकी").click();
check("tapping the page stops speech", (await page.evaluate(() => window.__cancels)) > cancels0);

// 12d. Demo reset link brings back the tutorial and seed data
await page.goto(BASE + "/?reset=1");
await page.getByText("बोलो, लिखना नहीं").waitFor();
check("reset link clears the URL and shows the tutorial", !page.url().includes("reset"));
for (const n of ["आगे", "आगे", "शुरू करो"]) await page.getByRole("button", { name: n }).click();
check("reset restores the ₹3,500 demo", (await page.locator("main").innerText()).includes("₹3,500"));

// 13. Bad contractor link
await page.goto(BASE + "/c?t=garbage!!");
check("broken contractor link handled", (await page.locator("body").innerText()).includes("लिंक अधूरा"));

check("no console/page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
console.log(results.join("\n"));
await browser.close();
