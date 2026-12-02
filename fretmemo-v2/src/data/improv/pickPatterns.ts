/**
 * Fingerstyle plan, phase 1: right-hand picking patterns of the pattern-drill
 * engine. A pattern is one bar of finger/string slots written without a chord
 * — "B1"–"B4" stand for the chord's alternating-bass strings (PickChord.bass)
 * and resolve in lib/improv/pickPattern.ts. Pieces carry their own frets per
 * bar (PickPiece below; the eight pieces live in pickPieces.ts) and play through the same
 * engine; new patterns are added by data alone.
 */

/** Right-hand finger: thumb (p), index (i), middle (m), ring (a). */
export type PickFinger = "p" | "i" | "m" | "a";
/** String a pluck targets: 1–6 directly, or "B1"–"B4" = the next bass note from PickChord.bass. */
export type PickString = 1 | 2 | 3 | 4 | 5 | 6 | "B1" | "B2" | "B3" | "B4";
/** One pluck: which finger plays which string. */
export type Pluck = [finger: PickFinger, string: PickString];

export interface PickPattern {
    id: string;
    /** Meter as [beats, unit]: 4/4 = [4, 4], 3/4 = [3, 4], 6/8 = [6, 8]. */
    meter: [beats: number, unit: 4 | 8];
    /** One bar in steps; each step is the plucks struck together, or null = silence (the strings ring on). */
    steps: Array<Pluck[] | null>;
}

/** A piece: bars with their own frets instead of a chord; the same engine plays it. */
export interface PickPiece {
    id: string;
    meter: [number, 4 | 8];
    stepsPerBar: number;
    bars: Array<Array<Array<[finger: PickFinger, string: number, fret: number]> | null>>;
    source: string;                 // composer and opus, or "trad."
}

export const PICK_PATTERNS: Record<string, PickPattern> = {
    /** Module 1 (fs-hand): the four fingers on the open strings — the first p-i-m-a touch. */
    "open-pima": { id: "open-pima", meter: [4, 4], steps: [[["p", 6]], [["i", 3]], [["m", 2]], [["a", 1]]] },
    /** Module 2 (fs-thumb): the thumb alone, one bass note on every beat. */
    "thumb-quarters": { id: "thumb-quarters", meter: [4, 4], steps: [[["p", "B1"]], [["p", "B1"]], [["p", "B1"]], [["p", "B1"]]] },
    /** Module 3 (fs-arp-up): the arpeggio going up — thumb first, then i-m-a. */
    "pima-up": { id: "pima-up", meter: [4, 4], steps: [[["p", "B1"]], [["i", 3]], [["m", 2]], [["a", 1]]] },
    /** Module 3 (fs-arp-up): the same arpeggio coming down, a-m-i over the thumb. */
    "pami-down": { id: "pami-down", meter: [4, 4], steps: [[["p", "B1"]], [["a", 1]], [["m", 2]], [["i", 3]]] },
    /** Module 4 (fs-planting): the six eighths of one 6/8 bar, p-i-m-a-m-i. */
    "pimami-68": { id: "pimami-68", meter: [6, 8], steps: [[["p", "B1"]], [["i", 3]], [["m", 2]], [["a", 1]], [["m", 2]], [["i", 3]]] },
    /** Module 4 (fs-planting): the three quarters of one 3/4 bar, p-i-m. */
    "pim-34": { id: "pim-34", meter: [3, 4], steps: [[["p", "B1"]], [["i", 3]], [["m", 2]]] },
    /** Module 5 (fs-pinch): the whole chord struck together on beat 1, ringing through the bar. */
    "block-chord": { id: "block-chord", meter: [4, 4], steps: [[["p", "B1"], ["i", 3], ["m", 2], ["a", 1]], null, null, null] },
    /** Module 5 (fs-pinch): thumb and ring finger together on beat 1, then i-m-i. */
    "pinch-pa": { id: "pinch-pa", meter: [4, 4], steps: [[["p", "B1"], ["a", 1]], [["i", 3]], [["m", 2]], [["i", 3]]] },
    /** Module 7 (fs-im): one bar — a p+i pinch on the first eighth, then m i m i m i m on string 1; the thumb plays the bass once per bar. */
    "im-eighths": { id: "im-eighths", meter: [4, 4], steps: [[["p", "B1"], ["i", 1]], [["m", 1]], [["i", 1]], [["m", 1]], [["i", 1]], [["m", 1]], [["i", 1]], [["m", 1]]] },
    /** Module 7 (fs-im) extra: the same bar — p+i pinch, then m i m i m i m — with the fingers on string 2. */
    "im-eighths-s2": { id: "im-eighths-s2", meter: [4, 4], steps: [[["p", "B1"], ["i", 2]], [["m", 2]], [["i", 2]], [["m", 2]], [["i", 2]], [["m", 2]], [["i", 2]], [["m", 2]]] },
    /** Module 8 (fs-alt-bass): the thumb alone, cycling the chord's bass strings in quarters. */
    "alt-bass-quarters": { id: "alt-bass-quarters", meter: [4, 4], steps: [[["p", "B1"]], [["p", "B2"]], [["p", "B3"]], [["p", "B4"]]] },
    /** Module 9 (fs-travis-pinch): alternating bass with a pinch (thumb + ring) on beat 1. */
    "pinch-beat1": { id: "pinch-beat1", meter: [4, 4], steps: [[["p", "B1"], ["a", 1]], [["p", "B2"]], [["p", "B3"]], [["p", "B4"]]] },
    /** Module 9 (fs-travis-pinch): alternating bass with pinches on beats 1 and 3. */
    "pinch-beat13": { id: "pinch-beat13", meter: [4, 4], steps: [[["p", "B1"], ["a", 1]], [["p", "B2"]], [["p", "B3"], ["a", 1]], [["p", "B4"]]] },
    /** Module 10 (fs-travis-sync): Travis "outside-in" — the fingers come in from string 2 to string 1. */
    "travis-outside-in": { id: "travis-outside-in", meter: [4, 4], steps: [[["p", "B1"]], [["i", 2]], [["p", "B2"]], [["m", 1]], [["p", "B3"]], [["i", 2]], [["p", "B4"]], [["m", 1]]] },
    /** Module 10 (fs-travis-sync): Travis "inside-out" — the fingers start on string 1 and reach out. */
    "travis-inside-out": { id: "travis-inside-out", meter: [4, 4], steps: [[["p", "B1"]], [["m", 1]], [["p", "B2"]], [["i", 2]], [["p", "B3"]], [["m", 1]], [["p", "B4"]], [["i", 2]]] },
    /** Module 11 (fs-travis-changes): outside-in through chord changes, with the pinch on beat 1. */
    "travis-outside-in-pinch": { id: "travis-outside-in-pinch", meter: [4, 4], steps: [[["p", "B1"], ["a", 1]], [["i", 2]], [["p", "B2"]], [["m", 1]], [["p", "B3"]], [["i", 2]], [["p", "B4"]], [["m", 1]]] },
};
