// Optional: install playwright-core and supply CHROME_BIN pointing to Chromium.
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {}),
  args: JSON.parse(process.env.CHROME_ARGS || "[]"),
});
try {
  const p = await browser.newPage({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1,
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(
    pathToFileURL(resolve(process.argv[2] || "Pop-Panic.html")).href,
  );
  await p.click("#fullscreen");
  await p.click("#primary");
  await p.keyboard.down("ArrowLeft");
  await p.waitForTimeout(200);
  await p.keyboard.down("Space");
  await p.waitForTimeout(200);
  console.log(
    await p.evaluate(() => ({
      width: canvas.width,
      height: canvas.height,
      turn: player.turn,
      phase: player.phase,
      face: player.shotFace,
      mode,
    })),
  );
  assert.deepEqual(
    await p.evaluate(() => [canvas.width, canvas.height, player.turn]),
    [1920, 1080, 1],
  );
  await p.keyboard.up("ArrowLeft");
  await p.keyboard.up("Space");
  await p.waitForTimeout(1200);
  assert.equal(await p.evaluate(() => player.turn), 0);
  console.log(
    await p.evaluate(async () => {
      invul = 100;
      time = 90;
      balls = Array.from({ length: 24 }, (_, i) =>
        newBall(
          50 + ((i * 53) % (W - 100)),
          70 + i * 6,
          i % 4,
          i % 2 ? 1 : -1,
          i % 5,
        ),
      );
      await new Promise((r) => setTimeout(r, 800));
      const deltas = [];
      let last = await new Promise(requestAnimationFrame);
      while (deltas.length < 240) {
        const now = await new Promise(requestAnimationFrame);
        deltas.push(now - last);
        last = now;
      }
      const sum = deltas.reduce((a, b) => a + b);
      deltas.sort((a, b) => a - b);
      return {
        fps: 240000 / sum,
        p95: deltas[228],
        over25: deltas.filter((v) => v > 25).length,
        balls: balls.length,
      };
    }),
  );
  await p.evaluate(async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
  });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(150);
  console.log(
    await p.evaluate(() => ({
      narrow: [canvas.width, canvas.height],
      controls: document.querySelector(".controls").getBoundingClientRect()
        .height,
    })),
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
