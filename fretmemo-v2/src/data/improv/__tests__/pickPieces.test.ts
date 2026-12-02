import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PICK_PIECES } from "../pickPieces";
import { pieceSound } from "@/lib/improv/pickPattern";

/**
 * Approved repertoire (fingerstyle plan section 3, owner list 2026-11-23,
 * round 6). The id set is the plan, not the data file.
 */
const EXPECTED_IDS = [
    "ode-to-joy",
    "amazing-grace",
    "scarborough-fair",
    "carulli-andantino-g",
    "tarrega-estudio-em",
    "aguado-estudio-am",
    "oh-susanna",
    "wildwood-flower",
];

/** Titles the plan forbids. Joined so this file does not itself contain them. */
const FORBIDDEN = [
    ["Freight", "Train"].join(" "),
    ["Dust", "in", "the", "Wind"].join(" "),
    ["Windy", "and", "Warm"].join(" "),
];

function walkSource(dir: string): string[] {
    const files: string[] = [];
    for (const entry of readdirSync(dir)) {
        const full = path.join(dir, entry);
        if (statSync(full).isDirectory()) {
            files.push(...walkSource(full));
            continue;
        }
        if (/\.(ts|tsx|json|md|mjs|js)$/.test(entry)) files.push(full);
    }
    return files;
}

describe("PickPiece repertoire (fingerstyle plan, phase 6)", () => {
    const pieces = Object.values(PICK_PIECES);

    it("is exactly the eight approved titles", () => {
        expect(Object.keys(PICK_PIECES).sort()).toEqual([...EXPECTED_IDS].sort());
        for (const id of EXPECTED_IDS) {
            expect(PICK_PIECES[id]?.id, id).toBe(id);
        }
    });

    it("gives every bar exactly stepsPerBar steps", () => {
        expect(pieces.length).toBe(EXPECTED_IDS.length);
        for (const piece of pieces) {
            expect(piece.bars.length, piece.id).toBeGreaterThan(0);
            expect(piece.stepsPerBar, piece.id).toBeGreaterThan(0);
            for (let index = 0; index < piece.bars.length; index += 1) {
                expect(piece.bars[index]?.length, `${piece.id} bar ${index + 1}`).toBe(piece.stepsPerBar);
            }
        }
    });

    it("keeps every fret an integer 0–12 and every string in 1–6", () => {
        for (const piece of pieces) {
            piece.bars.forEach((bar, barIndex) => {
                bar.forEach((step, stepIndex) => {
                    for (const [finger, string, fret] of step ?? []) {
                        const at = `${piece.id} bar ${barIndex + 1} step ${stepIndex + 1}`;
                        expect(["p", "i", "m", "a"], at).toContain(finger);
                        expect(Number.isInteger(string), at).toBe(true);
                        expect(string, at).toBeGreaterThanOrEqual(1);
                        expect(string, at).toBeLessThanOrEqual(6);
                        expect(Number.isInteger(fret), at).toBe(true);
                        expect(fret, at).toBeGreaterThanOrEqual(0);
                        expect(fret, at).toBeLessThanOrEqual(12);
                    }
                });
            });
        }
    });

    it("names a non-empty source on every piece", () => {
        for (const piece of pieces) {
            expect(piece.source.trim().length, piece.id).toBeGreaterThan(0);
        }
    });

    it("turns a piece into SoundSteps: one slot per step, a pinch shares a slot, a ring stays silent", () => {
        for (const piece of pieces) {
            const steps = pieceSound(piece, 0.25);
            const expected = piece.bars.length * piece.stepsPerBar;
            expect(steps, piece.id).toHaveLength(expected);
            steps.forEach((step, index) => {
                expect(step.seconds, `${piece.id} step ${index}`).toBe(0.25);
                const plucks = piece.bars[Math.floor(index / piece.stepsPerBar)]?.[index % piece.stepsPerBar];
                if (plucks === null || plucks === undefined) {
                    expect(step.midis, `${piece.id} step ${index}`).toEqual([]);
                    return;
                }
                expect([...step.midis], `${piece.id} step ${index}`).toEqual([...step.midis].sort((a, b) => a - b));
                expect(step.midis.length, `${piece.id} step ${index}`).toBe(plucks.length);
            });
        }
    });

    it("does not name a forbidden copyrighted title anywhere under src or locales", () => {
        const roots = [path.resolve(process.cwd(), "src")];
        const locales = path.resolve(process.cwd(), "locales");
        try {
            if (statSync(locales).isDirectory()) roots.push(locales);
        } catch {
            // Locales live under src in this app; a top-level locales directory is optional.
        }
        const hits: string[] = [];
        for (const root of roots) {
            for (const file of walkSource(root)) {
                const text = readFileSync(file, "utf8");
                for (const title of FORBIDDEN) {
                    if (text.includes(title)) hits.push(`${path.relative(process.cwd(), file)}: ${title}`);
                }
            }
        }
        expect(hits).toEqual([]);
    });
});
