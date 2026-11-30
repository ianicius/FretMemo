/**
 * Fingerstyle plan phase 3: quiz generators for the pattern-drill track.
 * `pickBasics` asks right-hand basics — which finger plays which string, the
 * chord's bass (root) string, the chord's alternating-bass order, and full vs
 * sequential planting. `pickPattern` asks for pattern recognition — by ear
 * (the question plays the pattern through `patternSound` at a fixed 70 BPM
 * reference) or by tab notation (the p-i-m-a text built from the pattern
 * data). Data comes from data/improv/pickChords.ts and pickPatterns.ts.
 * Registered in questions.ts like every other generator, so any track can use
 * them. Options follow the earQuestions convention: the correct answer plus
 * up to three distractors, shuffled — at most four options, so the
 * generateChoiceQuiz trim to `answerOptions` never drops the correct answer.
 */

import { PICK_CHORDS, pickChord, type PickChord } from "@/data/improv/pickChords";
import { PICK_PATTERNS, type PickPattern } from "@/data/improv/pickPatterns";
import { patternSound } from "./pickPattern";
import type { ChoiceQuestion, Rng } from "./questions";

const CHORDS = Object.values(PICK_CHORDS);

/** The correct answer and up to three distractors, shuffled (generateChoiceQuiz keeps the first four). */
function options(correct: string, pool: readonly string[], rng: Rng): { options: string[]; correctIndex: number } {
    const shuffled = rng.shuffle([correct, ...rng.shuffle(pool.filter((item) => item !== correct)).slice(0, 3)]);
    return { options: shuffled, correctIndex: shuffled.indexOf(correct) };
}

/* ─────────── pickBasics ─────────── */

/** Finger letters as i18n option tokens; localizeAnswer renders them (improv.* prefix). */
const FINGER_TOKENS: Record<string, string> = {
    p: "improv.pick.q.fingerP",
    i: "improv.pick.q.fingerI",
    m: "improv.pick.q.fingerM",
    a: "improv.pick.q.fingerA",
};

/** Open-position assignment: the thumb plays the bass strings 6–4, then i, m, a on 3, 2, 1. */
function fingerOf(string: number): string {
    return string >= 4 ? "p" : string === 3 ? "i" : string === 2 ? "m" : "a";
}

const FULL_PLANTING = "improv.pick.q.plantingFull";
const SEQUENTIAL_PLANTING = "improv.pick.q.plantingSequential";

/** Bass strings offered as answers; every chord of the library opens its bass on 4, 5 or 6. */
const BASS_STRINGS = ["6", "5", "4", "3"];

export function generatePickBasics(rng: Rng, direction: string): ChoiceQuestion {
    if (direction === "bass") {
        const chord = rng.pick(CHORDS);
        return {
            id: "pickBasics",
            promptKey: "improv.q.pickBasics.bass",
            promptValues: { chord: chord.symbol },
            ...options(String(chord.bass[0]), BASS_STRINGS, rng),
            hintKey: "improv.q.pickBasics.hintBass",
            hintValues: { chord: chord.symbol, bass: chord.bass[0] as number, order: chord.bass.join("-") },
        };
    }
    if (direction === "altBass") {
        const chord = rng.pick(CHORDS);
        const correct = chord.bass.join("-");
        // The 15 chords carry three distinct orders (6-4-5-4, 5-4-5-4, 4-3-4-3),
        // so every chord has exactly two distinct other orders to distract
        // with — three options, each a real order of a real chord, and the
        // correct order always survives the option trim.
        const others = [...new Set(CHORDS.filter((item) => item.symbol !== chord.symbol).map((item) => item.bass.join("-")))];
        return {
            id: "pickBasics",
            promptKey: "improv.q.pickBasics.altBass",
            promptValues: { chord: chord.symbol },
            ...options(correct, others, rng),
            hintKey: "improv.q.pickBasics.hintAltBass",
            hintValues: { chord: chord.symbol, order: correct },
        };
    }
    if (direction === "planting") {
        // Two fixed variants (plan section 3, module 4): the arpeggio moving
        // up asks for full planting, moving down for sequential planting.
        const up = rng.int(2) === 0;
        return {
            id: "pickBasics",
            promptKey: up ? "improv.q.pickBasics.plantingUp" : "improv.q.pickBasics.plantingDown",
            promptValues: {},
            ...options(up ? FULL_PLANTING : SEQUENTIAL_PLANTING, [up ? SEQUENTIAL_PLANTING : FULL_PLANTING], rng),
            hintKey: up ? "improv.q.pickBasics.hintPlantingUp" : "improv.q.pickBasics.hintPlantingDown",
        };
    }
    // fingers (also the fallback for an unknown direction)
    const string = 1 + rng.int(6);
    const finger = fingerOf(string);
    return {
        id: "pickBasics",
        promptKey: "improv.q.pickBasics.fingers",
        promptValues: { string },
        ...options(FINGER_TOKENS[finger] as string, Object.values(FINGER_TOKENS), rng),
        hintKey: "improv.q.pickBasics.hintFingers",
        hintValues: { finger, string },
    };
}

/* ─────────── pickPattern ─────────── */

/** The six recognition patterns (plan section 3: modules 3, 4, 8 and 10). */
const PATTERN_POOL = ["pima-up", "pami-down", "pimami-68", "alt-bass-quarters", "travis-outside-in", "travis-inside-out"] as const;

/** Pattern id → i18n option token; localizeAnswer renders them (improv.* prefix). */
const PATTERN_LABELS: Record<(typeof PATTERN_POOL)[number], string> = {
    "pima-up": "improv.pick.q.pattern.pimaUp",
    "pami-down": "improv.pick.q.pattern.pamiDown",
    "pimami-68": "improv.pick.q.pattern.pimami68",
    "alt-bass-quarters": "improv.pick.q.pattern.altBassQuarters",
    "travis-outside-in": "improv.pick.q.pattern.travisOutsideIn",
    "travis-inside-out": "improv.pick.q.pattern.travisInsideOut",
};

/** Pattern id → after-answer hint explaining the pattern briefly. */
const PATTERN_HINTS: Record<(typeof PATTERN_POOL)[number], string> = {
    "pima-up": "improv.q.pickPattern.hintPimaUp",
    "pami-down": "improv.q.pickPattern.hintPamiDown",
    "pimami-68": "improv.q.pickPattern.hintPimami68",
    "alt-bass-quarters": "improv.q.pickPattern.hintAltBassQuarters",
    "travis-outside-in": "improv.q.pickPattern.hintTravisOutsideIn",
    "travis-inside-out": "improv.q.pickPattern.hintTravisInsideOut",
};

/** Chords the recognition questions use — every pool pattern resolves on all four shapes. */
const PATTERN_CHORDS = ["C", "G", "Am", "Em"] as const;

/** Fixed reference tempo of the by-ear questions (plan section 5.3). */
const REFERENCE_BPM = 70;

/**
 * Tab notation of a pattern: the finger letters of each step joined by "+"
 * and the steps by "-". Every pool pattern plucks exactly one string per
 * step, so it reads "p-i-m-a", "p-i-p-m-p-i-p-m", "p-i-m-a-m-i".
 */
function patternNotation(pattern: PickPattern): string {
    return pattern.steps.map((step) => (step ?? []).map(([finger]) => finger).join("+")).join("-");
}

export function generatePickPattern(rng: Rng, direction: string): ChoiceQuestion {
    const patternId = rng.pick(PATTERN_POOL);
    const pattern = PICK_PATTERNS[patternId] as PickPattern;
    const chord = pickChord(rng.pick(PATTERN_CHORDS)) as PickChord; // PATTERN_CHORDS are all in the library
    const notation = patternNotation(pattern);
    const label = PATTERN_LABELS[patternId];
    const hint = { hintKey: PATTERN_HINTS[patternId], hintValues: { notation } };
    if (direction === "by-tab") {
        return {
            id: "pickPattern",
            promptKey: "improv.q.pickPattern.byTab",
            promptValues: { notation },
            ...options(label, Object.values(PATTERN_LABELS), rng),
            ...hint,
        };
    }
    // by-ear (also the fallback): the question plays the pattern on the chord
    // at the fixed reference tempo — one step per pattern step.
    const secondsPerStep = (60 / REFERENCE_BPM) * (pattern.meter[0] / pattern.steps.length);
    return {
        id: "pickPattern",
        promptKey: "improv.q.pickPattern.byEar",
        promptValues: { chord: chord.symbol },
        ...options(label, Object.values(PATTERN_LABELS), rng),
        audio: patternSound(pattern, chord, secondsPerStep),
        ...hint,
    };
}
