/**
 * Fingerstyle track: 14 modules in four stages — right hand and thumb,
 * arpeggio patterns, alternating bass (Travis picking), then pieces.
 * The order is a 1:1 transcription of
 * `gauntlet/fingerstyle-training/sources/fingerstyle-plan.md` (section 3)
 * and is guarded by fingerstyleCurriculum.test.ts. Do not reorder modules 1–11.
 *
 * Pure data on the shared engines: the pattern drill (PatternDrill.tsx over
 * data/improv/pickPatterns.ts + pickChords.ts) and the choice quiz
 * (lib/improv/pickQuestions.ts, round 3). Every pattern drill passes after
 * full loops at `targetBpm` or faster (the plan's tempo thresholds); a
 * verified (microphone) pass attests the rhythm of the hits, not string
 * accuracy — stated in every drill description (plan section 7).
 */

import type { ImprovExercise, ImprovModule } from "./curriculum";

/** Quiz thresholds of the track (plan section 3: the quizzes gate loosely — 6 of 8). */
const QUIZ = { questionCount: 8, requiredCorrect: 6, answerOptions: 4 } as const;

/** RequiredRuns of the plan's drills: full passes through all bars; the plan states no per-drill counts in phases 1–3, so the shared default applies. */
const DRILL_RUNS = 3;

function patternDrill(
    moduleId: string,
    suffix: string,
    patternId: string,
    chords: string[],
    targetBpm: number,
    options?: { nonGating?: boolean },
): ImprovExercise {
    return {
        id: `${moduleId}.${suffix}`,
        engine: "pattern-drill",
        nameKey: `improv.ex.${moduleId}.${suffix}.name`,
        descKey: `improv.ex.${moduleId}.${suffix}.desc`,
        params: {
            patternId,
            chords,
            // Start 15 BPM under the pass threshold, never under 40.
            defaultBpm: Math.max(40, targetBpm - 15),
            targetBpm,
            requiredRuns: DRILL_RUNS,
            nonGating: options?.nonGating,
        },
    };
}

function pickQuiz(
    moduleId: string,
    suffix: string,
    generatorId: "pickBasics" | "pickPattern",
    direction: string,
    options?: { nonGating?: boolean },
): ImprovExercise {
    return {
        id: `${moduleId}.${suffix}`,
        engine: "choice-quiz",
        nameKey: `improv.ex.${moduleId}.${suffix}.name`,
        descKey: `improv.ex.${moduleId}.${suffix}.desc`,
        params: { generatorId, ...QUIZ, direction, nonGating: options?.nonGating },
    };
}

const TAP_THE_BEAT = { labelKey: "improv.supplementary.tapTheBeat", href: "/rhythm/tap-beat" };

/** Stage IV of the triads track: melody on top (plan section 3, module 12's "L"). */
const MELODY_ON_TOP = { labelKey: "improv.supplementary.melodyOnTop", href: "/improv/triad-melody" };
const TRIAD_PAIRS = { labelKey: "improv.supplementary.triadPairs", href: "/improv/triad-pairs" };

function pieceDrill(
    moduleId: string,
    suffix: string,
    pieceId: string,
    targetBpm: number,
    options?: { nonGating?: boolean },
): ImprovExercise {
    return {
        id: `${moduleId}.${suffix}`,
        engine: "pattern-drill",
        nameKey: `improv.ex.${moduleId}.${suffix}.name`,
        descKey: `improv.ex.${moduleId}.${suffix}.desc`,
        params: {
            pieceId,
            // Start 15 BPM under the pass threshold, never under 40. Own-tempo studies sit on that floor.
            defaultBpm: Math.max(40, targetBpm - 15),
            targetBpm,
            requiredRuns: DRILL_RUNS,
            nonGating: options?.nonGating,
        },
    };
}

export const FINGERSTYLE_CURRICULUM: ImprovModule[] = [
    /* ─────────── Stage I: right hand and thumb ─────────── */
    {
        id: "fs-hand",
        order: 1,
        theoryKey: "improv.modules.fs-hand.theory",
        exercises: [
            pickQuiz("fs-hand", "e1", "pickBasics", "fingers"),
            // Em = every string open, so all four open-string plucks resolve.
            patternDrill("fs-hand", "e2", "open-pima", ["Em"], 60),
        ],
    },
    {
        id: "fs-thumb",
        order: 2,
        theoryKey: "improv.modules.fs-thumb.theory",
        supplementary: [TAP_THE_BEAT],
        exercises: [
            pickQuiz("fs-thumb", "e1", "pickBasics", "bass"),
            patternDrill("fs-thumb", "e2", "thumb-quarters", ["Em", "Am", "D", "G"], 70),
        ],
    },
    {
        id: "fs-arp-up",
        order: 3,
        theoryKey: "improv.modules.fs-arp-up.theory",
        exercises: [
            patternDrill("fs-arp-up", "e1", "pima-up", ["Am", "E"], 70),
            patternDrill("fs-arp-up", "e2", "pami-down", ["Am", "E"], 70),
            pickQuiz("fs-arp-up", "e3", "pickPattern", "by-ear", { nonGating: true }),
        ],
    },

    /* ─────────── Stage II: arpeggio patterns ─────────── */
    {
        id: "fs-planting",
        order: 4,
        theoryKey: "improv.modules.fs-planting.theory",
        exercises: [
            patternDrill("fs-planting", "e1", "pimami-68", ["Am"], 60),
            patternDrill("fs-planting", "e2", "pim-34", ["Am"], 80),
            pickQuiz("fs-planting", "e3", "pickBasics", "planting", { nonGating: true }),
        ],
    },
    {
        id: "fs-pinch",
        order: 5,
        theoryKey: "improv.modules.fs-pinch.theory",
        exercises: [
            patternDrill("fs-pinch", "e1", "block-chord", ["C", "G7"], 60),
            patternDrill("fs-pinch", "e2", "pinch-pa", ["C", "G7"], 70),
        ],
    },
    {
        id: "fs-arp-changes",
        order: 6,
        theoryKey: "improv.modules.fs-arp-changes.theory",
        exercises: [
            patternDrill("fs-arp-changes", "e1", "pimami-68", ["Am", "C", "D", "F"], 60),
            patternDrill("fs-arp-changes", "e2", "pima-up", ["C", "Am", "F", "G"], 80),
            pickQuiz("fs-arp-changes", "e3", "pickPattern", "by-tab", { nonGating: true }),
        ],
    },
    {
        id: "fs-im",
        order: 7,
        theoryKey: "improv.modules.fs-im.theory",
        exercises: [
            patternDrill("fs-im", "e1", "im-eighths", ["G"], 70),
            patternDrill("fs-im", "e2", "im-eighths-s2", ["G"], 70, { nonGating: true }),
        ],
    },

    /* ─────────── Stage III: alternating bass (Travis picking) ─────────── */
    {
        id: "fs-alt-bass",
        order: 8,
        theoryKey: "improv.modules.fs-alt-bass.theory",
        supplementary: [TAP_THE_BEAT],
        exercises: [
            patternDrill("fs-alt-bass", "e1", "alt-bass-quarters", ["C", "G", "D", "Am", "E"], 80),
            pickQuiz("fs-alt-bass", "e2", "pickBasics", "altBass"),
        ],
    },
    {
        id: "fs-travis-pinch",
        order: 9,
        theoryKey: "improv.modules.fs-travis-pinch.theory",
        exercises: [
            patternDrill("fs-travis-pinch", "e1", "pinch-beat1", ["C"], 70),
            patternDrill("fs-travis-pinch", "e2", "pinch-beat13", ["C"], 70),
        ],
    },
    {
        id: "fs-travis-sync",
        order: 10,
        theoryKey: "improv.modules.fs-travis-sync.theory",
        exercises: [
            patternDrill("fs-travis-sync", "e1", "travis-outside-in", ["C"], 60),
            patternDrill("fs-travis-sync", "e2", "travis-inside-out", ["C"], 60),
            pickQuiz("fs-travis-sync", "e3", "pickPattern", "by-ear", { nonGating: true }),
        ],
    },
    {
        id: "fs-travis-changes",
        order: 11,
        theoryKey: "improv.modules.fs-travis-changes.theory",
        exercises: [
            patternDrill("fs-travis-changes", "e1", "travis-outside-in", ["C", "G", "Am", "F"], 70),
            patternDrill("fs-travis-changes", "e2", "travis-outside-in", ["G", "Em", "C", "D"], 70),
            patternDrill("fs-travis-changes", "e3", "travis-outside-in-pinch", ["C", "G", "Am", "F"], 70, { nonGating: true }),
        ],
    },

    /* ─────────── Stage IV: melody and pieces ─────────── */
    {
        id: "fs-melody-bass",
        order: 12,
        theoryKey: "improv.modules.fs-melody-bass.theory",
        supplementary: [MELODY_ON_TOP, TRIAD_PAIRS],
        exercises: [
            pieceDrill("fs-melody-bass", "e1", "ode-to-joy", 60),
            pieceDrill("fs-melody-bass", "e2", "amazing-grace", 60),
            pieceDrill("fs-melody-bass", "e3", "scarborough-fair", 60, { nonGating: true }),
        ],
    },
    {
        id: "fs-studies",
        order: 13,
        theoryKey: "improv.modules.fs-studies.theory",
        exercises: [
            // Own tempo: targetBpm is the engine floor (40) and requiredRuns stays 3, so any tempo at or above 40 is a full pass.
            pieceDrill("fs-studies", "e1", "carulli-andantino-g", 40),
            pieceDrill("fs-studies", "e2", "tarrega-estudio-em", 40),
            pieceDrill("fs-studies", "e3", "aguado-estudio-am", 40, { nonGating: true }),
        ],
    },
    {
        id: "fs-travis-tune",
        order: 14,
        theoryKey: "improv.modules.fs-travis-tune.theory",
        // Plan section 3 names a tab-browser link. The app has no such route (/scores is the score viewer), so the link is omitted.
        exercises: [
            pieceDrill("fs-travis-tune", "e1", "oh-susanna", 60),
            pieceDrill("fs-travis-tune", "e2", "wildwood-flower", 60, { nonGating: true }),
        ],
    },
];
