/**
 * Rhythm plan section 5.5: the `rhythmValues` quiz.
 * `duration` names one real reading-catalog token (subdivision 4).
 * `count` asks how many note tokens a reading cell has.
 * `rest` asks which strum slot is silent (`R`). `straight-eights` has none.
 * Options follow pickQuestions: the correct answer plus at most three
 * distractors, shuffled, so the generateChoiceQuiz trim never drops it.
 * Not registered in listChoiceGeneratorIds.
 */

import { RHYTHM_READING_EXERCISES } from "@/rhythm/data/rhythmExercises";
import { STRUM_PATTERNS, type StrumPattern } from "@/rhythm/data/strumPatterns";
import type { ChoiceQuestion, Rng } from "./questions";

/** Stable token for a subdivision-4 value: quarter 4, eighth 2, sixteenth 1. */
const STABLE_TOKEN: Record<string, string> = {
    "note:4": "quarter",
    "note:2": "eighth",
    "note:1": "sixteenth",
    "rest:4": "quarter-rest",
    "rest:2": "eighth-rest",
    "rest:1": "sixteenth-rest",
};

/** i18n name of a stable token. localizeAnswer renders improv.* options. */
const NAME_KEY: Record<string, string> = {
    quarter: "improv.rhythm.q.quarter",
    eighth: "improv.rhythm.q.eighth",
    sixteenth: "improv.rhythm.q.sixteenth",
    "quarter-rest": "improv.rhythm.q.quarterRest",
    "eighth-rest": "improv.rhythm.q.eighthRest",
    "sixteenth-rest": "improv.rhythm.q.sixteenthRest",
};

const NAME_POOL = Object.values(NAME_KEY);

interface DurationSource {
    sourceId: string;
    tokenIndex: number;
    nameKey: string;
}

const DURATION_SOURCES: DurationSource[] = RHYTHM_READING_EXERCISES.flatMap((exercise) => {
    if (exercise.subdivision !== 4) return [];
    return exercise.tokens.flatMap((token, tokenIndex) => {
        const stable = STABLE_TOKEN[`${token.kind}:${token.units}`];
        if (!stable) return [];
        return [{ sourceId: exercise.id, tokenIndex, nameKey: NAME_KEY[stable] as string }];
    });
});

const NOTE_COUNTS = RHYTHM_READING_EXERCISES.map(
    (exercise) => exercise.tokens.filter((token) => token.kind === "note").length,
);
const COUNT_POOL = [...new Set(NOTE_COUNTS)].map((count) => String(count));

function slotIndexes(pattern: StrumPattern, silent: boolean): string[] {
    return pattern.slots.flatMap((symbol, index) => (symbol === "R") === silent ? [String(index + 1)] : []);
}

/** A rest question needs one silent slot and three other slots that are not that index and not R. */
const REST_PATTERNS = STRUM_PATTERNS.filter((pattern) => slotIndexes(pattern, true).length >= 1 && slotIndexes(pattern, false).length >= 3);

/** The correct answer and up to three distractors, shuffled (generateChoiceQuiz keeps the first four). */
function options(correct: string, pool: readonly string[], rng: Rng): { options: string[]; correctIndex: number } {
    const shuffled = rng.shuffle([correct, ...rng.shuffle(pool.filter((item) => item !== correct)).slice(0, 3)]);
    return { options: shuffled, correctIndex: shuffled.indexOf(correct) };
}

function generateDuration(rng: Rng): ChoiceQuestion {
    const source = rng.pick(DURATION_SOURCES);
    return {
        id: "rhythmValues",
        promptKey: "improv.q.rhythmValues.duration",
        promptValues: { sourceId: source.sourceId, tokenIndex: source.tokenIndex },
        ...options(source.nameKey, NAME_POOL, rng),
    };
}

function generateCount(rng: Rng): ChoiceQuestion {
    const exercise = rng.pick(RHYTHM_READING_EXERCISES);
    const correct = String(exercise.tokens.filter((token) => token.kind === "note").length);
    return {
        id: "rhythmValues",
        promptKey: "improv.q.rhythmValues.count",
        promptValues: { sourceId: exercise.id },
        ...options(correct, COUNT_POOL, rng),
    };
}

function generateRest(rng: Rng): ChoiceQuestion {
    const pattern = rng.pick(REST_PATTERNS);
    const correct = rng.pick(slotIndexes(pattern, true));
    return {
        id: "rhythmValues",
        promptKey: "improv.q.rhythmValues.rest",
        promptValues: { sourceId: pattern.id },
        ...options(correct, slotIndexes(pattern, false), rng),
    };
}

export function generateRhythmValues(rng: Rng, direction: string): ChoiceQuestion {
    if (direction === "count") return generateCount(rng);
    if (direction === "rest") return generateRest(rng);
    return generateDuration(rng);
}
