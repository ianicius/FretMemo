import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import routeManifest from "../../app-route-entrypoints.json" with { type: "json" };
import { legacyImprovRedirect } from "../../src/data/improv/legacyImprovRedirect.ts";
import {
  SPA_PRECACHE_GLOB_PATTERNS,
  createSpaNavigationFallbackAllowlist,
} from "../spa-navigation-policy.ts";

function isAllowedNavigation(pathnameAndSearch) {
  return createSpaNavigationFallbackAllowlist().some((pattern) => pattern.test(pathnameAndSearch));
}

describe("SPA navigation fallback policy", () => {
  it("keeps production on readable BrowserRouter URLs", () => {
    const productionEnvironment = readFileSync(
      resolve(process.cwd(), ".env.production"),
      "utf8",
    );
    expect(productionEnvironment).toMatch(/^VITE_USE_HASH_ROUTER=false$/m);
  });

  it("precaches only deployed application bundles and the root shell", () => {
    expect(SPA_PRECACHE_GLOB_PATTERNS).toEqual([
      "assets/**/*.{js,css}",
      "font/bravura/*.woff2",
      "index.html",
    ]);
  });

  it("allows only the root and 136 manifest routes with optional trailing slashes", () => {
    expect(routeManifest.routes).toHaveLength(136);
    expect(isAllowedNavigation("/")).toBe(true);

    for (const route of routeManifest.routes) {
      expect(isAllowedNavigation(route)).toBe(true);
      expect(isAllowedNavigation(`${route}/`)).toBe(true);
      expect(isAllowedNavigation(`${route}?source=pwa`)).toBe(true);
    }
  });

  it("redirects /improv/blues to /learn/blues and /improv/fs-hand to /learn/fingerstyle/fs-hand, and neither old URL stays a 200 page", () => {
    expect(legacyImprovRedirect("/improv/blues")).toBe("/learn/blues");
    expect(legacyImprovRedirect("/improv/fs-hand")).toBe("/learn/fingerstyle/fs-hand");
    expect(routeManifest.routes.includes("/improv/blues")).toBe(false);
    expect(routeManifest.routes.includes("/improv/fs-hand")).toBe(false);
    expect(routeManifest.routes.includes("/learn/blues")).toBe(true);
    expect(routeManifest.routes.includes("/learn/fingerstyle/fs-hand")).toBe(true);
    expect(isAllowedNavigation("/improv/blues")).toBe(false);
    expect(isAllowedNavigation("/improv/fs-hand")).toBe(false);
    expect(isAllowedNavigation("/learn/blues")).toBe(true);
    expect(isAllowedNavigation("/learn/fingerstyle/fs-hand")).toBe(true);
  });

  for (const route of [
    "/unknown",
    "/unknown/",
    "/train/unknown",
    "/scores/unknown",
    "/blog",
    "/blog/",
    "/blog.html",
    "/faq",
    "/faq.html",
    "/v1",
    "/v1/tool",
    "/v2",
    "/v2/tool",
  ]) {
    it(`lets non-application navigation ${route} fall through to the network`, () => {
      expect(isAllowedNavigation(route)).toBe(false);
    });
  }
});
