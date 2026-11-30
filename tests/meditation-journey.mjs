import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { access, mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const app = fileURLToPath(new URL("../", import.meta.url));
const candidates = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
];
let chrome = process.env.CHROME_BIN;
if (!chrome) {
  for (const candidate of candidates) {
    if (await access(candidate).then(() => true, () => false)) {
      chrome = candidate;
      break;
    }
  }
}
assert.ok(chrome, "Install Chrome or Chromium, or set CHROME_BIN to its executable.");

const contentTypes = {
  html: "text/html; charset=utf-8",
  css: "text/css",
  js: "text/javascript",
  webmanifest: "application/manifest+json",
  png: "image/png",
  jpg: "image/jpeg",
  ico: "image/x-icon",
  woff2: "font/woff2",
};
const server = createServer(async (request, response) => {
  try {
    const pathname = new URL(request.url, "http://localhost").pathname;
    const file = resolve(app, "." + (pathname === "/" ? "/index.html" : pathname));
    const type = contentTypes[file.split(".").at(-1)];
    if (!file.startsWith(resolve(app) + sep) || !type) throw new Error("Unknown asset");
    const body = await readFile(file);
    response.writeHead(200, { "Content-Type": type });
    response.end(body);
  } catch {
    response.writeHead(404).end();
  }
});

async function eventually(read, description) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const result = await read();
    if (result) return result;
    await delay(100);
  }
  throw new Error("Timed out waiting for " + description);
}

async function withBrowser(directory, width, url, run) {
  const browser = spawn(chrome, [
    "--headless=new", "--remote-debugging-pipe", "--no-first-run",
    "--disable-background-networking", "--disable-component-update", "--disable-sync",
    "--user-data-dir=" + directory,
  ], { stdio: ["ignore", "ignore", "pipe", "pipe", "pipe"] });
  const closed = new Promise(resolveClosed => browser.once("close", resolveClosed));
  let stderr = "";
  browser.stderr.setEncoding("utf8").on("data", chunk => { stderr += chunk; });
  const pending = new Map();
  const errors = [];
  let failure;
  function fail(error) {
    failure ??= error;
    for (const command of pending.values()) command.reject(failure);
    pending.clear();
  }
  browser.on("error", fail);
  browser.stdio[3].on("error", fail);
  browser.on("exit", (code, signal) => fail(new Error("Browser exited (" + (signal ?? code) + ")\n" + stderr)));
  let input = "";
  browser.stdio[4].setEncoding("utf8").on("data", chunk => {
    input += chunk;
    let end;
    while ((end = input.indexOf("\0")) !== -1) {
      const message = JSON.parse(input.slice(0, end));
      input = input.slice(end + 1);
      const command = pending.get(message.id);
      if (command) {
        pending.delete(message.id);
        if (message.error) command.reject(new Error(command.method + " " + message.error.message));
        else command.resolve(message.result);
      }
      if (message.method === "Runtime.exceptionThrown") {
        const details = message.params.exceptionDetails;
        errors.push(details.exception?.description ?? details.text);
      }
    }
  });

  let id = 0;
  let sessionId;
  function send(method, params = {}, session = sessionId) {
    if (failure) return Promise.reject(failure);
    const requestId = ++id;
    return new Promise((resolveCommand, rejectCommand) => {
      const timer = setTimeout(() => {
        pending.delete(requestId);
        rejectCommand(new Error("Browser command timed out: " + method));
      }, 10000);
      pending.set(requestId, {
        method,
        resolve: result => { clearTimeout(timer); resolveCommand(result); },
        reject: error => { clearTimeout(timer); rejectCommand(error); },
      });
      browser.stdio[3].write(JSON.stringify({ id: requestId, method, params, sessionId: session ?? undefined }) + "\0");
    });
  }

  const evaluate = async (fn, ...args) => {
    const expression = "(" + fn.toString() + ")(..." + JSON.stringify(args) + ")";
    const result = await send("Runtime.evaluate", { expression, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? expression);
    return result.result.value;
  };
  const waitFor = (description, fn, ...args) => eventually(async () => {
    try {
      return await evaluate(fn, ...args);
    } catch (error) {
      if (!/navigated|context was destroyed|cannot find context/i.test(error.message)) throw error;
      return false;
    }
  }, description);
  const heading = title => waitFor(title + " heading", text => document.querySelector("h1")?.textContent === text, title);
  const click = selector => evaluate(target => {
    const element = document.querySelector(target);
    if (!element?.checkVisibility() || element.disabled) throw new Error("Unavailable control: " + target);
    element.click();
  }, selector);
  const fill = (selector, value) => evaluate((target, text) => {
    const element = document.querySelector(target);
    if (!element?.checkVisibility() || element.disabled) throw new Error("Unavailable field: " + target);
    element.value = text;
    element.dispatchEvent(new Event("input", { bubbles: true }));
  }, selector, value);
  const valueOf = selector => evaluate(target => document.querySelector(target)?.value, selector);
  const textOf = selector => evaluate(target => document.querySelector(target)?.textContent, selector);

  try {
    const { targetId } = await send("Target.createTarget", { url: "about:blank" });
    ({ sessionId } = await send("Target.attachToTarget", { targetId, flatten: true }));
    await send("Page.enable");
    await send("Runtime.enable");
    await send("Network.enable");
    await send("Emulation.setDeviceMetricsOverride", {
      width, height: 900, deviceScaleFactor: 1, mobile: width < 700,
    });
    await send("Page.navigate", { url });
    await heading("Today");
    assert.equal(await evaluate(() => innerWidth), width);
    await run({ send, evaluate, waitFor, heading, click, fill, valueOf, textOf });
    assert.deepEqual(errors, []);
  } finally {
    browser.kill();
    await closed;
  }
}

const reference = "Psalm 46:10";
const passage = "A sample passage for the offline journey.";
const prompt = "What phrase do I want to keep in mind today?";
const answer = "Pause before I rush into the day.";
const commitment = "Take a quiet moment before breakfast.";
const followUp = "I made time before opening my phone.";
const submit = "form button[type=submit]";
const promptField = "#morningNotice";

async function assertReflection(ui) {
  await ui.heading(reference);
  assert.match(await ui.textOf("#guide-summary"), /Morning reflection/);
  assert.equal(await ui.textOf('label[for="morningNotice"]'), prompt);
  assert.equal(await ui.valueOf(promptField), answer);
  assert.equal(await ui.valueOf("#commitment"), commitment);
  assert.equal(await ui.textOf(".reading-panel .prewrap"), passage);
}

const scratch = await mkdtemp(join(tmpdir(), "abide-journey-"));
try {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const url = "http://127.0.0.1:" + server.address().port + "/";
  for (const width of [390, 1440]) {
    const nav = width < 700 ? ".mobile-nav" : ".desktop-nav";
    const downloads = join(scratch, "downloads-" + width);
    const settings = nav + ' [data-nav="settings"]';
    const history = nav + ' [data-nav="history"]';
    let backup;
    await withBrowser(join(scratch, "writing-" + width), width, url, async ui => {
      await ui.waitFor("offline cache control", () => Boolean(navigator.serviceWorker.controller));
      await ui.click('a[href="#new"]');
      await ui.heading("Begin meditation");
      await ui.fill("#reference", reference);
      await ui.fill("#passage-text", passage);
      await ui.click(submit);
      await ui.heading(reference);
      const guide = await ui.evaluate(() => [...document.querySelector("#meditation-guide").options]
        .find(option => option.textContent === "Morning reflection").value);
      await ui.fill("#meditation-guide", guide);
      assert.equal(await ui.evaluate(() => document.querySelector(".guided-prompts").open), true);
      await ui.fill(promptField, answer);
      await ui.click('.editor-actions a[href="#today"]');
      await ui.heading("Today");

      await ui.send("Network.emulateNetworkConditions", {
        offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0,
      });
      await ui.waitFor("offline banner", () => !document.querySelector("#offline").hidden);
      const previousLoad = await ui.evaluate(() => performance.timeOrigin);
      await ui.send("Page.reload");
      await ui.waitFor("offline reload", previous => performance.timeOrigin > previous && !navigator.onLine, previousLoad);
      await ui.heading("Today");
      await ui.click('.next-actions a[href^="#meditate/"]');
      await ui.heading(reference);
      assert.equal(await ui.valueOf(promptField), answer);
      assert.equal(await ui.valueOf("#meditation-guide"), guide);
      assert.equal(await ui.textOf(".reading-panel .prewrap"), passage);
      await ui.fill("#commitment", commitment);
      await ui.click(submit);
      await ui.heading("History");
      await ui.click(".row-title");
      await assertReflection(ui);

      await ui.click('.editor-actions a[href="#history"]');
      await ui.heading("History");
      await ui.click(nav + ' [data-nav="today"]');
      await ui.heading("Today");
      await ui.click('.next-actions a[href^="#follow-up/"]');
      await ui.heading(reference);
      await ui.fill("#commitment-status", "completed");
      await ui.fill("#follow-up-note", followUp);
      await ui.click(submit);
      await ui.heading("Today");

      await ui.send("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: downloads }, null);
      await ui.click(settings);
      await ui.heading("Settings");
      await ui.click("#export");
      backup = await eventually(async () => {
        const files = await readdir(downloads).catch(error => {
          if (error.code !== "ENOENT") throw error;
          return [];
        });
        const name = files.find(file => file.endsWith(".json"));
        return name && join(downloads, name);
      }, "downloaded journal backup");
    });

    await withBrowser(join(scratch, "restore-" + width), width, url, async ui => {
      await ui.click(history);
      await ui.heading("History");
      assert.match(await ui.textOf("main"), /No reflections/);
      await ui.click(settings);
      await ui.heading("Settings");
      const { root } = await ui.send("DOM.getDocument");
      const { nodeId } = await ui.send("DOM.querySelector", { nodeId: root.nodeId, selector: "#backup-file" });
      await ui.send("DOM.setFileInputFiles", { nodeId, files: [backup] });
      await ui.waitFor("import confirmation", () => document.querySelector("#confirm").open);
      await ui.click("#confirm-yes");
      await ui.waitFor("successful import", () => document.querySelector("#status").textContent.includes("imported"));
      await ui.click(history);
      await ui.heading("History");
      await ui.click(".row-title");
      await assertReflection(ui);
      assert.equal(await ui.valueOf("#commitment-status"), "completed");
      assert.equal(await ui.textOf(".commitment-panel .prewrap"), followUp);
    });
    console.log(width + "px: guided draft, offline resume, commitment follow-up, and fresh-profile restore passed.");
  }
} finally {
  server.close();
  await rm(scratch, { recursive: true, force: true });
}
