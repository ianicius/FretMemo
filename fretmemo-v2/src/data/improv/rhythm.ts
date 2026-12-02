/**
 * Rhythm track data: 12 modules in four stages (pulse, 4/4 strumming,
 * other grids, syncopation and changes). Order is the section 3 table of
 * gauntlet/rhythm-training/sources/rhythm-plan.md, guarded by
 * rhythmCurriculum.test.ts.
 *
 * Not registered in TRACKS and not on the Learn map. Every drill verifies
 * by tap until the phase-0 guitar decision. The ballad extra keeps its
 * preset id and is not described here as a twelve-beat meter.
 */

import type { ChoiceGeneratorId } from "@/lib/improv/questions";
import type { ImprovExercise, ImprovModule, RhythmDrillParams } from "./curriculum";

const QUIZ = { questionCount: 8, requiredCorrect: 6, answerOptions: 4 } as const;
const READING_RUNS = 2;
const STRUM_RUNS = 3;

const TAP_THE_BEAT = { labelKey: "improv.supplementary.tapTheBeat", href: "/rhythm/tap-beat" };
const BLUES_SHUFFLE = { labelKey: "improv.supplementary.bluesShuffle", href: "/improv/blues-shuffle" };

function drill(
    moduleId: string,
    suffix: string,
    sourceId: string,
    bpm: number,
    requiredRuns: number,
    options?: { nonGating?: boolean; echo?: boolean; chords?: string[] },
): ImprovExercise {
    const params: RhythmDrillParams = {
        sourceId,
        bpm,
        bars: 4,
        requiredRuns,
        verify: "tap",
        echo: options?.echo,
        chords: options?.chords,
        nonGating: options?.nonGating,
    };
    return {
        id: `${moduleId}.${suffix}`,
        engine: "rhythm-drill",
        nameKey: `improv.ex.${moduleId}.${suffix}.name`,
        descKey: `improv.ex.${moduleId}.${suffix}.desc`,
        params,
    };
}

function quiz(
    moduleId: string,
    suffix: string,
    direction: "duration" | "count" | "rest",
    options?: { nonGating?: boolean },
): ImprovExercise {
    const generatorId: ChoiceGeneratorId = "rhythmValues";
    return {
        id: `${moduleId}.${suffix}`,
        engine: "choice-quiz",
        nameKey: `improv.ex.${moduleId}.${suffix}.name`,
        descKey: `improv.ex.${moduleId}.${suffix}.desc`,
        params: {
            generatorId,
            ...QUIZ,
            direction,
            nonGating: options?.nonGating,
        },
    };
}

export const RHYTHM_CURRICULUM: ImprovModule[] = [
    {
        id: "rh-quarters",
        order: 1,
        theoryKey: "improv.modules.rh-quarters.theory",
        supplementary: [TAP_THE_BEAT],
        exercises: [
            quiz("rh-quarters", "e1", "duration"),
            drill("rh-quarters", "e2", "rr-l1-quarters-a", 72, READING_RUNS),
            drill("rh-quarters", "e3", "rr-l1-quarters-b", 72, READING_RUNS),
        ],
    },
    {
        id: "rh-eighths",
        order: 2,
        theoryKey: "improv.modules.rh-eighths.theory",
        exercises: [
            drill("rh-eighths", "e1", "rr-l2-eighths-a", 72, READING_RUNS),
            drill("rh-eighths", "e2", "rr-l2-eighths-b", 72, READING_RUNS),
            quiz("rh-eighths", "e3", "count", { nonGating: true }),
        ],
    },
    {
        id: "rh-motion",
        order: 3,
        theoryKey: "improv.modules.rh-motion.theory",
        exercises: [
            drill("rh-motion", "e1", "basic-down", 72, STRUM_RUNS),
            drill("rh-motion", "e2", "straight-eights", 72, STRUM_RUNS),
        ],
    },
    {
        id: "rh-folk",
        order: 4,
        theoryKey: "improv.modules.rh-folk.theory",
        exercises: [
            drill("rh-folk", "e1", "folk-strum", 80, STRUM_RUNS),
            quiz("rh-folk", "e2", "rest", { nonGating: true }),
        ],
    },
    {
        id: "rh-mute",
        order: 5,
        theoryKey: "improv.modules.rh-mute.theory",
        exercises: [
            drill("rh-mute", "e1", "pop-rock", 72, STRUM_RUNS),
            drill("rh-mute", "e2", "island", 72, STRUM_RUNS, { nonGating: true }),
            drill("rh-mute", "e3", "reggae-offbeat", 72, STRUM_RUNS, { nonGating: true }),
        ],
    },
    {
        id: "rh-sixteenths",
        order: 6,
        theoryKey: "improv.modules.rh-sixteenths.theory",
        exercises: [
            drill("rh-sixteenths", "e1", "rr-l3-sixteenth-a", 60, READING_RUNS),
            drill("rh-sixteenths", "e2", "rr-l3-sixteenth-b", 60, READING_RUNS),
            drill("rh-sixteenths", "e3", "sixteenth-flow", 60, STRUM_RUNS),
            drill("rh-sixteenths", "e4", "funk-16th", 60, STRUM_RUNS, { nonGating: true }),
        ],
    },
    {
        id: "rh-dotted",
        order: 7,
        theoryKey: "improv.modules.rh-dotted.theory",
        exercises: [
            drill("rh-dotted", "e1", "rr-l4-dotted-a", 66, READING_RUNS),
            drill("rh-dotted", "e2", "rr-l4-dotted-b", 66, READING_RUNS),
        ],
    },
    {
        id: "rh-triplets",
        order: 8,
        theoryKey: "improv.modules.rh-triplets.theory",
        supplementary: [BLUES_SHUFFLE],
        exercises: [
            drill("rh-triplets", "e1", "rr-l5-triplets-a", 72, READING_RUNS),
            drill("rh-triplets", "e2", "rr-l5-triplets-b", 72, READING_RUNS),
            drill("rh-triplets", "e3", "shuffle-blues", 80, STRUM_RUNS),
        ],
    },
    {
        id: "rh-compound",
        order: 9,
        theoryKey: "improv.modules.rh-compound.theory",
        exercises: [
            drill("rh-compound", "e1", "rr-l6-compound-a", 60, READING_RUNS),
            drill("rh-compound", "e2", "rr-l6-compound-b", 60, READING_RUNS),
            drill("rh-compound", "e3", "rr-waltz-quarters", 72, READING_RUNS),
            drill("rh-compound", "e4", "ballad-12-8", 60, STRUM_RUNS, { nonGating: true }),
        ],
    },
    {
        id: "rh-sync",
        order: 10,
        theoryKey: "improv.modules.rh-sync.theory",
        exercises: [
            drill("rh-sync", "e1", "rr-push-one", 72, READING_RUNS),
            drill("rh-sync", "e2", "rr-push-three", 72, READING_RUNS),
            drill("rh-sync", "e3", "syncopated", 72, STRUM_RUNS),
        ],
    },
    {
        id: "rh-echo",
        order: 11,
        theoryKey: "improv.modules.rh-echo.theory",
        exercises: [
            drill("rh-echo", "e1", "straight-8-rock", 76, STRUM_RUNS, { echo: true }),
            drill("rh-echo", "e2", "shuffle-blues", 80, STRUM_RUNS, { echo: true }),
            drill("rh-echo", "e3", "reggae-offbeat", 72, STRUM_RUNS, { echo: true, nonGating: true }),
        ],
    },
    {
        id: "rh-changes",
        order: 12,
        theoryKey: "improv.modules.rh-changes.theory",
        exercises: [
            drill("rh-changes", "e1", "folk-strum", 72, STRUM_RUNS, { chords: ["C", "G", "Am", "F"] }),
        ],
    },
];
