import { describe, expect, it } from "vitest";
import { PICK_CHORDS, pickChord, type PickChord } from "@/data/improv/pickChords";
import { PICK_PATTERNS, type PickPattern } from "@/data/improv/pickPatterns";
import { generateChoiceQuiz, type ChoiceQuestion } from "../questions";
import { patternSound } from "../pickPattern";

const quiz = (generatorId: "pickBasics" | "pickPattern", direction: string | undefined, seed = "s") =>
    generateChoiceQuiz({ generatorId, direction, questionCount: 40, answerOptions: 4 }, seed);
const answer = (question: ChoiceQuestion) => question.options[question.correctIndex] as string;

/** Option tokens as the generator emits them — a test-side oracle for the i18n labels. */
const LABEL_BY_PATTERN: Record<string, string> = {
    "pima-up": "improv.pick.q.pattern.pimaUp",
    "pami-down": "improv.pick.q.pattern.pamiDown",
    "pimami-68": "improv.pick.q.pattern.pimami68",
    "alt-bass-quarters": "improv.pick.q.pattern.altBassQuarters",
    "travis-outside-in": "improv.pick.q.pattern.travisOutsideIn",
    "travis-inside-out": "improv.pick.q.pattern.travisInsideOut",
};
const PATTERN_BY_LABEL: Record<string, string> = Object.fromEntries(
    Object.entries(LABEL_BY_PATTERN).map(([id, label]) => [label, id]),
);
const patternOf = (question: ChoiceQuestion): PickPattern =>
    PICK_PATTERNS[PATTERN_BY_LABEL[answer(question)]];

/** Tab notation oracle: the step's finger letters joined by "+" and the steps by "-". */
const notation = (pattern: PickPattern) => pattern.steps.map((step) => (step ?? []).map(([finger]) => finger).join("+")).join("-");

/** Seconds per step at the fixed 70 BPM reference: a quarter scaled by meter beats / steps per bar. */
const secondsPerStep = (pattern: PickPattern) => (60 / 70) * (pattern.meter[0] / pattern.steps.length);

describe("pick quiz generators (fingerstyle plan, phase 3)", () => {
    it("pickBasics directions yield valid questions: 2–4 unique options, the correct index in range", () => {
        for (const direction of ["fingers", "bass", "altBass", "planting"]) {
            for (const question of quiz("pickBasics", direction)) {
                expect(question.options.length, direction).toBeGreaterThanOrEqual(2);
                // Four options at most, so the generateChoiceQuiz trim to
                // answerOptions=4 never drops the correct answer.
                expect(question.options.length).toBeLessThanOrEqual(4);
                expect(new Set(question.options).size, direction).toBe(question.options.length);
                expect(question.correctIndex).toBeGreaterThanOrEqual(0);
                expect(question.correctIndex).toBeLessThan(question.options.length);
                expect(question.promptKey).toMatch(/^improv\.q\.pickBasics\./);
            }
        }
    });

    it("fingers asks the string→finger assignment: p on 4–6, then i, m, a on 3, 2, 1", () => {
        for (const question of quiz("pickBasics", "fingers")) {
            const string = Number(question.promptValues.string);
            expect(string).toBeGreaterThanOrEqual(1);
            expect(string).toBeLessThanOrEqual(6);
            const expected = string >= 4 ? "improv.pick.q.fingerP"
                : string === 3 ? "improv.pick.q.fingerI"
                : string === 2 ? "improv.pick.q.fingerM"
                : "improv.pick.q.fingerA";
            expect(answer(question)).toBe(expected);
            expect(question.options).toHaveLength(4);
        }
    });

    it("bass asks for the chord's first bass string", () => {
        for (const question of quiz("pickBasics", "bass")) {
            const chord = pickChord(String(question.promptValues.chord));
            expect(chord, String(question.promptValues.chord)).toBeDefined();
            expect(answer(question)).toBe(String(chord?.bass[0]));
            expect(["6", "5", "4", "3"]).toContain(answer(question));
        }
    });

    it("altBass asks for the chord's own order; the data carries 3 distinct orders, so the trim keeps it", () => {
        const orders = new Set(Object.values(PICK_CHORDS).map((chord) => chord.bass.join("-")));
        expect([...orders].sort()).toEqual(["4-3-4-3", "5-4-5-4", "6-4-5-4"]);
        for (const question of quiz("pickBasics", "altBass")) {
            const chord = pickChord(String(question.promptValues.chord));
            expect(chord, String(question.promptValues.chord)).toBeDefined();
            const correct = chord?.bass.join("-");
            expect(answer(question)).toBe(correct);
            expect(question.options).toContain(correct);
            // Correct order + the two distinct other orders = exactly three options,
            // every one a real order of a real chord (no invented distractors).
            expect(question.options).toHaveLength(3);
            expect(new Set(question.options), String(question.promptValues.chord)).toEqual(orders);
        }
    });

    it("planting: the up variant answers full planting, the down variant sequential", () => {
        const questions = quiz("pickBasics", "planting");
        const promptKeys = new Set(questions.map((question) => question.promptKey));
        expect(promptKeys).toEqual(new Set(["improv.q.pickBasics.plantingUp", "improv.q.pickBasics.plantingDown"]));
        for (const question of questions) {
            expect(question.options).toHaveLength(2);
            expect(answer(question)).toBe(
                question.promptKey === "improv.q.pickBasics.plantingUp" ? "improv.pick.q.plantingFull" : "improv.pick.q.plantingSequential",
            );
        }
    });

    it("mixed pickBasics draws all four directions (both planting variants)", () => {
        const promptKeys = new Set(quiz("pickBasics", undefined, "mixed").map((question) => question.promptKey));
        for (const required of ["improv.q.pickBasics.fingers", "improv.q.pickBasics.bass", "improv.q.pickBasics.altBass", "improv.q.pickBasics.plantingUp", "improv.q.pickBasics.plantingDown"]) {
            expect(promptKeys.has(required), required).toBe(true);
        }
    });

    it("by-ear questions play the answered pattern on the named chord at the 70 BPM reference", () => {
        for (const question of quiz("pickPattern", "by-ear")) {
            expect(question.audio?.length, answer(question)).toBeGreaterThan(0);
            for (const step of question.audio ?? []) expect(step.midis.length).toBeGreaterThan(0);
            // The answer is a pool label and it survives the option trim.
            expect(answer(question)).toMatch(/^improv\.pick\.q\.pattern\./);
            expect(question.options).toHaveLength(4);
            expect(question.correctIndex).toBeLessThan(4);
            expect(["C", "G", "Am", "Em"]).toContain(question.promptValues.chord);
            const chord = pickChord(String(question.promptValues.chord)) as PickChord;
            expect(chord, String(question.promptValues.chord)).toBeDefined();
            const pattern = patternOf(question);
            expect(question.audio).toEqual(patternSound(pattern, chord, secondsPerStep(pattern)));
        }
    });

    it("by-tab questions show the pattern notation and carry no sound", () => {
        for (const question of quiz("pickPattern", "by-tab")) {
            expect(question.audio).toBeUndefined();
            const pattern = patternOf(question);
            expect(String(question.promptValues.notation)).toBe(notation(pattern));
            expect(question.options).toHaveLength(4);
            expect(question.correctIndex).toBeLessThan(4);
        }
        // Notation examples from plan section 5.3, built from the pattern data.
        expect(notation(PICK_PATTERNS["pima-up"])).toBe("p-i-m-a");
        expect(notation(PICK_PATTERNS["travis-outside-in"])).toBe("p-i-p-m-p-i-p-m");
        expect(notation(PICK_PATTERNS["travis-inside-out"])).toBe("p-m-p-i-p-m-p-i");
        expect(notation(PICK_PATTERNS["pimami-68"])).toBe("p-i-m-a-m-i");
    });

    it("mixed pickPattern draws both by-ear and by-tab", () => {
        const promptKeys = new Set(quiz("pickPattern", undefined, "mixed").map((question) => question.promptKey));
        expect(promptKeys).toEqual(new Set(["improv.q.pickPattern.byEar", "improv.q.pickPattern.byTab"]));
    });

    it("same seed → identical questions", () => {
        for (const [generatorId, direction] of [
            ["pickBasics", "mixed"],
            ["pickBasics", "altBass"],
            ["pickPattern", "by-ear"],
            ["pickPattern", "by-tab"],
        ] as const) {
            const params = { generatorId, direction, questionCount: 6, answerOptions: 4 };
            expect(generateChoiceQuiz(params, "determinism-seed")).toEqual(generateChoiceQuiz(params, "determinism-seed"));
        }
    });

    it("freshness: 60 draws give ≥6 unique questions per generator (by-ear alone ≥12 combos)", () => {
        // generateChoiceQuiz assigns ids per run ("<generator>:<index>"), so the
        // identity is prompt + values + answer, the same tuple questions.test.ts uses.
        const identity = (question: ChoiceQuestion) => `${question.promptKey}|${JSON.stringify(question.promptValues)}|${answer(question)}`;
        for (const generatorId of ["pickBasics", "pickPattern"] as const) {
            const seen = new Set<string>();
            for (let draw = 0; draw < 60; draw += 1) {
                for (const question of generateChoiceQuiz({ generatorId, questionCount: 4 }, `fresh:${generatorId}:${draw}`)) {
                    seen.add(identity(question));
                }
            }
            expect(seen.size, generatorId).toBeGreaterThanOrEqual(6);
        }
        const byEar = new Set<string>();
        for (let draw = 0; draw < 60; draw += 1) {
            for (const question of generateChoiceQuiz({ generatorId: "pickPattern", direction: "by-ear", questionCount: 4 }, `fresh-ear:${draw}`)) {
                byEar.add(identity(question));
            }
        }
        // Six patterns × four chords = 24 possible combos.
        expect(byEar.size).toBeGreaterThanOrEqual(12);
    });
});
