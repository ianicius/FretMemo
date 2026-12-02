import { describe, expect, it } from "vitest";
import {
    getRhythmExpectedOnsets,
    getRhythmReadingExercisesByLevel,
    RHYTHM_READING_EXERCISES,
    type RhythmNotationToken,
    type RhythmReadingExercise,
    type RhythmReadingLevel,
} from "../rhythmExercises";
import {
    getExpectedStepFromSymbol,
    STRUM_PATTERNS,
    type StrumStepSymbol,
} from "../strumPatterns";

const ORIGINAL_STRUM_IDS = [
    "basic-down",
    "folk-strum",
    "pop-rock",
    "island",
    "syncopated",
    "sixteenth-flow",
] as const;

/** A slot is an attack exactly when getExpectedStepFromSymbol does not return null. */
function attackCount(slots: readonly StrumStepSymbol[]): number {
    return slots.filter((symbol) => getExpectedStepFromSymbol(symbol) !== null).length;
}

describe("strum pattern attacks", () => {
    it("keeps the original six patterns and appends straight eighths", () => {
        expect(STRUM_PATTERNS.slice(0, ORIGINAL_STRUM_IDS.length).map((pattern) => pattern.id)).toEqual([
            ...ORIGINAL_STRUM_IDS,
        ]);
        expect(STRUM_PATTERNS.map((pattern) => pattern.id)).toEqual([
            ...ORIGINAL_STRUM_IDS,
            "straight-eights",
        ]);

        const straight = STRUM_PATTERNS.find((pattern) => pattern.id === "straight-eights");
        expect(straight).toMatchObject({
            id: "straight-eights",
            title: "Straight Eighths",
            genre: "Universal",
            difficulty: "beginner",
            subdivision: 2,
            slots: ["D", "U", "D", "U", "D", "U", "D", "U"],
            description: "Down and up on every eighth, with no silent slot.",
        });
    });

    it("counts an attack exactly when the symbol is not R", () => {
        const byId = (id: string) => {
            const pattern = STRUM_PATTERNS.find((item) => item.id === id);
            expect(pattern, id).toBeDefined();
            return pattern!;
        };

        const straight = byId("straight-eights");
        expect(attackCount(straight.slots)).toBe(8);
        for (const symbol of straight.slots) {
            expect(getExpectedStepFromSymbol(symbol) !== null).toBe(symbol !== "R");
        }

        const folk = byId("folk-strum");
        expect(attackCount(folk.slots)).toBe(6);
        for (const symbol of folk.slots) {
            expect(getExpectedStepFromSymbol(symbol) !== null).toBe(symbol !== "R");
        }

        const basic = byId("basic-down");
        expect(attackCount(basic.slots)).toBe(4);
        for (const symbol of basic.slots) {
            expect(getExpectedStepFromSymbol(symbol) !== null).toBe(symbol !== "R");
        }

        const pop = byId("pop-rock");
        const muted = pop.slots.filter((symbol) => symbol === "M");
        expect(muted.length).toBeGreaterThan(0);
        for (const symbol of muted) {
            expect(getExpectedStepFromSymbol(symbol)).not.toBeNull();
        }
        const rests = pop.slots.filter((symbol) => symbol === "R");
        expect(rests.length).toBeGreaterThan(0);
        for (const symbol of rests) {
            expect(getExpectedStepFromSymbol(symbol)).toBeNull();
        }
        for (const symbol of pop.slots) {
            expect(getExpectedStepFromSymbol(symbol) !== null).toBe(symbol !== "R");
        }
    });
});

const ORIGINAL_READING_IDS = [
    "rr-l1-quarters-a",
    "rr-l1-quarters-b",
    "rr-l2-eighths-a",
    "rr-l2-eighths-b",
    "rr-l3-sixteenth-a",
    "rr-l3-sixteenth-b",
    "rr-l4-dotted-a",
    "rr-l4-dotted-b",
    "rr-l5-triplets-a",
    "rr-l5-triplets-b",
    "rr-l6-compound-a",
    "rr-l6-compound-b",
] as const;

const LEVELS_ONE_TO_FIVE: readonly RhythmReadingLevel[] = [1, 2, 3, 4, 5];

/**
 * Onset position is the sum of units of the tokens before that note.
 * A rest is not an onset.
 */
function onsetsAtSumsOfUnitsBeforeNotes(tokens: readonly RhythmNotationToken[]): number[] {
    return tokens.flatMap((token, index) => {
        if (token.kind !== "note") return [];
        const unitsBefore = tokens
            .slice(0, index)
            .reduce((sum, earlier) => sum + earlier.units, 0);
        return [unitsBefore];
    });
}

function exerciseById(id: string): RhythmReadingExercise {
    const exercise = RHYTHM_READING_EXERCISES.find((item) => item.id === id);
    expect(exercise, id).toBeDefined();
    if (!exercise) {
        throw new Error(`missing reading cell ${id}`);
    }
    return exercise;
}

describe("reading catalog", () => {
    it("keeps the original twelve cells and appends three level-6 cells", () => {
        expect(RHYTHM_READING_EXERCISES.slice(0, ORIGINAL_READING_IDS.length).map((exercise) => exercise.id)).toEqual([
            ...ORIGINAL_READING_IDS,
        ]);
        expect(RHYTHM_READING_EXERCISES.map((exercise) => exercise.id)).toEqual([
            ...ORIGINAL_READING_IDS,
            "rr-waltz-quarters",
            "rr-push-one",
            "rr-push-three",
        ]);
        for (const level of LEVELS_ONE_TO_FIVE) {
            expect(getRhythmReadingExercisesByLevel(level).map((exercise) => exercise.id)).toEqual(
                ORIGINAL_READING_IDS.filter((id) => id.startsWith(`rr-l${level}-`)),
            );
        }
        expect(getRhythmReadingExercisesByLevel(6).map((exercise) => exercise.id)).toEqual([
            "rr-l6-compound-a",
            "rr-l6-compound-b",
            "rr-waltz-quarters",
            "rr-push-one",
            "rr-push-three",
        ]);
    });

    it("sums every cell to the bar and expects one onset per note at the units before it", () => {
        for (const exercise of RHYTHM_READING_EXERCISES) {
            const units = exercise.tokens.reduce((sum, token) => sum + token.units, 0);
            expect(units, exercise.id).toBe(exercise.timeSignatureTop * exercise.subdivision);

            const onsets = getRhythmExpectedOnsets(exercise);
            const notesOnly = onsetsAtSumsOfUnitsBeforeNotes(exercise.tokens);
            expect(onsets, exercise.id).toEqual(notesOnly);
            expect(onsets, exercise.id).toHaveLength(
                exercise.tokens.filter((token) => token.kind === "note").length,
            );

            exercise.tokens.forEach((token, index) => {
                if (token.kind !== "rest") return;
                const restPosition = exercise.tokens
                    .slice(0, index)
                    .reduce((sum, earlier) => sum + earlier.units, 0);
                expect(onsets, `${exercise.id} rest`).not.toContain(restPosition);
            });
        }
    });

    it("defines waltz quarters as three quarters in 3/4 with the accent on the first", () => {
        const exercise = exerciseById("rr-waltz-quarters");
        expect(exercise).toMatchObject({
            id: "rr-waltz-quarters",
            level: 6,
            title: "Waltz Quarters",
            description: "Three quarter notes in 3/4, accent on the first.",
            difficulty: "intermediate",
            timeSignatureTop: 3,
            timeSignatureBottom: 4,
            subdivision: 4,
            tokens: [
                { kind: "note", units: 4, accent: true },
                { kind: "note", units: 4, accent: false },
                { kind: "note", units: 4, accent: false },
            ],
        });
        expect(getRhythmExpectedOnsets(exercise)).toEqual([0, 4, 4 + 4]);
    });

    it("defines push into two as an eighth rest, an eighth, then quarters", () => {
        const exercise = exerciseById("rr-push-one");
        expect(exercise).toMatchObject({
            id: "rr-push-one",
            level: 6,
            title: "Push Into Two",
            description: "Eighth rest on beat 1, eighth note on the and, then quarter notes.",
            difficulty: "advanced",
            timeSignatureTop: 4,
            subdivision: 4,
            tokens: [
                { kind: "rest", units: 2 },
                { kind: "note", units: 2, accent: false },
                { kind: "note", units: 4, accent: false },
                { kind: "note", units: 4, accent: false },
                { kind: "note", units: 4, accent: false },
            ],
        });
        expect(exercise.timeSignatureBottom).toBeUndefined();
        expect(exercise.tokens.some((token) => token.accent)).toBe(false);
        expect(getRhythmExpectedOnsets(exercise)).toEqual([2, 2 + 2, 2 + 2 + 4, 2 + 2 + 4 + 4]);
    });

    it("defines push into four as quarters, an eighth rest, an eighth, and a quarter", () => {
        const exercise = exerciseById("rr-push-three");
        expect(exercise).toMatchObject({
            id: "rr-push-three",
            level: 6,
            title: "Push Into Four",
            description: "Quarter notes on beats 1 and 2, eighth rest on beat 3, eighth note on the and, quarter on beat 4.",
            difficulty: "advanced",
            timeSignatureTop: 4,
            subdivision: 4,
            tokens: [
                { kind: "note", units: 4, accent: false },
                { kind: "note", units: 4, accent: false },
                { kind: "rest", units: 2 },
                { kind: "note", units: 2, accent: false },
                { kind: "note", units: 4, accent: false },
            ],
        });
        expect(exercise.timeSignatureBottom).toBeUndefined();
        expect(exercise.tokens.some((token) => token.accent)).toBe(false);
        expect(getRhythmExpectedOnsets(exercise)).toEqual([0, 4, 4 + 4 + 2, 4 + 4 + 2 + 2]);
    });
});
