import { describe, expect, it } from "vitest";
import en from "@/locales/en/translation.json";
import pl from "@/locales/pl/translation.json";
import { RHYTHM_READING_EXERCISES } from "@/rhythm/data/rhythmExercises";
import { STRUM_PATTERNS } from "@/rhythm/data/strumPatterns";
import { generateChoiceQuiz, listChoiceGeneratorIds, type ChoiceQuestion } from "../questions";

/**
 * Subdivision 4, from the rhythm plan: quarter = 4 units, eighth = 2, sixteenth = 1.
 * The option is the i18n name of that stable token (ChoiceQuiz localizes improv.* keys).
 */
const NAME_KEY: Record<string, string> = {
    "note:4": "improv.rhythm.q.quarter",
    "note:2": "improv.rhythm.q.eighth",
    "note:1": "improv.rhythm.q.sixteenth",
    "rest:4": "improv.rhythm.q.quarterRest",
    "rest:2": "improv.rhythm.q.eighthRest",
    "rest:1": "improv.rhythm.q.sixteenthRest",
};

const STABLE_TOKEN: Record<string, string> = {
    "improv.rhythm.q.quarter": "quarter",
    "improv.rhythm.q.eighth": "eighth",
    "improv.rhythm.q.sixteenth": "sixteenth",
    "improv.rhythm.q.quarterRest": "quarter-rest",
    "improv.rhythm.q.eighthRest": "eighth-rest",
    "improv.rhythm.q.sixteenthRest": "sixteenth-rest",
};

const VALUE_NAMES = {
    "improv.rhythm.q.quarter": { en: "quarter note", pl: "ćwierćnuta" },
    "improv.rhythm.q.eighth": { en: "eighth note", pl: "ósemka" },
    "improv.rhythm.q.sixteenth": { en: "sixteenth note", pl: "szesnastka" },
    "improv.rhythm.q.quarterRest": { en: "quarter rest", pl: "pauza ćwierćnutowa" },
    "improv.rhythm.q.eighthRest": { en: "eighth rest", pl: "pauza ósemkowa" },
    "improv.rhythm.q.sixteenthRest": { en: "sixteenth rest", pl: "pauza szesnastkowa" },
} as const;

const answer = (question: ChoiceQuestion) => question.options[question.correctIndex] as string;

const quiz = (direction: string, seed: string) =>
    generateChoiceQuiz({ generatorId: "rhythmValues", questionCount: 8, answerOptions: 4, direction }, seed);

function leaf(root: unknown, key: string): string | undefined {
    const value = key.split(".").reduce<unknown>((acc, part) => {
        if (typeof acc === "object" && acc !== null && part in (acc as Record<string, unknown>)) {
            return (acc as Record<string, unknown>)[part];
        }
        return undefined;
    }, root);
    return typeof value === "string" ? value : undefined;
}

function noteCount(sourceId: string): number {
    const exercise = RHYTHM_READING_EXERCISES.find((item) => item.id === sourceId);
    return exercise?.tokens.filter((token) => token.kind === "note").length ?? -1;
}

describe("rhythmValues quiz (rhythm plan 5.5)", () => {
    it("keeps rhythmValues out of the shared generator pool", () => {
        expect(listChoiceGeneratorIds()).not.toContain("rhythmValues");
    });

    it("names the six values and asks with the cell or pattern id, without the answer token", () => {
        for (const [key, names] of Object.entries(VALUE_NAMES)) {
            expect(leaf(en, key), key).toBe(names.en);
            expect(leaf(pl, key), key).toBe(names.pl);
        }
        for (const direction of ["duration", "count", "rest"] as const) {
            const key = `improv.q.rhythmValues.${direction}`;
            for (const locale of [en, pl]) {
                const prompt = leaf(locale, key);
                expect(prompt, key).toBeTruthy();
                expect(prompt).toContain("{{sourceId}}");
                for (const token of Object.values(STABLE_TOKEN)) {
                    expect(prompt?.toLowerCase().includes(token), `${key} leaks ${token}`).toBe(false);
                }
                for (const names of Object.values(VALUE_NAMES)) {
                    const label = locale === en ? names.en : names.pl;
                    expect(prompt?.includes(label), `${key} leaks ${label}`).toBe(false);
                }
            }
        }
    });

    it("returns 8 questions with 4 options and a correctIndex in range, for two seeds", () => {
        for (const direction of ["duration", "count", "rest"]) {
            for (const seed of ["rhythm-seed-a", "rhythm-seed-b"]) {
                const questions = quiz(direction, seed);
                expect(questions, `${direction} ${seed}`).toHaveLength(8);
                for (const question of questions) {
                    expect(question.options, question.id).toHaveLength(4);
                    expect(question.correctIndex).toBeGreaterThanOrEqual(0);
                    expect(question.correctIndex).toBeLessThanOrEqual(3);
                    expect(question.options[question.correctIndex]).toBe(answer(question));
                    expect(new Set(question.options).size).toBe(4);
                    expect(question.promptKey).toBe(`improv.q.rhythmValues.${direction}`);
                    expect(typeof question.promptValues.sourceId).toBe("string");
                    expect(question.promptValues.sourceId).not.toBe("");
                    for (const value of Object.values(question.promptValues)) {
                        expect(["string", "number"]).toContain(typeof value);
                    }
                    for (const value of Object.values(question.promptValues)) {
                        expect(value).not.toBe(answer(question));
                    }
                    expect(question.visual).toBeUndefined();
                }
            }
        }
    });

    it("duration names a real subdivision-4 token from the named cell", () => {
        for (const seed of ["rhythm-seed-a", "rhythm-seed-b"]) {
            for (const question of quiz("duration", seed)) {
                const exercise = RHYTHM_READING_EXERCISES.find((item) => item.id === question.promptValues.sourceId);
                expect(exercise, String(question.promptValues.sourceId)).toBeDefined();
                expect(exercise?.subdivision).toBe(4);
                const tokenIndex = question.promptValues.tokenIndex;
                expect(typeof tokenIndex).toBe("number");
                const token = exercise?.tokens[tokenIndex as number];
                expect(token, String(question.promptValues.sourceId)).toBeDefined();
                const nameKey = NAME_KEY[`${token?.kind}:${token?.units}`];
                expect(nameKey, `${token?.kind}:${token?.units}`).toBeTruthy();
                expect(answer(question)).toBe(nameKey);
                expect(STABLE_TOKEN[answer(question)]).toBeTruthy();
                for (const option of question.options) {
                    expect(Object.keys(STABLE_TOKEN)).toContain(option);
                }
            }
        }
    });

    it("count is the number of note tokens in the named cell; distractors are other catalog counts", () => {
        const catalogCounts = new Set(
            RHYTHM_READING_EXERCISES.map((exercise) => String(exercise.tokens.filter((token) => token.kind === "note").length)),
        );
        for (const seed of ["rhythm-seed-a", "rhythm-seed-b"]) {
            for (const question of quiz("count", seed)) {
                const sourceId = String(question.promptValues.sourceId);
                expect(RHYTHM_READING_EXERCISES.some((exercise) => exercise.id === sourceId), sourceId).toBe(true);
                expect(answer(question)).toBe(String(noteCount(sourceId)));
                for (const option of question.options) {
                    expect(catalogCounts.has(option), option).toBe(true);
                    expect(Number.isInteger(Number(option))).toBe(true);
                    expect(String(Number(option))).toBe(option);
                }
            }
        }
    });

    it("rest answers a 1-based silent slot; distractors are slots that are not R", () => {
        for (const seed of ["rhythm-seed-a", "rhythm-seed-b"]) {
            for (const question of quiz("rest", seed)) {
                const sourceId = String(question.promptValues.sourceId);
                expect(sourceId).not.toBe("straight-eights");
                const pattern = STRUM_PATTERNS.find((item) => item.id === sourceId);
                expect(pattern, sourceId).toBeDefined();
                const slots = pattern?.slots ?? [];
                expect(slots.includes("R")).toBe(true);
                const correct = Number(answer(question));
                expect(slots[correct - 1], `${sourceId} ${answer(question)}`).toBe("R");
                for (const option of question.options) {
                    const index = Number(option);
                    expect(String(index)).toBe(option);
                    expect(index).toBeGreaterThanOrEqual(1);
                    expect(index).toBeLessThanOrEqual(slots.length);
                    if (option !== answer(question)) {
                        expect(slots[index - 1], `${sourceId} distractor ${option}`).not.toBe("R");
                    }
                }
            }
        }
    });

    it("same seed returns the same questions", () => {
        for (const direction of ["duration", "count", "rest"]) {
            const params = { generatorId: "rhythmValues" as const, direction, questionCount: 8, answerOptions: 4 };
            expect(generateChoiceQuiz(params, "determinism-seed")).toEqual(generateChoiceQuiz(params, "determinism-seed"));
        }
    });
});
