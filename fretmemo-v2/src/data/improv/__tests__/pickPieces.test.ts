import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PICK_PIECES } from "../pickPieces";
import { openStringMidi, pieceSound } from "@/lib/improv/pickPattern";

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

/** Melody midi in order. A ring is skipped. A pinch keeps the string 1 or 2 pluck. */
function melodyMidis(id: string): number[] {
    const piece = PICK_PIECES[id];
    if (piece === undefined) throw new Error(`missing piece ${id}`);
    const midis: number[] = [];
    for (const bar of piece.bars) {
        for (const step of bar) {
            if (step === null) continue;
            for (const [, string, fret] of step) {
                if (string === 1 || string === 2) midis.push(openStringMidi(string) + fret);
            }
        }
    }
    return midis;
}

const SUSANNA_MELODY = [
    64, 67, 67, 69, 67, 64, 60, 62,
    64, 64, 62, 60, 62, 62, 62, 62,
    64, 67, 67, 69, 67, 64, 60, 62,
    64, 64, 62, 62, 60, 60, 60, 60,
    65, 65, 65, 65, 69, 69, 69, 69,
    67, 67, 64, 60, 62, 62, 62, 62,
    64, 67, 67, 69, 67, 64, 60, 62,
    64, 64, 62, 62, 60, 60, 60, 60,
];

const WILDWOOD_MELODY = [
    67, 67, 69, 72, 64, 64, 65, 64, 62, 62, 64, 62, 67, 67, 67, 67,
    67, 67, 69, 72, 64, 64, 65, 64, 62, 62, 64, 62, 67, 67, 67, 67,
    67, 72, 76, 76, 76, 74, 72, 72, 67, 67, 69, 69, 72, 69, 67, 67, 67, 67,
    64, 65, 67, 67, 69, 72, 64, 64, 65, 64, 62, 62, 64, 62, 67, 67, 67, 67,
];

const SCARBOROUGH_MELODY = [
    64, 64, 64,
    59, 59, 59,
    66, 67, 66,
    64, 64, 64,
    64, 59, 74,
    76, 76, 74,
    59, 73, 69,
    59, 59, 59,
    59, 59, 76,
    76, 76, 76,
    74, 74, 59,
    59, 69, 67,
    66, 62, 62,
    62, 62, 62,
    64, 64, 59,
    69, 69, 67,
    66, 64, 62,
    64, 64, 64,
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

    it("sounds Aguado bar 11 step 1 as C3", () => {
        const aguado = PICK_PIECES["aguado-estudio-am"];
        expect(aguado.bars[10][0]).toEqual([["p", 5, 3]]);
        expect(pieceSound(aguado, 0.25)[80].midis).toEqual([48]);
    });

    it("plays the Foster, Webster, and Scarborough melodies", () => {
        expect(melodyMidis("oh-susanna")).toEqual(SUSANNA_MELODY);
        expect(melodyMidis("wildwood-flower")).toEqual(WILDWOOD_MELODY);
        expect(melodyMidis("scarborough-fair")).toEqual(SCARBOROUGH_MELODY);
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
