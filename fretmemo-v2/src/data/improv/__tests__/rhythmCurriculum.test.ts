import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { listChoiceGeneratorIds } from "@/lib/improv/questions";
import { BLUES_CURRICULUM } from "../blues";
import { CURRICULUM, isNonGating, type ChoiceQuizParams, type RhythmDrillParams } from "../curriculum";
import { EAR_CURRICULUM } from "../ear";
import { FINGERSTYLE_CURRICULUM } from "../fingerstyle";
import { RHYTHM_CURRICULUM } from "../rhythm";
import { SEVENTHS_CURRICULUM } from "../sevenths";
import { TRIADS_CURRICULUM } from "../triads";

/**
 * Twelve-module order from gauntlet/rhythm-training/sources/rhythm-plan.md
 * section 3. Tempos the plan left blank: the two sync cells match the strum
 * in that module (72); the straight-8 echo uses the Dojo default (76).
 */
const EXPECTED_ORDER = [
    "rh-quarters",
    "rh-eighths",
    "rh-motion",
    "rh-folk",
    "rh-mute",
    "rh-sixteenths",
    "rh-dotted",
    "rh-triplets",
    "rh-compound",
    "rh-sync",
    "rh-echo",
    "rh-changes",
];

/** Reading cells gate on two runs. Strum and groove gate on three. verify stays tap. */
type DrillCell = {
    sourceId: string;
    bpm: number;
    runs: 2 | 3;
    echo?: true;
    chords?: string[];
    extra?: true;
};

type QuizCell = {
    direction: "duration" | "count" | "rest";
    extra?: true;
};

type PlanCell = DrillCell | QuizCell;

interface PlanModule {
    exercises: PlanCell[];
    supplementary?: Array<{ labelKey: string; href: string }>;
}

const PLAN: Record<string, PlanModule> = {
    "rh-quarters": {
        exercises: [
            { direction: "duration" },
            { sourceId: "rr-l1-quarters-a", bpm: 72, runs: 2 },
            { sourceId: "rr-l1-quarters-b", bpm: 72, runs: 2 },
        ],
        supplementary: [{ labelKey: "improv.supplementary.tapTheBeat", href: "/rhythm/tap-beat" }],
    },
    "rh-eighths": {
        exercises: [
            { sourceId: "rr-l2-eighths-a", bpm: 72, runs: 2 },
            { sourceId: "rr-l2-eighths-b", bpm: 72, runs: 2 },
            { direction: "count", extra: true },
        ],
    },
    "rh-motion": {
        exercises: [
            { sourceId: "basic-down", bpm: 72, runs: 3 },
            { sourceId: "straight-eights", bpm: 72, runs: 3 },
        ],
    },
    "rh-folk": {
        exercises: [
            { sourceId: "folk-strum", bpm: 80, runs: 3 },
            { direction: "rest", extra: true },
        ],
    },
    "rh-mute": {
        exercises: [
            { sourceId: "pop-rock", bpm: 72, runs: 3 },
            { sourceId: "island", bpm: 72, runs: 3, extra: true },
            { sourceId: "reggae-offbeat", bpm: 72, runs: 3, extra: true },
        ],
    },
    "rh-sixteenths": {
        exercises: [
            { sourceId: "rr-l3-sixteenth-a", bpm: 60, runs: 2 },
            { sourceId: "rr-l3-sixteenth-b", bpm: 60, runs: 2 },
            { sourceId: "sixteenth-flow", bpm: 60, runs: 3 },
            { sourceId: "funk-16th", bpm: 60, runs: 3, extra: true },
        ],
    },
    "rh-dotted": {
        exercises: [
            { sourceId: "rr-l4-dotted-a", bpm: 66, runs: 2 },
            { sourceId: "rr-l4-dotted-b", bpm: 66, runs: 2 },
        ],
    },
    "rh-triplets": {
        exercises: [
            { sourceId: "rr-l5-triplets-a", bpm: 72, runs: 2 },
            { sourceId: "rr-l5-triplets-b", bpm: 72, runs: 2 },
            { sourceId: "shuffle-blues", bpm: 80, runs: 3 },
        ],
        supplementary: [{ labelKey: "improv.supplementary.bluesShuffle", href: "/improv/blues-shuffle" }],
    },
    "rh-compound": {
        exercises: [
            { sourceId: "rr-l6-compound-a", bpm: 60, runs: 2 },
            { sourceId: "rr-l6-compound-b", bpm: 60, runs: 2 },
            { sourceId: "rr-waltz-quarters", bpm: 72, runs: 2 },
            { sourceId: "ballad-12-8", bpm: 60, runs: 3, extra: true },
        ],
    },
    "rh-sync": {
        exercises: [
            { sourceId: "rr-push-one", bpm: 72, runs: 2 },
            { sourceId: "rr-push-three", bpm: 72, runs: 2 },
            { sourceId: "syncopated", bpm: 72, runs: 3 },
        ],
    },
    "rh-echo": {
        exercises: [
            { sourceId: "straight-8-rock", bpm: 76, runs: 3, echo: true },
            { sourceId: "shuffle-blues", bpm: 80, runs: 3, echo: true },
            { sourceId: "reggae-offbeat", bpm: 72, runs: 3, echo: true, extra: true },
        ],
    },
    "rh-changes": {
        exercises: [
            { sourceId: "folk-strum", bpm: 72, runs: 3, chords: ["C", "G", "Am", "F"] },
        ],
    },
};

/** Gating rhythm-drill sources from the plan's BRAMKUJĄCE column. Each must appear on an exercise that is not nonGating. */
const GATING_SOURCE_IDS = [
    "rr-l1-quarters-a",
    "rr-l1-quarters-b",
    "rr-l2-eighths-a",
    "rr-l2-eighths-b",
    "basic-down",
    "straight-eights",
    "folk-strum",
    "pop-rock",
    "rr-l3-sixteenth-a",
    "rr-l3-sixteenth-b",
    "sixteenth-flow",
    "rr-l4-dotted-a",
    "rr-l4-dotted-b",
    "rr-l5-triplets-a",
    "rr-l5-triplets-b",
    "shuffle-blues",
    "rr-l6-compound-a",
    "rr-l6-compound-b",
    "rr-waltz-quarters",
    "rr-push-one",
    "rr-push-three",
    "syncopated",
    "straight-8-rock",
];

type DrillParams = RhythmDrillParams & { nonGating?: boolean };

function isQuizCell(cell: PlanCell): cell is QuizCell {
    return "direction" in cell;
}

const exercises = RHYTHM_CURRICULUM.flatMap((module) => module.exercises);
const drills = exercises.filter((exercise) => exercise.engine === "rhythm-drill");

describe("rhythm curriculum", () => {
    it("lists the twelve modules in plan order, each with a gating exercise", () => {
        expect(RHYTHM_CURRICULUM.map((module) => module.id)).toEqual(EXPECTED_ORDER);
        expect(new Set(RHYTHM_CURRICULUM.map((module) => module.id)).size).toBe(RHYTHM_CURRICULUM.length);
        RHYTHM_CURRICULUM.forEach((module, index) => {
            expect(module.order, module.id).toBe(index + 1);
            expect(module.theoryKey, module.id).toBe(`improv.modules.${module.id}.theory`);
            expect(module.exercises.length, module.id).toBeGreaterThan(0);
            expect(
                module.exercises.some((exercise) => (exercise.params as { nonGating?: boolean }).nonGating !== true),
                module.id,
            ).toBe(true);
            expect(module.exercises.some((exercise) => !isNonGating(exercise)), module.id).toBe(true);
        });
    });

    it("pins every exercise to the plan cells, with tap verify on every rhythm drill", () => {
        for (const module of RHYTHM_CURRICULUM) {
            const plan = PLAN[module.id];
            expect(plan, module.id).toBeTruthy();
            expect(module.exercises, module.id).toHaveLength(plan?.exercises.length ?? 0);
            expect(module.supplementary ?? [], module.id).toEqual(plan?.supplementary ?? []);
            module.exercises.forEach((exercise, index) => {
                const suffix = `e${index + 1}`;
                const cell = plan?.exercises[index] as PlanCell;
                expect(exercise.id, module.id).toBe(`${module.id}.${suffix}`);
                expect(exercise.nameKey, exercise.id).toBe(`improv.ex.${module.id}.${suffix}.name`);
                expect(exercise.descKey, exercise.id).toBe(`improv.ex.${module.id}.${suffix}.desc`);
                expect(isNonGating(exercise), exercise.id).toBe(Boolean(cell?.extra));
                if (isQuizCell(cell)) {
                    expect(exercise.engine, exercise.id).toBe("choice-quiz");
                    const params = exercise.params as ChoiceQuizParams;
                    expect(params.generatorId, exercise.id).toBe("rhythmValues");
                    expect(params.direction, exercise.id).toBe(cell.direction);
                    expect(params.questionCount, exercise.id).toBe(8);
                    expect(params.requiredCorrect, exercise.id).toBe(6);
                    expect(params.answerOptions, exercise.id).toBe(4);
                    return;
                }
                expect(exercise.engine, exercise.id).toBe("rhythm-drill");
                const params = exercise.params as DrillParams;
                expect(params.sourceId, exercise.id).toBe(cell.sourceId);
                expect(params.bpm, exercise.id).toBe(cell.bpm);
                expect(params.bars, exercise.id).toBe(4);
                expect(params.requiredRuns, exercise.id).toBe(cell.runs);
                expect(params.verify, exercise.id).toBe("tap");
                expect(params.echo === true, exercise.id).toBe(Boolean(cell.echo));
                expect(params.chords, exercise.id).toEqual(cell.chords);
            });
        }
        expect(drills.length).toBeGreaterThan(0);
        for (const exercise of drills) {
            expect((exercise.params as RhythmDrillParams).verify, exercise.id).toBe("tap");
        }
    });

    it("keeps every gating source on an exercise that is not nonGating", () => {
        const gatingSources = new Set(
            drills
                .filter((exercise) => !isNonGating(exercise))
                .map((exercise) => (exercise.params as RhythmDrillParams).sourceId),
        );
        for (const sourceId of GATING_SOURCE_IDS) {
            expect(gatingSources.has(sourceId), sourceId).toBe(true);
        }
    });

    it("keeps module ids and exercise ids unique against the other six curricula", () => {
        const others = [
            CURRICULUM,
            BLUES_CURRICULUM,
            TRIADS_CURRICULUM,
            SEVENTHS_CURRICULUM,
            EAR_CURRICULUM,
            FINGERSTYLE_CURRICULUM,
        ];
        const otherModuleIds = new Set(others.flatMap((modules) => modules.map((module) => module.id)));
        const otherExerciseIds = new Set(
            others.flatMap((modules) => modules.flatMap((module) => module.exercises.map((exercise) => exercise.id))),
        );
        const rhythmExerciseIds = exercises.map((exercise) => exercise.id);
        expect(new Set(rhythmExerciseIds).size).toBe(rhythmExerciseIds.length);
        for (const module of RHYTHM_CURRICULUM) {
            expect(otherModuleIds.has(module.id), module.id).toBe(false);
            for (const exercise of module.exercises) {
                expect(otherExerciseIds.has(exercise.id), exercise.id).toBe(false);
            }
        }
    });

    it("allows the waltz only as the rh-compound reading cell, never as a strum", () => {
        const waltz = drills.filter((exercise) => (exercise.params as RhythmDrillParams).sourceId === "rr-waltz-quarters");
        expect(waltz.map((exercise) => exercise.id)).toEqual(["rh-compound.e3"]);
        const params = waltz[0]?.params as RhythmDrillParams;
        expect(params.requiredRuns).toBe(2);
        expect(params.chords).toBeUndefined();
        for (const exercise of drills) {
            const drill = exercise.params as RhythmDrillParams;
            const reading = drill.sourceId.startsWith("rr-");
            expect(drill.requiredRuns, exercise.id).toBe(reading ? 2 : 3);
            if (!reading) {
                expect(drill.sourceId, exercise.id).not.toContain("waltz");
            }
        }
    });

    it("keeps the ballad extra off the gate and does not call its meter twelve-eight", () => {
        const ballads = drills.filter((exercise) => (exercise.params as RhythmDrillParams).sourceId === "ballad-12-8");
        expect(ballads.map((exercise) => exercise.id)).toEqual(["rh-compound.e4"]);
        expect(isNonGating(ballads[0] as (typeof drills)[number])).toBe(true);
        expect((ballads[0]?.params as RhythmDrillParams).bpm).toBe(60);
        const source = readFileSync(resolve(process.cwd(), "src/data/improv/rhythm.ts"), "utf8");
        expect(source.includes("12/8")).toBe(false);
    });

    it("does not register the unimplemented rhythmValues generator in the shared quiz pool", () => {
        expect(listChoiceGeneratorIds()).not.toContain("rhythmValues");
    });
});
