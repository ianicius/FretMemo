/**
 * Fingerstyle plan, phase 1: pure resolution of a right-hand pattern against
 * an open chord — the same data-in, no-React shape as the quiz generators.
 * A pattern only names fingers and strings ("B1" = the chord's first bass
 * string); resolvePattern turns it into fretboard events for the drill
 * display and patternSound into SoundSteps for playback (playSound.ts).
 */

import type { PickChord } from "@/data/improv/pickChords";
import type { PickFinger, PickPattern, PickPiece, PickString } from "@/data/improv/pickPatterns";
import type { SoundStep } from "./questionSound";

/** One resolved pluck: where it sits in the bar and what it plays. */
export interface PickEvent {
    /** Index into PickPattern.steps. */
    step: number;
    /** Guitar string, 1 = high E … 6 = low E. */
    string: number;
    /** Fret taken on the string, straight from the chord shape. */
    fret: number;
    /** Sounding pitch: open string + fret. */
    midi: number;
    finger: PickFinger;
}

/** Open-string MIDI numbers of standard tuning by guitar string, string 1 (high E) first: E4 B3 G3 D3 A2 E2. */
const OPEN_STRING_MIDI = [64, 59, 55, 50, 45, 40];

/** MIDI number of an open guitar string (1 = high E … 6 = low E). */
export function openStringMidi(string: number): number {
    return OPEN_STRING_MIDI[string - 1] as number;
}

/** String a pluck sounds on: 1–6 directly, or a "B1"–"B4" role through the chord's bass order. */
function pluckString(string: PickString, chord: PickChord): number | undefined {
    return typeof string === "number" ? string : chord.bass[Number(string.slice(1)) - 1];
}

/**
 * Concrete events of a pattern played over a chord, in playing order (by
 * step, then the pluck order of the step). Bass roles map through
 * `chord.bass` and frets come straight from the chord shape without
 * adjustment; plucks whose string the shape mutes (fret -1), and plucks that
 * cannot be resolved at all, are left out — a pattern never targets a muted
 * string, so the drill never shows or sounds one.
 */
export function resolvePattern(pattern: PickPattern, chord: PickChord): PickEvent[] {
    const events: PickEvent[] = [];
    pattern.steps.forEach((plucks, step) => {
        for (const [finger, string] of plucks ?? []) {
            const guitarString = pluckString(string, chord);
            if (guitarString === undefined || guitarString < 1 || guitarString > 6) continue;
            const fret = chord.frets[6 - guitarString];
            if (fret < 0) continue;
            events.push({ step, string: guitarString, fret, midi: openStringMidi(guitarString) + fret, finger });
        }
    });
    return events;
}

/**
 * The pattern as SoundSteps for playSoundSteps: one step per pattern step,
 * plucks struck together sharing one step, a rest step (or one whose plucks
 * were all left out) staying silent while the strings ring on. Steps come in
 * playing order and a step's midis are sorted from the lowest pitch; every
 * step lasts `secondsPerStep` (a quarter = 60/bpm, an eighth = 30/bpm).
 */
export function patternSound(pattern: PickPattern, chord: PickChord, secondsPerStep: number): SoundStep[] {
    const events = resolvePattern(pattern, chord);
    return pattern.steps.map((_, step) => ({
        midis: events.filter((event) => event.step === step).map((event) => event.midi).sort((a, b) => a - b),
        seconds: secondsPerStep,
    }));
}

/**
 * A piece as SoundSteps for playSoundSteps. One slot per written step, a
 * pinch shares that slot, and a ring (null) stays silent while the strings
 * continue. Midis are sorted from the lowest pitch. `secondsPerStep` is the
 * same bar-spread the pattern drill already uses; callers keep strumDelaySec at 0.
 */
export function pieceSound(piece: PickPiece, secondsPerStep: number): SoundStep[] {
    const steps: SoundStep[] = [];
    for (const bar of piece.bars) {
        for (const plucks of bar) {
            const midis = (plucks ?? []).map(([, string, fret]) => openStringMidi(string) + fret).sort((a, b) => a - b);
            steps.push({ midis, seconds: secondsPerStep });
        }
    }
    return steps;
}
