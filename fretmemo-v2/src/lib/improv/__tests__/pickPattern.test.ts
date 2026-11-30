import { describe, expect, it } from "vitest";
import { PICK_CHORDS } from "@/data/improv/pickChords";
import { PICK_PATTERNS } from "@/data/improv/pickPatterns";
import { openStringMidi, patternSound, resolvePattern } from "../pickPattern";

const CHORDS = Object.values(PICK_CHORDS);
const PATTERNS = Object.values(PICK_PATTERNS);

describe("resolvePattern", () => {
    it("maps bass roles onto the chord's alternating bass strings", () => {
        // Am x02210 with bass 5-4-5-4 (the plan's 5-4-6-4 names string 6, which
        // the shape mutes): pima-up opens on string 5, then 3-2-1.
        expect(resolvePattern(PICK_PATTERNS["pima-up"], PICK_CHORDS.Am).map((event) => event.string)).toEqual([5, 3, 2, 1]);
        expect(resolvePattern(PICK_PATTERNS["pima-up"], PICK_CHORDS.Am)[0]).toEqual({ step: 0, string: 5, fret: 0, midi: 45, finger: "p" });
        expect(resolvePattern(PICK_PATTERNS["alt-bass-quarters"], PICK_CHORDS.C).map((event) => event.string)).toEqual([5, 4, 5, 4]);
        // Module 7 on G (bass 6-4-5-4): the thumb's single bass note of the bar lands on string 6.
        expect(resolvePattern(PICK_PATTERNS["im-eighths"], PICK_CHORDS.G).map((event) => event.string)).toEqual([6, 1, 1, 1, 1, 1, 1, 1, 1]);
        expect(resolvePattern(PICK_PATTERNS["im-eighths-s2"], PICK_CHORDS.G).map((event) => event.string)).toEqual([6, 2, 2, 2, 2, 2, 2, 2, 2]);
    });

    it("resolves module 7's bar in full: a p+i pinch on the first eighth, then m i m i m i m, the thumb once", () => {
        // Plan row 7 — i-m in eighths on one string over a thumb bass once per
        // bar, on string 1 (im-eighths) and on string 2 (im-eighths-s2).
        const bar = (patternId: string, string: number) => {
            const events = resolvePattern(PICK_PATTERNS[patternId], PICK_CHORDS.G);
            expect(events.map((event) => event.step), patternId).toEqual([0, 0, 1, 2, 3, 4, 5, 6, 7]);
            expect(events.map((event) => event.finger), patternId).toEqual(["p", "i", "m", "i", "m", "i", "m", "i", "m"]);
            expect(events.map((event) => event.string), patternId).toEqual([6, string, string, string, string, string, string, string, string]);
        };
        bar("im-eighths", 1);
        bar("im-eighths-s2", 2);
    });

    it("never includes a string the chord shape mutes", () => {
        // C x32010 mutes string 6: open-pima loses only the thumb pluck.
        expect(resolvePattern(PICK_PATTERNS["open-pima"], PICK_CHORDS.C).map((event) => event.string)).toEqual([3, 2, 1]);
        // Bass roles never drop: on D (bass 4-3-4-3) all four thumb beats resolve.
        expect(resolvePattern(PICK_PATTERNS["alt-bass-quarters"], PICK_CHORDS.D).map((event) => event.string)).toEqual([4, 3, 4, 3]);
        for (const pattern of PATTERNS) {
            for (const chord of CHORDS) {
                for (const event of resolvePattern(pattern, chord)) {
                    expect(event.fret, `${pattern.id} / ${chord.symbol} step ${event.step}`).toBeGreaterThanOrEqual(0);
                }
            }
        }
    });

    it("sounds the open string plus the fret", () => {
        expect([1, 2, 3, 4, 5, 6].map(openStringMidi)).toEqual([64, 59, 55, 50, 45, 40]);
        const am = resolvePattern(PICK_PATTERNS["pima-up"], PICK_CHORDS.Am);
        expect(am[1]?.midi).toBe(openStringMidi(3) + 2); // string 3, fret 2 → A3
        expect(am[2]?.midi).toBe(60); // string 2 open B3 + fret 1 = C4
        const g = resolvePattern(PICK_PATTERNS["open-pima"], PICK_CHORDS.G);
        expect(g[0]?.midi).toBe(43); // string 6 open E2 + fret 3 = G2
    });

    it("is deterministic", () => {
        const first = resolvePattern(PICK_PATTERNS["travis-outside-in"], PICK_CHORDS.B7);
        expect(resolvePattern(PICK_PATTERNS["travis-outside-in"], PICK_CHORDS.B7)).toEqual(first);
    });
});

describe("patternSound", () => {
    it("returns one SoundStep per pattern step, each secondsPerStep long", () => {
        const steps = patternSound(PICK_PATTERNS["pima-up"], PICK_CHORDS.Am, 0.5);
        expect(steps).toHaveLength(PICK_PATTERNS["pima-up"].steps.length);
        for (const step of steps) expect(step.seconds).toBe(0.5);
    });

    it("groups the plucks of a step into one SoundStep, lowest pitch first", () => {
        // block-chord on Em: thumb on the open sixth string, then 3-2-1 all open.
        const steps = patternSound(PICK_PATTERNS["block-chord"], PICK_CHORDS.Em, 0.5);
        expect(steps[0]?.midis).toEqual([40, 55, 59, 64]);
        // Pinch on G: thumb (string 6, fret 3) together with the ring finger (string 1, fret 3).
        expect(patternSound(PICK_PATTERNS["pinch-beat1"], PICK_CHORDS.G, 0.5)[0]?.midis).toEqual([43, 67]);
    });

    it("turns a null step into a silent SoundStep, keeping its slot", () => {
        const steps = patternSound(PICK_PATTERNS["block-chord"], PICK_CHORDS.Em, 0.5);
        expect(steps.slice(1)).toEqual([{ midis: [], seconds: 0.5 }, { midis: [], seconds: 0.5 }, { midis: [], seconds: 0.5 }]);
        // Every bass entry is a string the shape plays (fretted or open), so
        // the thumb sounds on all four beats: B3 on D lands on string 4, open D3.
        expect(patternSound(PICK_PATTERNS["alt-bass-quarters"], PICK_CHORDS.D, 0.25)[2]).toEqual({ midis: [50], seconds: 0.25 });
    });
});
