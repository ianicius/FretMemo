/**
 * Fingerstyle plan, phase 6: the eight approved pieces for the pattern-drill
 * engine. Pitches of the three etudes are the written bars of the reference
 * scores (repeats stay folded). Folk settings are original arrangements
 * inside fret 12. Right-hand letters are not taken from a printed edition:
 * thumb on strings 6–4, i on 3, m on 2, a on 1. A later attack on the same
 * melody string, with no ring between, takes the other of i and m. A ring
 * starts that assignment again.
 */

import type { PickFinger, PickPiece } from "./pickPatterns";

type PieceStep = Array<[PickFinger, number, number]> | null;

function defaultFinger(string: number): PickFinger {
    if (string === 1) return "a";
    if (string === 2) return "m";
    if (string === 3) return "i";
    return "p";
}

/** One bar per row. "-" rings. "6:3+2:0" is a pinch. Fingers come from the string rule above. */
function compile(rows: readonly string[]): PieceStep[][] {
    let last: { string: number; finger: PickFinger } | null = null;
    return rows.map((row) => row.split(/\s+/).filter((token) => token.length > 0).map((token) => {
        if (token === "-") {
            last = null;
            return null;
        }
        const events: Array<[PickFinger, number, number]> = [];
        for (const part of token.split("+")) {
            const [stringText, fretText] = part.split(":");
            const string = Number(stringText);
            const fret = Number(fretText);
            let finger = defaultFinger(string);
            if (string <= 3 && last && last.string === string) {
                finger = last.finger === "i" ? "m" : "i";
            }
            if (string <= 3) last = { string, finger };
            events.push([finger, string, fret]);
        }
        return events;
    }));
}

function piece(
    id: string,
    meter: PickPiece["meter"],
    stepsPerBar: number,
    rows: readonly string[],
    source: string,
): PickPiece {
    const bars = compile(rows);
    for (let index = 0; index < bars.length; index += 1) {
        if (bars[index]?.length !== stepsPerBar) {
            throw new Error(`${id} bar ${index + 1} has ${bars[index]?.length ?? 0} steps, expected ${stepsPerBar}`);
        }
    }
    return { id, meter, stepsPerBar, bars, source };
}

/** Ode to Joy, one verse in open C. Eighth grid; the bass pinches beat 1 only. */
const ODE = [
    "5:3+1:0 - 1:0 - 1:1 - 1:3 -",
    "6:3+1:3 - 1:1 - 1:0 - 2:3 -",
    "5:3+2:1 - 2:1 - 2:3 - 1:0 -",
    "5:3+1:0 - - 2:3 2:3 - - -",
    "5:3+1:0 - 1:0 - 1:1 - 1:3 -",
    "6:3+1:3 - 1:1 - 1:0 - 2:3 -",
    "5:3+2:1 - 2:1 - 2:3 - 1:0 -",
    "5:3+2:3 - - 2:1 2:1 - - -",
];

/** Amazing Grace, one verse in open C, transposed so the tune stays inside fret 12. Pickup, then 14 bars. */
const GRACE = [
    "- - 1:3",
    "5:3+2:1 1:0 2:1",
    "5:3+1:0 2:3 -",
    "5:3+2:1 1:5 -",
    "6:3+1:3 1:3 -",
    "5:3+2:1 1:0 2:1",
    "5:3+1:0 2:3 1:0",
    "6:3+1:3 2:3 1:0",
    "6:3+1:3 1:0 2:3",
    "5:3+2:1 1:5 1:3",
    "5:3+2:1 1:5 1:3",
    "6:3+1:3 1:3 -",
    "5:3+2:1 1:0 2:1",
    "5:3+1:0 2:3 -",
    "5:3+2:1 2:1 -",
];

/** Scarborough Fair, one verse in E dorian. Bass pinches beat 1: Em, or G or D. */
const SCARBOROUGH = [
    "6:0+1:0 1:0 1:0",
    "6:0+2:0 2:0 2:0",
    "6:0+1:2 1:3 1:2",
    "6:0+1:0 1:0 1:0",
    "4:0+1:0 2:0 1:10",
    "4:0+1:12 1:12 1:10",
    "6:0+2:0 1:9 1:5",
    "6:0+2:0 2:0 2:0",
    "6:0+2:0 2:0 1:12",
    "6:0+1:12 1:12 1:12",
    "4:0+1:10 1:10 2:0",
    "6:3+2:0 1:5 1:3",
    "4:0+1:2 2:3 2:3",
    "4:0+2:3 2:3 2:3",
    "6:0+1:0 1:0 2:0",
    "6:3+1:5 1:5 1:3",
    "4:0+1:2 1:0 2:3",
    "6:0+1:0 1:0 1:0",
];

/**
 * Carulli, Andantino in G, op. 241 no. 5. Sounding pitches of the 16 written
 * bars (2/4, sixteenth grid). A unison of the two voices is one pluck.
 */
const CARULLI_B1 = "6:3+2:0 3:0 6:3+2:0 3:0 5:0+2:1 3:0 5:0+2:1 3:0";
const CARULLI_B2 = "5:2+2:3 3:0 5:2+2:3 3:0 5:2+2:3 - 1:0 1:2";
const CARULLI_B3 = "4:2+1:3 3:0 4:2+1:3 3:0 4:0+1:2 3:0 4:0+1:2 3:0";
const CARULLI_B4 = "5:3+1:0 3:0 5:3+1:0 3:0 5:2+2:3 - - -";
const CARULLI_B5 = "3:2+2:1 4:0 3:2+2:1 4:0 3:2+2:1 4:0 1:0 2:3";
const CARULLI_B6 = "3:0+2:0 4:0 3:0+2:0 4:0 3:0+2:0 4:0 1:3 1:2";
const CARULLI_B7 = "5:3 1:0 5:2 2:3 5:0 2:1 6:3 2:0";
const CARULLI_B8 = "4:0+2:0 2:1 2:2 2:3 4:0+3:2 - - -";
const CARULLI_B9 = "4:0 2:1 1:2 2:1 4:0 2:1 1:2 2:1";
const CARULLI_B10 = "4:5 1:3 4:5 2:3 4:5 2:0 4:5 2:3";
const CARULLI_B13 = "5:3 3:0 1:0 5:3 5:2 3:0 2:3 5:2";
const CARULLI_B14 = "4:0 3:2 1:2 4:0 4:2 2:0 1:3 4:2";
const CARULLI_B15 = "5:3 1:0 2:1 3:2 4:0+2:0 2:3 4:0+2:1 3:2";
const CARULLI_B16 = "6:3 3:0 4:0 5:2 6:3 - - -";

/** Tárrega, etude in E minor. 16 written bars, 3/4, eighth-note triplets. Fret 12 is the written harmonic. */
const TARREGA_B1 = "6:0+1:0 2:0 3:0 1:3 2:0 3:0 1:3 2:0 3:0";
const TARREGA_B2 = "5:0+1:3 2:1 3:2 1:2 2:1 3:2 1:2 2:1 3:2";
const TARREGA_B3 = "5:2+1:5 2:4 3:2 1:3 2:4 3:2 1:2 2:4 3:2";
const TARREGA_B4 = "6:0+1:7 2:0 3:0 1:7 2:0 3:0 1:7 2:0 3:0";
const TARREGA_B8 = "6:0+1:0 - - 1:0+2:0+3:0 - - - - -";
const TARREGA_B9 = "6:0+1:0 2:0 3:0 1:3 2:0 3:0 1:7 2:0 3:0";
const TARREGA_B10 = "5:0+1:7 2:5 3:5 1:5 2:5 3:5 1:8 2:5 3:5";
const TARREGA_B11 = "4:0+1:2 2:1 3:2 1:3 2:1 3:2 1:5 2:3 3:5";
const TARREGA_B12 = "6:3+1:5 2:0 3:0 1:3 2:0 3:0 1:7 2:0 3:0";
const TARREGA_B16 = "6:0+1:0 - - 1:12+2:12+3:12 - - - - -";

/**
 * Aguado, etude in A minor. The complete 16-bar 2/4 study (sixteenth grid).
 * The 32-bar publication of the same title is a different edition and is not
 * this piece. Bars 8 and 16 hold the last bass note through the bar.
 */
const AGUADO_B1 = "3:2 2:1 1:0 2:1 3:2 2:1 1:0 2:1";
const AGUADO_B2 = "3:1 2:0 1:0 2:0 4:2 2:0 1:0 2:0";
const AGUADO_B3 = "3:4 2:3 1:0 2:3 3:4 2:3 1:0 2:3";
const AGUADO_B4 = "3:2 2:1 1:0 2:1 5:0 2:1 1:0 2:1";
const AGUADO_B5 = "3:2 2:1 1:0 2:1 3:0 2:2 1:0 2:2";
const AGUADO_B6 = "4:3 2:3 1:1 2:3 4:0 2:3 1:1 2:3";
const AGUADO_B7 = "4:2 2:1 1:0 2:1 3:1 2:0 1:0 2:0";
const AGUADO_B8 = "3:2 2:1 1:0 2:1 5:0 - - -";
const AGUADO_B10 = "3:0 2:0 1:1 2:0 6:3 2:0 1:1 2:0";
const AGUADO_B11 = "5:3 2:1 1:0 2:1 4:2 2:1 1:0 2:1";
const AGUADO_B13 = "5:3 2:1 1:0 2:1 5:2 2:3 1:0 2:3";
const AGUADO_B14 = "5:0 2:1 1:0 2:1 5:3 2:1 1:0 2:1";
const AGUADO_B15 = "4:0 2:0 1:1 2:1 4:2 2:3 1:0 2:3";

/** Oh! Susanna, one verse in C. Travis eighths; chords are only C, F and G. */
const SUSANNA_B1 = "5:3+1:0 1:3 4:2+1:3 1:5 5:3+1:3 1:0 4:2+2:1 2:3";
const SUSANNA_B2 = "5:3+1:0 1:0 4:2+2:3 2:1 6:3+2:3 2:3 4:0+2:3 2:3";
const SUSANNA_B4 = "5:3+1:0 1:0 4:2+2:3 2:3 5:3+2:1 2:1 4:2+2:1 2:1";
const SUSANNA_B5 = "4:3+1:1 1:1 5:3+1:1 1:1 4:3+1:5 1:5 5:3+1:5 1:5";
const SUSANNA_B6 = "5:3+1:3 1:3 4:2+1:0 2:1 6:3+2:3 2:3 4:0+2:3 2:3";
const SUSANNA_B8 = "5:3+1:0 1:0 6:3+2:3 2:3 5:3+2:1 2:1 4:2+2:1 2:1";

/** I'll Twine 'Mid the Ringlets (1860), one verse in C. Same Travis texture; not a later commercial arrangement. */
const WILDWOOD_A1 = "5:3+1:3 1:3 4:2+1:5 1:8 5:3+1:0 1:0 4:2+1:1 1:0";
const WILDWOOD_A2 = "6:3+2:3 2:3 4:0+1:0 2:3 5:3+1:3 1:3 4:2+1:3 1:3";
const WILDWOOD_B1 = "- - 5:3+1:3 1:8 4:2+1:12 1:12 5:3+1:12 1:10";
const WILDWOOD_B2 = "5:3+1:8 1:8 4:2+1:3 1:3 4:3+1:5 1:5 5:3+1:8 1:5";
const WILDWOOD_END = "5:3+1:3 1:3 4:2+1:3 1:3 - - - -";
const WILDWOOD_A3 = "5:3+1:0 1:1 4:2+1:3 1:3 5:3+1:5 1:8 4:2+1:0 1:0";
/** Two rings keep the last A on the pitch list; the pickup is already in bar 8. */
const WILDWOOD_A4 = "5:3+1:1 1:0 - - 6:3+2:3 2:3 4:0+1:0 2:3";

export const PICK_PIECES: Record<string, PickPiece> = {
    "ode-to-joy": piece("ode-to-joy", [4, 4], 8, ODE, "trad."),
    "amazing-grace": piece("amazing-grace", [3, 4], 3, GRACE, "trad."),
    "scarborough-fair": piece("scarborough-fair", [3, 4], 3, SCARBOROUGH, "trad."),
    "carulli-andantino-g": piece("carulli-andantino-g", [2, 4], 8, [
        CARULLI_B1, CARULLI_B2, CARULLI_B3, CARULLI_B4, CARULLI_B5, CARULLI_B6, CARULLI_B7, CARULLI_B8,
        CARULLI_B9, CARULLI_B10, CARULLI_B9, CARULLI_B10, CARULLI_B13, CARULLI_B14, CARULLI_B15, CARULLI_B16,
    ], "Ferdinando Carulli, op. 241 no. 5"),
    "tarrega-estudio-em": piece("tarrega-estudio-em", [3, 4], 9, [
        TARREGA_B1, TARREGA_B2, TARREGA_B3, TARREGA_B4, TARREGA_B1, TARREGA_B2, TARREGA_B3, TARREGA_B8,
        TARREGA_B9, TARREGA_B10, TARREGA_B11, TARREGA_B12, TARREGA_B1, TARREGA_B2, TARREGA_B3, TARREGA_B16,
    ], "Francisco Tárrega, Estudio en mi menor"),
    "aguado-estudio-am": piece("aguado-estudio-am", [2, 4], 8, [
        AGUADO_B1, AGUADO_B2, AGUADO_B3, AGUADO_B4, AGUADO_B5, AGUADO_B6, AGUADO_B7, AGUADO_B8,
        AGUADO_B1, AGUADO_B10, AGUADO_B11, AGUADO_B10, AGUADO_B13, AGUADO_B14, AGUADO_B15, AGUADO_B8,
    ], "Dionisio Aguado, Estudio in A minor"),
    "oh-susanna": piece("oh-susanna", [4, 4], 8, [
        SUSANNA_B1, SUSANNA_B2, SUSANNA_B1, SUSANNA_B4, SUSANNA_B5, SUSANNA_B6, SUSANNA_B1, SUSANNA_B8,
    ], "Stephen Foster, 1848"),
    "wildwood-flower": piece("wildwood-flower", [4, 4], 8, [
        WILDWOOD_A1, WILDWOOD_A2, WILDWOOD_A1, WILDWOOD_A2, WILDWOOD_B1, WILDWOOD_B2, WILDWOOD_END,
        WILDWOOD_A3, WILDWOOD_A4, WILDWOOD_END,
    ], "Joseph P. Webster, 1860"),
};
