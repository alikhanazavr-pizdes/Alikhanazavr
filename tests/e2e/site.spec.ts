import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";

const dir = mkdtempSync(path.join(tmpdir(), "kino-"));
const photo = path.join(dir, "frame.png");
const video = path.join(dir, "clip.webm");

test.beforeAll(async () => {
  await sharp({ create: { width: 2400, height: 1350, channels: 3, background: "#345" } }).png().toFile(photo);
  execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-f", "lavfi", "-i", "color=c=red:s=320x180:d=2", "-f", "lavfi", "-i", "color=c=blue:s=320x180:d=2",
    "-filter_complex", "[0][1]concat=n=2", "-c:v", "libvpx", video]);
});

const email = () => `u${Date.now()}${Math.floor(Math.random() * 1e6)}@example.com`;

async function signUp(page: Page) {
  await page.getByRole("button", { name: /Тіркеліңіз/ }).click();
  await page.getByLabel("Электрондық пошта").fill(email());
  await page.getByLabel("Құпиясөз").fill("correct-horse");
  await page.getByRole("button", { name: "Тіркелу", exact: true }).click();
}

async function analyse(page: Page, first = true) {
  await page.goto("/kk/new");
  await page.getByTestId("file").setInputFiles(photo);
  await page.getByRole("button", { name: "Талдауды бастау" }).click();
  if (first) await signUp(page);
}

const noSideScroll = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);

test("photo to plan, feedback, own kit, history, delete", async ({ page }) => {
  await analyse(page);
  await expect(page).toHaveURL(/\/kk\/analysis\//);
  await expect(page.getByRole("heading", { name: "Жарық қойылымы" }).first()).toBeVisible();
  await expect(page.getByAltText("Талданған кадр").first()).toBeVisible();
  await noSideScroll(page);

  // Diagram and table point at each other.
  const id = await page.locator("[data-lamp]").first().getAttribute("data-lamp");
  await page.locator("[data-lamp]").first().click();
  await expect(page.locator(`[data-row="${id}"] button`).first()).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: "Дұрыс" }).first().click();
  await expect(page.getByText("Рақмет, белгіленді.")).toHaveCount(1);

  for (const tab of ["Гафер ТЗ", "Промпт", "Дәлелдер", "Ұқсас тәсіл"]) {
    await page.getByRole("tab", { name: tab }).click();
    await expect(page.getByRole("tabpanel")).not.toBeEmpty();
    await noSideScroll(page);
  }
  const plan = page.url();

  await page.goto("/kk/settings");
  await page.getByLabel("Аты", { exact: true }).fill("Менің панелім");
  await page.getByRole("button", { name: "Қосу" }).click();
  await expect(page.getByText("Менің панелім")).toBeVisible();
  await noSideScroll(page);

  await page.goto(plan);
  await expect(page.getByText("Рақмет, белгіленді.")).toHaveCount(1);
  await page.getByRole("button", { name: "Менің жабдығыммен қайта есептеу" }).click();
  await expect(page.getByText("Жабдық жетпегендіктен")).toBeVisible();
  await expect(page.locator("[data-row]").filter({ hasText: "Менің панелім" })).toHaveCount(1);
  await page.getByRole("button", { name: "Бастапқы жоспарға қайту" }).click();
  await expect(page.getByText("Жабдық жетпегендіктен")).toHaveCount(0);

  await page.goto("/kk/history");
  await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(1);

  page.on("dialog", (d) => void d.accept());
  await page.goto("/kk/settings");
  await page.getByRole("button", { name: "Аккаунтты жою" }).click();
  await expect(page).toHaveURL(/\/kk$/);
  await page.goto(plan);
  await expect(page.getByRole("heading", { name: "Кіру" })).toBeVisible();
});

test("daily limit is explained", async ({ page }) => {
  await analyse(page);
  await expect(page).toHaveURL(/analysis/);
  await analyse(page, false);
  await expect(page).toHaveURL(/analysis/);
  await analyse(page, false);
  await expect(page.getByText("Бүгінгі талдау лимиті бітті")).toBeVisible();
});

test("another user cannot open an analysis", async ({ page, browser }) => {
  await analyse(page);
  await expect(page).toHaveURL(/analysis/);
  const id = page.url().split("/").pop();
  const other = await browser.newPage();
  await other.goto("/kk/login");
  await signUp(other);
  await expect(other).toHaveURL(/new/);
  expect((await other.request.get(`/api/analyses/${id}`)).status()).toBe(404);
  expect((await other.request.post(`/api/analyses/${id}/start`)).status()).toBe(404);
  await other.close();
});

test("wrong files are explained", async ({ page }) => {
  await page.goto("/ru/new");
  const fake = path.join(dir, "fake.jpg");
  writeFileSync(fake, "not a picture at all");
  await page.getByTestId("file").setInputFiles(fake);
  await expect(page.getByText("Этот тип файла не подходит")).toBeVisible();

  // The start of an MP4 without any video in it: what an unsupported codec looks like.
  const broken = path.join(dir, "broken.mp4");
  writeFileSync(broken, Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypisom"), Buffer.alloc(200)]));
  await page.getByTestId("file").setInputFiles(broken);
  await expect(page.getByText("Загрузите скриншот нужного кадра")).toBeVisible();
});

test("video is split into shots in the browser and never uploaded", async ({ page }) => {
  // The test browser cannot play H.264, so a VP8 clip is passed off as MP4 at the header
  // check. Decoding, seeking and shot detection run for real.
  await page.addInitScript(() => {
    const slice = Blob.prototype.slice;
    Blob.prototype.slice = function (a, b, c) {
      return b === 12 ? new Blob([new Uint8Array(4), "ftypisom"]) : slice.call(this, a, b, c);
    };
  });
  const sent: number[] = [];
  page.on("request", (r) => void sent.push(r.postDataBuffer()?.length ?? 0));
  await page.goto("/kk/new");
  await page.getByTestId("file").setInputFiles({ name: "clip.mp4", mimeType: "video/webm", buffer: readFileSync(video) });
  const frames = page.getByRole("main").locator("li button");
  await expect(frames).toHaveCount(2);
  await frames.nth(0).click();
  await frames.nth(1).click();
  await expect(frames.nth(0)).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByText("басқа планнан")).toBeVisible();
  await page.getByRole("slider").fill("3");
  await page.getByRole("button", { name: "Осы кадрды қосу" }).click();
  await expect(frames).toHaveCount(3);
  await expect(page.locator('li button[aria-pressed="true"]')).toHaveCount(2);
  await noSideScroll(page);
  expect(Math.max(0, ...sent)).toBeLessThan(1000);
});

test("example needs no login and prints on at most two pages", async ({ page }) => {
  for (const locale of ["kk", "ru"]) {
    await page.goto(`/${locale}/example`);
    await noSideScroll(page);
    const pdf = (await page.pdf({ format: "A4", preferCSSPageSize: true })).toString("latin1");
    expect(pdf.match(/\/Type\s*\/Page\b/g)!.length).toBeLessThanOrEqual(2);
  }
});

test("pages hold together on a phone and in both languages", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !m.text().includes("404")) errors.push(m.text()); });
  for (const url of ["/kk", "/ru", "/kk/login", "/ru/settings", "/ru/history", "/ru/no-such-page"]) {
    await page.goto(url);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await noSideScroll(page);
  }
  expect(errors).toEqual([]);
});
