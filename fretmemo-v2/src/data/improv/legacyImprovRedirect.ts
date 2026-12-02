import manifest from "../../../app-route-entrypoints.json" with { type: "json" };

const redirects: Record<string, string> = manifest.redirects;

/** Old `/improv` address, or null when the path is not one. Unknown ids go to the improv map. */
export function legacyImprovRedirect(pathname: string): string | null {
    const raw = String(pathname ?? "").split("?")[0].split("#")[0];
    const path = raw.replace(/\/+$/, "") || "/";
    if (path !== "/improv" && !path.startsWith("/improv/")) return null;
    const target = redirects[path];
    return target ?? "/learn/improv";
}
