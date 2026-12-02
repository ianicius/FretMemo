import { describe, expect, it } from "vitest";
import en from "@/locales/en/translation.json";
import pl from "@/locales/pl/translation.json";
import { FINGERSTYLE_CURRICULUM } from "../fingerstyle";
import { isNonGating, type ChoiceQuizParams, type PatternDrillParams } from "../curriculum";
import { PICK_CHORDS } from "../pickChords";
import { PICK_PATTERNS } from "../pickPatterns";
import { PICK_PIECES } from "../pickPieces";
import { ALL_MODULES, getTrack } from "../tracks";

/** Order of the fingerstyle track, read from gauntlet/fingerstyle-training/sources/fingerstyle-plan.md section 3 (modules 1–14). */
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
    "fs-melody-bass",
    "fs-studies",
    "fs-travis-tune",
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
    "fs-melody-bass": ["fs-melody-bass.e3"],
    "fs-studies": ["fs-studies.e3"],
    "fs-travis-tune": ["fs-travis-tune.e2"],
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
    "fs-melody-bass": 2,
    "fs-studies": 2,
    "fs-travis-tune": 1,
};

/**
 * The BRAMKUJĄCE and DODATKOWE cells of the plan's tables (section 3,
 * stages I–IV), read from the plan itself — not from fingerstyle.ts. A
 * module's exercises stand in cell order: the gating cell first, then the
 * DODATKOWE cell. Reading rules: the tempo in parentheses is the pass
 * threshold (targetBpm); chords joined by a dash or a comma run one per bar,
 * so "na Am i E" is the two one-bar chords Am and E; a quiz cell names its
 * generator or its direction ("ze słuchu" = by-ear, "z zapisu" = by-tab),
 * and a direction belongs to one generator (plan 5.3); "L" is a link, not an
 * exercise, and "—" is nothing. Where a cell names no chord, tempo or
 * pattern, the entry takes the one stated earlier in the row and the comment
 * above says so. Stage IV pieces come from the repertoire table in the same
 * section: gating titles first, then the DODATKOWE title. "Tempo własne"
 * is targetBpm 40 (the engine floor) with the shared requiredRuns of 3.
 */
type PlanExercise =
    | { patternId: string; chords: string[]; targetBpm: number; extra?: true }
    | { quiz: [generatorId: "pickBasics" | "pickPattern", direction: string]; gating: boolean }
    | { pieceId: string; targetBpm: number; extra?: true };

interface PlanModule {
    exercises: PlanExercise[];
    /** The "L" entry of the DODATKOWE cell, when the cell has one. */
    link?: string;
    /** Several "L" targets, when the cell names more than one existing route. */
    links?: string[];
}

const PLAN_MODULES: Record<string, PlanModule> = {
    /* ─────────── Stage I: right hand and thumb ─────────── */
    "fs-hand": {
        // Gating: Q pickBasics - which finger plays which string; W open strings p-i-m-a (60). The cell names no chord: Em, on which all four open strings sound.
        exercises: [
            { quiz: ["pickBasics", "fingers"], gating: true },
            { patternId: "open-pima", chords: ["Em"], targetBpm: 60 },
        ],
    },
    "fs-thumb": {
        // Gating: Q pickBasics - the bass string of the chord; W thumb in quarters through Em-Am-D-G (70). Extra: L "Tap the Beat".
        exercises: [
            { quiz: ["pickBasics", "bass"], gating: true },
            { patternId: "thumb-quarters", chords: ["Em", "Am", "D", "G"], targetBpm: 70 },
        ],
        link: "/rhythm/tap-beat",
    },
    "fs-arp-up": {
        // Gating: W p-i-m-a on Am and E (70); W p-a-m-i (70) - the cell names no chord: the Am and E of the first drill. Extra: Q recognise the pattern by ear.
        exercises: [
            { patternId: "pima-up", chords: ["Am", "E"], targetBpm: 70 },
            { patternId: "pami-down", chords: ["Am", "E"], targetBpm: 70 },
            { quiz: ["pickPattern", "by-ear"], gating: false },
        ],
    },

    /* ─────────── Stage II: arpeggio patterns ─────────── */
    "fs-planting": {
        // Gating: W p-i-m-a-m-i in 6/8 on Am (60); W p-i-m in 3/4 (80) - the cell names no chord: the Am of the first drill. Extra: Q pickBasics - which planting when.
        exercises: [
            { patternId: "pimami-68", chords: ["Am"], targetBpm: 60 },
            { patternId: "pim-34", chords: ["Am"], targetBpm: 80 },
            { quiz: ["pickBasics", "planting"], gating: false },
        ],
    },
    "fs-pinch": {
        // Gating: W block chords on C-G7 (60); W p+a, then i-m (70) - the cell names no chord: the C and G7 of the first drill. Extra: none.
        exercises: [
            { patternId: "block-chord", chords: ["C", "G7"], targetBpm: 60 },
            { patternId: "pinch-pa", chords: ["C", "G7"], targetBpm: 70 },
        ],
    },
    "fs-arp-changes": {
        // Gating: W p-i-m-a-m-i through Am-C-D-F (60); W p-i-m-a through C-Am-F-G (80). Extra: Q recognise the pattern from notation.
        exercises: [
            { patternId: "pimami-68", chords: ["Am", "C", "D", "F"], targetBpm: 60 },
            { patternId: "pima-up", chords: ["C", "Am", "F", "G"], targetBpm: 80 },
            { quiz: ["pickPattern", "by-tab"], gating: false },
        ],
    },
    "fs-im": {
        // Gating: W i-m in eighths on string 1 over the bass (70) - the cell names no chord: G. Extra: W the same on string 2 - no chord or tempo in the cell: G and 70 of the gating drill.
        exercises: [
            { patternId: "im-eighths", chords: ["G"], targetBpm: 70 },
            { patternId: "im-eighths-s2", chords: ["G"], targetBpm: 70, extra: true },
        ],
    },

    /* ─────────── Stage III: alternating bass (Travis picking) ─────────── */
    "fs-alt-bass": {
        // Gating: W alternating bass on C, G, D, Am, E (80); Q pickBasics - the chord's bass-string order. Extra: L "Tap the Beat" only.
        exercises: [
            { patternId: "alt-bass-quarters", chords: ["C", "G", "D", "Am", "E"], targetBpm: 80 },
            { quiz: ["pickBasics", "altBass"], gating: true },
        ],
        link: "/rhythm/tap-beat",
    },
    "fs-travis-pinch": {
        // Gating: W a pinch on beat one (70); W on beats one and three (70) - the cells name no chord: C for both.
        exercises: [
            { patternId: "pinch-beat1", chords: ["C"], targetBpm: 70 },
            { patternId: "pinch-beat13", chords: ["C"], targetBpm: 70 },
        ],
    },
    "fs-travis-sync": {
        // Gating: W outside-in on C (60); W inside-out on C (60). Extra: Q recognise the pattern by ear.
        exercises: [
            { patternId: "travis-outside-in", chords: ["C"], targetBpm: 60 },
            { patternId: "travis-inside-out", chords: ["C"], targetBpm: 60 },
            { quiz: ["pickPattern", "by-ear"], gating: false },
        ],
    },
    "fs-travis-changes": {
        // Gating: W outside-in through C-G-Am-F (70); W through G-Em-C-D (70) - the cell names no pattern: outside-in of the first drill. Extra: W with a pinch at the top of the bar - no chord or tempo in the cell: C-G-Am-F and 70 of the first drill.
        exercises: [
            { patternId: "travis-outside-in", chords: ["C", "G", "Am", "F"], targetBpm: 70 },
            { patternId: "travis-outside-in", chords: ["G", "Em", "C", "D"], targetBpm: 70 },
            { patternId: "travis-outside-in-pinch", chords: ["C", "G", "Am", "F"], targetBpm: 70, extra: true },
        ],
    },

    /* ─────────── Stage IV: melody and pieces (plan section 3, repertoire table) ─────────── */
    "fs-melody-bass": {
        // Gating: U two traditional melodies over a bass on beat 1 (60) — Ode to Joy (4/4), Amazing Grace (3/4).
        // Extra: Scarborough Fair (3/4). L: triads modules about a melody on top — triad-melody and triad-pairs.
        exercises: [
            { pieceId: "ode-to-joy", targetBpm: 60 },
            { pieceId: "amazing-grace", targetBpm: 60 },
            { pieceId: "scarborough-fair", targetBpm: 60, extra: true },
        ],
        links: ["/improv/triad-melody", "/improv/triad-pairs"],
    },
    "fs-studies": {
        // Gating: two of the three etudes — Carulli Andantino in G, Tárrega etude in e minor.
        // Own tempo, pass = 3 full runs: targetBpm 40, so any tempo at or above 40 is a full pass.
        // Extra: the third etude, Aguado in a minor.
        exercises: [
            { pieceId: "carulli-andantino-g", targetBpm: 40 },
            { pieceId: "tarrega-estudio-em", targetBpm: 40 },
            { pieceId: "aguado-estudio-am", targetBpm: 40, extra: true },
        ],
    },
    "fs-travis-tune": {
        // Gating: U one traditional piece in a Travis setting (60) — Oh! Susanna (Foster, 1848).
        // Extra: U a second piece — Wildwood Flower (1860).
        // The plan's "link do przeglądarki tabulatur" is omitted: no tab-browser route exists (/scores is the score viewer).
        exercises: [
            { pieceId: "oh-susanna", targetBpm: 60 },
            { pieceId: "wildwood-flower", targetBpm: 60, extra: true },
        ],
    },
};

const exercises = FINGERSTYLE_CURRICULUM.flatMap((module) => module.exercises);
const drills = exercises.filter((exercise) => exercise.engine === "pattern-drill");
const quizzes = exercises.filter((exercise) => exercise.engine === "choice-quiz");

const modulesMap = (locale: { improv: { modules: Record<string, { name: string; term: string; theory: string }> } }) => locale.improv.modules;
const exMap = (locale: { improv: { ex: Record<string, { name: string; desc: string }> } }) => locale.improv.ex;

describe("fingerstyle curriculum", () => {
    it("has 14 modules in the planned order, each with a gating exercise, in its own track", () => {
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
            if (params.pieceId) {
                expect(PICK_PIECES[params.pieceId], exercise.id).toBeDefined();
                expect(params.patternId, exercise.id).toBeUndefined();
                expect(params.chords, exercise.id).toBeUndefined();
            } else {
                expect(params.patternId, exercise.id).toBeTruthy();
                expect(PICK_PATTERNS[params.patternId as string], exercise.id).toBeDefined();
                expect(params.chords?.length ?? 0, exercise.id).toBeGreaterThan(0);
                for (const chord of params.chords ?? []) {
                    expect(PICK_CHORDS[chord], `${exercise.id} chord ${chord}`).toBeDefined();
                }
            }
            // defaultBpm = targetBpm − 15, floored at 40; a run needs the target tempo.
            expect(params.defaultBpm).toBe(Math.max(40, params.targetBpm - 15));
            expect(params.requiredRuns).toBeGreaterThanOrEqual(1);
        }
    });

    it("pins every drill, quiz and piece of modules 1–14 to the plan's tables (section 3, stages I–IV)", () => {
        expect(Object.keys(PLAN_MODULES)).toEqual(EXPECTED_ORDER);
        for (const module of FINGERSTYLE_CURRICULUM) {
            const plan = PLAN_MODULES[module.id] as PlanModule;
            expect(module.exercises, module.id).toHaveLength(plan.exercises.length);
            // An "L" cell is a link and no exercise; a "—" cell adds nothing.
            const expectedLinks = plan.links ?? (plan.link ? [plan.link] : []);
            expect((module.supplementary ?? []).map((link) => link.href), `${module.id} links`).toEqual(expectedLinks);
            module.exercises.forEach((exercise, index) => {
                const cell = plan.exercises[index] as PlanExercise;
                const at = `${module.id} exercise ${index + 1}`;
                if ("quiz" in cell) {
                    const [generatorId, direction] = cell.quiz;
                    expect(exercise.engine, at).toBe("choice-quiz");
                    const params = exercise.params as ChoiceQuizParams;
                    expect(params.generatorId, at).toBe(generatorId);
                    expect(params.direction, at).toBe(direction);
                    // A quiz gates in the BRAMKUJĄCE column and is extra in the DODATKOWE one.
                    expect(isNonGating(exercise), at).toBe(!cell.gating);
                    return;
                }
                expect(exercise.engine, at).toBe("pattern-drill");
                const params = exercise.params as PatternDrillParams;
                if ("pieceId" in cell) {
                    expect(params.pieceId, at).toBe(cell.pieceId);
                    expect(params.targetBpm, at).toBe(cell.targetBpm);
                    expect(isNonGating(exercise), at).toBe(Boolean(cell.extra));
                    return;
                }
                expect(params.patternId, at).toBe(cell.patternId);
                expect(params.chords, at).toEqual(cell.chords);
                expect(params.targetBpm, at).toBe(cell.targetBpm);
                expect(isNonGating(exercise), at).toBe(Boolean(cell.extra));
            });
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
