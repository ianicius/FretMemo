import { describe, expect, it } from "vitest";
import en from "@/locales/en/translation.json";
import pl from "@/locales/pl/translation.json";
import { FINGERSTYLE_CURRICULUM } from "../fingerstyle";
import { isNonGating, type ChoiceQuizParams, type PatternDrillParams } from "../curriculum";
import { PICK_CHORDS } from "../pickChords";
import { PICK_PATTERNS } from "../pickPatterns";
import { ALL_MODULES, getTrack } from "../tracks";

/** Order of the fingerstyle track (gauntlet/fingerstyle-training/sources/fingerstyle-plan.md, section 3). Modules 12–14 join with the PickPiece data in phase 6. */
const EXPECTED_ORDER = [
    "fs-hand",
    "fs-thumb",
    "fs-arp-up",
    "fs-planting",
    "fs-pinch",
    "fs-arp-changes",
    "fs-im",
    "fs-alt-bass",
    "fs-travis-pinch",
    "fs-travis-sync",
    "fs-travis-changes",
];

/** Valid quiz directions of the round-3 generators (lib/improv/pickQuestions.ts). */
const PICK_DIRECTIONS: Record<string, string[]> = {
    pickBasics: ["fingers", "bass", "altBass", "planting"],
    pickPattern: ["by-ear", "by-tab"],
};

/** Plan section 7: every drill description states what a verified pass attests. */
const RHYTHM_ATTESTATION = {
    pl: "Zweryfikowane zaliczenie potwierdza rytm uderzeń, nie poprawność strun.",
    en: "A verified pass attests the rhythm of the hits, not string accuracy.",
};

/**
 * The plan's gating split (section 3 tables): the DODATKOWE column, and
 * nothing else, is non-gating. Round 4 revision guard — the module 8 quiz
 * stands in the BRAMKUJĄCE column, so it gates.
 */
const EXPECTED_NON_GATING: Record<string, string[]> = {
    "fs-hand": [],
    "fs-thumb": [],
    "fs-arp-up": ["fs-arp-up.e3"],
    "fs-planting": ["fs-planting.e3"],
    "fs-pinch": [],
    "fs-arp-changes": ["fs-arp-changes.e3"],
    "fs-im": ["fs-im.e2"],
    "fs-alt-bass": [],
    "fs-travis-pinch": [],
    "fs-travis-sync": ["fs-travis-sync.e3"],
    "fs-travis-changes": ["fs-travis-changes.e3"],
};

/** Gating exercises per module (plan section 3, BRAMKUJĄCE column). */
const EXPECTED_GATING_COUNT: Record<string, number> = {
    "fs-hand": 2,
    "fs-thumb": 2,
    "fs-arp-up": 2,
    "fs-planting": 2,
    "fs-pinch": 2,
    "fs-arp-changes": 2,
    "fs-im": 1,
    "fs-alt-bass": 2,
    "fs-travis-pinch": 2,
    "fs-travis-sync": 2,
    "fs-travis-changes": 2,
};

const exercises = FINGERSTYLE_CURRICULUM.flatMap((module) => module.exercises);
const drills = exercises.filter((exercise) => exercise.engine === "pattern-drill");
const quizzes = exercises.filter((exercise) => exercise.engine === "choice-quiz");

const modulesMap = (locale: { improv: { modules: Record<string, { name: string; term: string; theory: string }> } }) => locale.improv.modules;
const exMap = (locale: { improv: { ex: Record<string, { name: string; desc: string }> } }) => locale.improv.ex;

describe("fingerstyle curriculum", () => {
    it("has 11 modules in the planned order, each with a gating exercise, in its own track", () => {
        expect(FINGERSTYLE_CURRICULUM.map((module) => module.id)).toEqual(EXPECTED_ORDER);
        expect(getTrack("fingerstyle")?.modules).toBe(FINGERSTYLE_CURRICULUM);
        const ids = exercises.map((exercise) => exercise.id);
        expect(new Set(ids).size).toBe(ids.length);
        FINGERSTYLE_CURRICULUM.forEach((module, index) => {
            expect(module.order, module.id).toBe(index + 1);
            expect(module.theoryKey).toBe(`improv.modules.${module.id}.theory`);
            expect(module.exercises.every((exercise) => exercise.id.startsWith(`${module.id}.`)), module.id).toBe(true);
            expect(module.exercises.some((exercise) => !isNonGating(exercise)), module.id).toBe(true);
        });
    });

    it("splits gating from extra exercises exactly as the plan's tables do (only the DODATKOWE column is non-gating)", () => {
        expect(Object.keys(EXPECTED_NON_GATING)).toEqual(EXPECTED_ORDER);
        expect(Object.keys(EXPECTED_GATING_COUNT)).toEqual(EXPECTED_ORDER);
        for (const module of FINGERSTYLE_CURRICULUM) {
            const expectedExtras = EXPECTED_NON_GATING[module.id];
            // Each exercise either sits in the plan's extra column or gates — there is no third state.
            for (const exercise of module.exercises) {
                expect(isNonGating(exercise), exercise.id).toBe(expectedExtras.includes(exercise.id));
            }
            const extras = module.exercises.filter((exercise) => isNonGating(exercise)).map((exercise) => exercise.id).sort();
            expect(extras, module.id).toEqual(expectedExtras);
            const gating = module.exercises.filter((exercise) => !isNonGating(exercise)).length;
            expect(gating, module.id).toBe(EXPECTED_GATING_COUNT[module.id]);
        }
        // The wording follows the data: a description calls its exercise extra exactly when it is non-gating.
        const locales = { pl, en };
        const extraMarker = { pl: "dodatkow", en: "extra practice" };
        for (const key of ["pl", "en"] as const) {
            const ex = exMap(locales[key]);
            for (const exercise of exercises) {
                const mentionsExtra = ex[exercise.id]?.desc.toLowerCase().includes(extraMarker[key]);
                expect(mentionsExtra, `${key} ${exercise.id}`).toBe(isNonGating(exercise));
            }
        }
    });

    it("keeps every pattern drill inside the pattern and chord libraries, with the plan's tempo thresholds", () => {
        expect(drills.length).toBeGreaterThan(0);
        for (const exercise of drills) {
            const params = exercise.params as PatternDrillParams;
            expect(params.patternId, exercise.id).toBeTruthy();
            expect(PICK_PATTERNS[params.patternId as string], exercise.id).toBeDefined();
            expect(params.chords?.length ?? 0, exercise.id).toBeGreaterThan(0);
            for (const chord of params.chords ?? []) {
                expect(PICK_CHORDS[chord], `${exercise.id} chord ${chord}`).toBeDefined();
            }
            // defaultBpm = targetBpm − 15, floored at 40; a run needs the target tempo.
            expect(params.defaultBpm).toBe(Math.max(40, params.targetBpm - 15));
            expect(params.requiredRuns).toBeGreaterThanOrEqual(1);
        }
    });

    it("asks the pick quizzes with fixed thresholds and valid round-3 directions", () => {
        expect(quizzes.length).toBeGreaterThan(0);
        for (const exercise of quizzes) {
            const params = exercise.params as ChoiceQuizParams;
            expect(["pickBasics", "pickPattern"], exercise.id).toContain(params.generatorId);
            const directions = PICK_DIRECTIONS[params.generatorId] as string[];
            expect(params.direction, exercise.id).toBeTruthy();
            expect(directions, exercise.id).toContain(params.direction);
            expect(params.questionCount, exercise.id).toBe(8);
            expect(params.requiredCorrect, exercise.id).toBe(6);
            expect(params.answerOptions, exercise.id).toBe(4);
        }
    });

    it("keeps exercise ids unique across all six tracks", () => {
        const allIds = ALL_MODULES.flatMap((module) => module.exercises.map((exercise) => exercise.id));
        expect(new Set(allIds).size).toBe(allIds.length);
    });

    it("resolves every module and exercise entry in both locales (plan section 7 rhythm attestation in every drill)", () => {
        const locales = { pl, en };
        for (const key of ["pl", "en"] as const) {
            const locale = locales[key];
            const modules = modulesMap(locale);
            const ex = exMap(locale);
            for (const module of FINGERSTYLE_CURRICULUM) {
                const entry = modules[module.id];
                expect(entry?.name, `${key} module ${module.id}`).toBeTruthy();
                expect(entry?.term, `${key} module ${module.id}`).toBeTruthy();
                expect(entry?.theory, `${key} module ${module.id}`).toBeTruthy();
                for (const exercise of module.exercises) {
                    expect(ex[exercise.id]?.name, `${key} ${exercise.id}`).toBeTruthy();
                    expect(ex[exercise.id]?.desc, `${key} ${exercise.id}`).toBeTruthy();
                    if (exercise.engine === "pattern-drill") {
                        // Extras keep their "extra practice" trailing sentence; the attestation must simply be present.
                        expect(ex[exercise.id]?.desc.includes(RHYTHM_ATTESTATION[key]), `${key} ${exercise.id}`).toBe(true);
                    }
                }
            }
        }
    });
});
