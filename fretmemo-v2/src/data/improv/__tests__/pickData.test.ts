import { describe, expect, it } from "vitest";
import { Chord, Note } from "tonal";
import { PICK_CHORDS, pickChord, type PickChord } from "../pickChords";
import { PICK_PATTERNS, type PickString } from "../pickPatterns";
import { openStringMidi, resolvePattern } from "@/lib/improv/pickPattern";

const CHORDS = Object.values(PICK_CHORDS);
const PATTERNS = Object.values(PICK_PATTERNS);

// Pattern/chord/step triples accepted to break the i-m-a string order —
// EMPTY while every pattern keeps the natural order (plan section 6 allows
// patterns "marked as an exception" to cross).
const CROSSING_EXCEPTIONS: string[] = [];

/** String a pluck sounds on: 1–6 directly, or a bass role through the chord's bass order. */
const pluckString = (string: PickString, chord: PickChord): number | undefined =>
    typeof string === "number" ? string : chord.bass[Number(string.slice(1)) - 1];

describe("fingerstyle plan, phase 1: chord library", () => {
    it("lists exactly the 15 plan chords and looks them up by symbol", () => {
        expect(Object.keys(PICK_CHORDS).sort()).toEqual(
            ["A", "A7", "Am", "B7", "C", "C7", "D", "D7", "Dm", "E", "E7", "Em", "F", "G", "G7"]);
        for (const chord of CHORDS) expect(pickChord(chord.symbol), chord.symbol).toBe(chord);
        expect(pickChord("F#m7")).toBeUndefined();
    });

    it("spells every sounded note as a chord member per tonal, with the root on the first bass string", () => {
        for (const chord of CHORDS) {
            const parsed = Chord.get(chord.symbol);
            expect(parsed.empty, chord.symbol).toBe(false);
            const members = new Set(parsed.notes.map((note) => Note.chroma(note)));
            for (const [index, fret] of chord.frets.entries()) {
                const string = 6 - index;
                if (fret < 0) continue;
                // Pitch classes only, so enharmonic spellings match.
                expect(members.has((openStringMidi(string) + fret) % 12), `${chord.symbol} string ${string} fret ${fret}`).toBe(true);
            }
            const bass = chord.bass[0] as number;
            const bassFret = chord.frets[6 - bass];
            expect(bassFret, `${chord.symbol} first bass string`).toBeGreaterThanOrEqual(0);
            expect((openStringMidi(bass) + bassFret) % 12, `${chord.symbol} first bass note`).toBe(Note.chroma(parsed.tonic as string));
        }
    });

    it("keeps frets within the board and bass orders short and playable", () => {
        for (const chord of CHORDS) {
            for (const fret of chord.frets) {
                expect(fret === -1 || (fret >= 0 && fret <= 12), `${chord.symbol} fret ${fret}`).toBe(true);
            }
            expect(chord.bass.length, chord.symbol).toBeLessThanOrEqual(4);
            for (const string of chord.bass) {
                expect(string, `${chord.symbol} bass string`).toBeGreaterThanOrEqual(1);
                expect(string, `${chord.symbol} bass string`).toBeLessThanOrEqual(6);
                // Every bass entry must name a string the shape plays
                // (fretted or open) — a muted bass entry would make resolvePattern
                // drop that beat silently.
                expect(chord.frets[6 - string], `${chord.symbol} bass string ${string}`).toBeGreaterThanOrEqual(0);
            }
        }
    });

    it("uses alternating-bass orders kept on strings the shape plays", () => {
        // Plan section 3's 5-4-6-4 and 4-3-5-3 name strings those shapes mute
        // (string 6 on the A shapes, string 5 on the D shapes) — the thumb's
        // third beat would drop out of resolution. The library keeps the
        // two-string alternation on strings the shape plays (fretted or open),
        // the way F, C7 and B7 already do: root on string 6 → 6-4-5-4; on
        // string 5 → 5-4-5-4; on string 4 → 4-3-4-3.
        for (const symbol of ["E", "G", "Em", "G7", "E7"]) expect(PICK_CHORDS[symbol].bass, symbol).toEqual([6, 4, 5, 4]);
        for (const symbol of ["A", "A7", "Am", "C", "C7", "B7"]) expect(PICK_CHORDS[symbol].bass, symbol).toEqual([5, 4, 5, 4]);
        for (const symbol of ["D", "Dm", "D7", "F"]) expect(PICK_CHORDS[symbol].bass, symbol).toEqual([4, 3, 4, 3]);
    });

    it("gives every chord the family order of its root's string, each entry a played chord tone", () => {
        // Plan section 3 groups the orders by the string of the root, with no
        // exception: root on string 6 → 6-4-5-4, on string 5 → 5-4-5-4, on
        // string 4 → 4-3-4-3. The first bass entry is the string that sounds
        // the root, and every entry names a string the shape plays that
        // sounds a chord tone per tonal.
        const FAMILY: Record<number, number[]> = { 6: [6, 4, 5, 4], 5: [5, 4, 5, 4], 4: [4, 3, 4, 3] };
        for (const chord of CHORDS) {
            const parsed = Chord.get(chord.symbol);
            expect(parsed.empty, chord.symbol).toBe(false);
            // Pitch classes only, so enharmonic spellings match.
            const tones = new Set(parsed.notes.map((note) => Note.chroma(note)));
            const sounds = (string: number): number => (openStringMidi(string) + chord.frets[6 - string]) % 12;
            const first = chord.bass[0] as number;
            expect(chord.frets[6 - first], `${chord.symbol} first bass string`).toBeGreaterThanOrEqual(0);
            expect(sounds(first), `${chord.symbol} first bass note`).toBe(Note.chroma(parsed.tonic as string));
            expect(chord.bass, `${chord.symbol} bass order`).toEqual(FAMILY[first]);
            for (const string of chord.bass) {
                expect(chord.frets[6 - string], `${chord.symbol} bass string ${string}`).toBeGreaterThanOrEqual(0);
                expect(tones.has(sounds(string)), `${chord.symbol} bass string ${string}`).toBe(true);
            }
        }
    });
});

describe("fingerstyle plan, phase 1: pattern registry", () => {
    it("has the 16 plan patterns, each keyed by its own id", () => {
        expect(Object.keys(PICK_PATTERNS).sort()).toEqual([
            "alt-bass-quarters", "block-chord", "im-eighths", "im-eighths-s2", "open-pima", "pami-down", "pim-34",
            "pima-up", "pimami-68", "pinch-beat1", "pinch-beat13", "pinch-pa", "thumb-quarters",
            "travis-inside-out", "travis-outside-in", "travis-outside-in-pinch",
        ]);
        for (const [id, pattern] of Object.entries(PICK_PATTERNS)) expect(pattern.id, id).toBe(id);
    });

    it("writes each plan pattern's finger/string steps exactly", () => {
        expect(PICK_PATTERNS["open-pima"].steps).toEqual([[["p", 6]], [["i", 3]], [["m", 2]], [["a", 1]]]);
        expect(PICK_PATTERNS["thumb-quarters"].steps).toEqual([[["p", "B1"]], [["p", "B1"]], [["p", "B1"]], [["p", "B1"]]]);
        expect(PICK_PATTERNS["pima-up"].steps).toEqual([[["p", "B1"]], [["i", 3]], [["m", 2]], [["a", 1]]]);
        expect(PICK_PATTERNS["pami-down"].steps).toEqual([[["p", "B1"]], [["a", 1]], [["m", 2]], [["i", 3]]]);
        expect(PICK_PATTERNS["pimami-68"].steps).toEqual([[["p", "B1"]], [["i", 3]], [["m", 2]], [["a", 1]], [["m", 2]], [["i", 3]]]);
        expect(PICK_PATTERNS["pim-34"].steps).toEqual([[["p", "B1"]], [["i", 3]], [["m", 2]]]);
        expect(PICK_PATTERNS["block-chord"].steps).toEqual([[["p", "B1"], ["i", 3], ["m", 2], ["a", 1]], null, null, null]);
        expect(PICK_PATTERNS["pinch-pa"].steps).toEqual([[["p", "B1"], ["a", 1]], [["i", 3]], [["m", 2]], [["i", 3]]]);
        // Module 7 (plan row: i-m in eighths on one string, thumb bass once per bar): a p+i pinch on the first eighth, then m i m i m i m.
        expect(PICK_PATTERNS["im-eighths"].steps).toEqual(
            [[["p", "B1"], ["i", 1]], [["m", 1]], [["i", 1]], [["m", 1]], [["i", 1]], [["m", 1]], [["i", 1]], [["m", 1]]]);
        expect(PICK_PATTERNS["im-eighths-s2"].steps).toEqual(
            [[["p", "B1"], ["i", 2]], [["m", 2]], [["i", 2]], [["m", 2]], [["i", 2]], [["m", 2]], [["i", 2]], [["m", 2]]]);
        expect(PICK_PATTERNS["alt-bass-quarters"].steps).toEqual([[["p", "B1"]], [["p", "B2"]], [["p", "B3"]], [["p", "B4"]]]);
        expect(PICK_PATTERNS["pinch-beat1"].steps).toEqual([[["p", "B1"], ["a", 1]], [["p", "B2"]], [["p", "B3"]], [["p", "B4"]]]);
        expect(PICK_PATTERNS["pinch-beat13"].steps).toEqual([[["p", "B1"], ["a", 1]], [["p", "B2"]], [["p", "B3"], ["a", 1]], [["p", "B4"]]]);
        expect(PICK_PATTERNS["travis-outside-in"].steps).toEqual(
            [[["p", "B1"]], [["i", 2]], [["p", "B2"]], [["m", 1]], [["p", "B3"]], [["i", 2]], [["p", "B4"]], [["m", 1]]]);
        expect(PICK_PATTERNS["travis-inside-out"].steps).toEqual(
            [[["p", "B1"]], [["m", 1]], [["p", "B2"]], [["i", 2]], [["p", "B3"]], [["m", 1]], [["p", "B4"]], [["i", 2]]]);
        expect(PICK_PATTERNS["travis-outside-in-pinch"].steps).toEqual(
            [[["p", "B1"], ["a", 1]], [["i", 2]], [["p", "B2"]], [["m", 1]], [["p", "B3"]], [["i", 2]], [["p", "B4"]], [["m", 1]]]);
    });

    // Steps per bar: meter [beats, 4] fills one bar with `beats` quarter steps
    // or 2×beats eighth steps; meter [beats, 8] takes `beats` steps — the six
    // eighths of one 6/8 bar.
    const stepBudget = (meter: [number, 4 | 8]): number[] => (meter[1] === 8 ? [meter[0]] : [meter[0], 2 * meter[0]]);

    it("fills exactly one bar: the step count matches the meter", () => {
        for (const pattern of PATTERNS) {
            expect(stepBudget(pattern.meter), `${pattern.id} meter ${pattern.meter.join("/")}`).toContain(pattern.steps.length);
        }
    });

    it("never plays one finger on two strings in a step, and keeps the thumb on the bass", () => {
        for (const pattern of PATTERNS) {
            for (const [index, plucks] of pattern.steps.entries()) {
                const fingers = (plucks ?? []).map(([finger]) => finger);
                expect(new Set(fingers).size, `${pattern.id} step ${index}`).toBe(fingers.length);
                for (const [finger, string] of plucks ?? []) {
                    if (finger !== "p") continue;
                    const onBass = typeof string === "string" || (string >= 4 && string <= 6);
                    expect(onBass, `${pattern.id} step ${index}: thumb on ${string}`).toBe(true);
                }
            }
        }
    });
});

describe("every pattern against every chord", () => {
    it("resolves without ever targeting a muted string", () => {
        // resolvePattern leaves out plucks whose string the shape mutes (-1);
        // across all 225 pairings no event may carry one, and every pattern
        // must keep at least one playable event on every chord.
        for (const pattern of PATTERNS) {
            for (const chord of CHORDS) {
                const events = resolvePattern(pattern, chord);
                expect(events.length, `${pattern.id} / ${chord.symbol}`).toBeGreaterThan(0);
                for (const event of events) {
                    expect(event.fret, `${pattern.id} / ${chord.symbol} step ${event.step}`).toBeGreaterThanOrEqual(0);
                }
            }
        }
    });

    it("plays module 8's alt-bass-quarters with one event per beat on every chord", () => {
        // Every bass entry is a string the shape plays (fretted or open; chord
        // test above), so the gating pattern of module 8 never goes silent:
        // all four thumb beats resolve, exactly one event per step.
        for (const chord of CHORDS) {
            if (chord.bass.length !== 4) continue;
            const events = resolvePattern(PICK_PATTERNS["alt-bass-quarters"], chord);
            expect(events.map((event) => event.step), `${chord.symbol} beats`).toEqual([0, 1, 2, 3]);
        }
    });

    it("maps bass roles onto the chord's alternating bass strings", () => {
        for (const pattern of PATTERNS) {
            for (const chord of CHORDS) {
                for (const plucks of pattern.steps) {
                    for (const [, string] of plucks ?? []) {
                        if (typeof string !== "string") continue;
                        // Every role used by a pattern must exist in the chord's bass order (1–6).
                        expect(pluckString(string, chord), `${pattern.id} / ${chord.symbol} ${string}`)
                            .toBeGreaterThanOrEqual(1);
                        expect(pluckString(string, chord), `${pattern.id} / ${chord.symbol} ${string}`)
                            .toBeLessThanOrEqual(6);
                    }
                }
            }
        }
    });

    it("keeps i, m and a uncrossed within each step", () => {
        // The fingers sit on the strings in the order i → m → a (a higher
        // string number is a lower pitch); equality is two fingers sharing
        // one string and is allowed. Thumb plucks are exempt.
        for (const pattern of PATTERNS) {
            for (const chord of CHORDS) {
                for (const [index, plucks] of pattern.steps.entries()) {
                    const key = `${pattern.id}/${chord.symbol}/${index}`;
                    if (CROSSING_EXCEPTIONS.includes(key)) continue;
                    const stringOf = new Map<string, number>();
                    for (const [finger, string] of plucks ?? []) {
                        if (finger === "p") continue;
                        const resolved = pluckString(string, chord);
                        if (resolved !== undefined) stringOf.set(finger, resolved);
                    }
                    for (const [outer, inner] of [["i", "m"], ["m", "a"]] as const) {
                        const outerString = stringOf.get(outer);
                        const innerString = stringOf.get(inner);
                        if (outerString === undefined || innerString === undefined) continue;
                        expect(outerString, `${key}: ${outer} below ${inner}`).toBeGreaterThanOrEqual(innerString);
                    }
                }
            }
        }
    });
});
