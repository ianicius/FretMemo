/**
 * Fingerstyle plan, phase 1: the open-chord library of the pattern-drill
 * engine. Each chord is one playable open shape plus the bass-string order
 * that alternating-thumb (Travis) patterns cycle through. The order follows
 * the family of the root's string, for every chord of the library: root on
 * string 6 → 6-4-5-4, root on string 5 → 5-4-5-4, root on string 4 →
 * 4-3-4-3. The orders use strings the shape plays (fretted or open), because the plan section
 * 3 variants 5-4-6-4 / 4-3-5-3 name strings those shapes mute, and a bass
 * role on a muted string would drop out of resolution. Data only — resolving
 * patterns against chords lives in lib/improv/pickPattern.ts, guarded by
 * pickData.test.ts.
 */

/** An open chord shape with its alternating-bass string order. */
export interface PickChord {
    /** Chord symbol as used by tonal and the curriculum ("C", "Am", "G7"). */
    symbol: string;
    /** Fret on each string, string 6 first (-1 = the string is not played). */
    frets: [number, number, number, number, number, number];
    /** Bass strings (1–6) the thumb cycles through, in playing order. */
    bass: number[];
}

export const PICK_CHORDS: Record<string, PickChord> = {
    // Grid comments show the shape as frets on strings 6→1, x = muted.
    C: { symbol: "C", frets: [-1, 3, 2, 0, 1, 0], bass: [5, 4, 5, 4] }, // x32010
    G: { symbol: "G", frets: [3, 2, 0, 0, 0, 3], bass: [6, 4, 5, 4] }, // 320003
    D: { symbol: "D", frets: [-1, -1, 0, 2, 3, 2], bass: [4, 3, 4, 3] }, // xx0232
    A: { symbol: "A", frets: [-1, 0, 2, 2, 2, 0], bass: [5, 4, 5, 4] }, // x02220
    E: { symbol: "E", frets: [0, 2, 2, 1, 0, 0], bass: [6, 4, 5, 4] }, // 022100
    Am: { symbol: "Am", frets: [-1, 0, 2, 2, 1, 0], bass: [5, 4, 5, 4] }, // x02210
    Em: { symbol: "Em", frets: [0, 2, 2, 0, 0, 0], bass: [6, 4, 5, 4] }, // 022000
    Dm: { symbol: "Dm", frets: [-1, -1, 0, 2, 3, 1], bass: [4, 3, 4, 3] }, // xx0231
    // F without a barre: only strings 4–1 fretted, bass kept on 4 and 3.
    F: { symbol: "F", frets: [-1, -1, 3, 2, 1, 1], bass: [4, 3, 4, 3] }, // xx3211
    G7: { symbol: "G7", frets: [3, 2, 0, 0, 0, 1], bass: [6, 4, 5, 4] }, // 320001
    C7: { symbol: "C7", frets: [-1, 3, 2, 3, 1, 0], bass: [5, 4, 5, 4] }, // x32310
    D7: { symbol: "D7", frets: [-1, -1, 0, 2, 1, 2], bass: [4, 3, 4, 3] }, // xx0212
    E7: { symbol: "E7", frets: [0, 2, 0, 1, 0, 0], bass: [6, 4, 5, 4] }, // 020100
    A7: { symbol: "A7", frets: [-1, 0, 2, 0, 2, 0], bass: [5, 4, 5, 4] }, // x02020
    B7: { symbol: "B7", frets: [-1, 2, 1, 2, 0, 2], bass: [5, 4, 5, 4] }, // x21202
};

/** The chord shape for a symbol of the library; undefined outside it. */
export function pickChord(symbol: string): PickChord | undefined {
    return PICK_CHORDS[symbol];
}
