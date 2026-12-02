import { afterEach, describe, expect, it } from "vitest";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";

import routeManifest from "../../app-route-entrypoints.json" with { type: "json" };
import { legacyImprovRedirect } from "../../src/data/improv/legacyImprovRedirect.ts";
import { generateSpaEntrypoints, validateSpaRoute } from "../generate-spa-entrypoints.mjs";

const temporaryDirectories = [];

afterEach(async () => {
  await Promise.all(temporaryDirectories.splice(0).map((path) => rm(path, { recursive: true, force: true })));
});

async function createOutputDirectory() {
  const path = await mkdtemp(join(tmpdir(), "fretmemo-entrypoints-"));
  temporaryDirectories.push(path);
  await writeFile(join(path, "index.html"), "<html><body>FretMemo shell</body></html>", "utf8");
  return path;
}

describe("generateSpaEntrypoints", () => {
  it("creates an identical application shell for every manifest route and keeps the list at 136", async () => {
    const outDir = await createOutputDirectory();
    const generated = await generateSpaEntrypoints({ outDir });

    expect(routeManifest.routes).toHaveLength(136);
    expect(generated).toHaveLength(routeManifest.routes.length);
    expect(routeManifest.routes.includes("/learn/rhythm")).toBe(true);
    expect(routeManifest.routes.includes("/learn/rhythm/rh-folk")).toBe(true);
    expect(routeManifest.routes.includes("/learn/session")).toBe(true);
    expect(routeManifest.routes.includes("/rhythm/rhythm-reading")).toBe(true);
    expect(routeManifest.routes.includes("/improv")).toBe(false);
    expect(routeManifest.routes.includes("/improv/blues")).toBe(false);
    expect(routeManifest.routes.includes("/improv/fs-hand")).toBe(false);
    for (const route of routeManifest.routes) {
      expect(await readFile(join(outDir, route.slice(1), "index.html"), "utf8")).toBe(
        "<html><body>FretMemo shell</body></html>",
      );
    }
  });

  it("redirects /improv/blues to /learn/blues and /improv/fs-hand to /learn/fingerstyle/fs-hand, and neither old URL is a page", () => {
    expect(legacyImprovRedirect("/improv/blues")).toBe("/learn/blues");
    expect(legacyImprovRedirect("/improv/fs-hand")).toBe("/learn/fingerstyle/fs-hand");
    expect(legacyImprovRedirect("/improv")).toBe("/learn/improv");
    expect(legacyImprovRedirect("/improv/session")).toBe("/learn/session");
    expect(legacyImprovRedirect("/improv/fingerstyle")).toBe("/learn/fingerstyle");
    expect(routeManifest.routes.includes("/improv/blues")).toBe(false);
    expect(routeManifest.routes.includes("/improv/fs-hand")).toBe(false);
    expect(routeManifest.routes.includes(legacyImprovRedirect("/improv/blues"))).toBe(true);
    expect(routeManifest.routes.includes(legacyImprovRedirect("/improv/fs-hand"))).toBe(true);
    for (const [from, to] of Object.entries(routeManifest.redirects)) {
      expect(legacyImprovRedirect(from)).toBe(to);
      expect(routeManifest.routes.includes(from)).toBe(false);
      expect(routeManifest.routes.includes(to)).toBe(true);
    }
  });

  it("does not change excluded static surfaces", async () => {
    const outDir = await createOutputDirectory();
    for (const directory of ["blog", "v1", "v2"]) {
      await mkdir(join(outDir, directory), { recursive: true });
      await writeFile(join(outDir, directory, "index.html"), `${directory}-sentinel`, "utf8");
    }
    await writeFile(join(outDir, "faq.html"), "faq-sentinel", "utf8");

    await generateSpaEntrypoints({ outDir });

    expect(await readFile(join(outDir, "blog", "index.html"), "utf8")).toBe("blog-sentinel");
    expect(await readFile(join(outDir, "v1", "index.html"), "utf8")).toBe("v1-sentinel");
    expect(await readFile(join(outDir, "v2", "index.html"), "utf8")).toBe("v2-sentinel");
    expect(await readFile(join(outDir, "faq.html"), "utf8")).toBe("faq-sentinel");
  });

  for (const route of ["../escape", "/../escape", "/blog", "/faq", "/v1/tool", "/v2/tool", "/blog\\tool", "/foo\\..\\v1"]) {
    it(`rejects unsafe or excluded route ${route}`, () => {
      expect(() => validateSpaRoute(route)).toThrow();
    });
  }

  for (const route of [
    "/BLOG", "/FAQ", "/V1", "/V2",
    "/blog.html", "/faq.html", "/v1.html", "/v2.html",
    "/blog.", "/faq.", "/v1.", "/v2.",
    "/BLOG.HTML", "/FAQ.HTML", "/V1.HTML", "/V2.HTML",
  ]) {
    it(`rejects excluded static file or Windows alias ${route}`, () => {
      expect(() => validateSpaRoute(route)).toThrow();
    });
  }
});
