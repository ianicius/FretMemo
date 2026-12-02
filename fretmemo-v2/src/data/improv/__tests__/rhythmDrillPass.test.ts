import { describe, expect, it } from "vitest";
import en from "@/locales/en/translation.json";
import pl from "@/locales/pl/translation.json";
import { ENGINE_LABEL_KEYS } from "@/lib/improv/display";
import { RHYTHM_READING_EXERCISES } from "@/rhythm/data/rhythmExercises";
import { STRUM_PATTERNS } from "@/rhythm/data/strumPatterns";
import {
    dailySession,
    isExercisePassed,
    isExerciseVerified,
    isModuleComplete,
    isModuleUnlocked,
    type ImprovExercise,
    type ImprovModule,
    type RhythmDrillParams,
} from "../curriculum";
import { RHYTHM_CURRICULUM } from "../rhythm";

/** Reading-shaped drill: a catalog reading cell, passed by taps. */
const readingParams: RhythmDrillParams = {
    sourceId: "rr-l1-quarters-a",
    bpm: 80,
    bars: 4,
    requiredRuns: 3,
    verify: "tap",
};

const reading: ImprovExercise = {
    id: "rh-read.e1",
    engine: "rhythm-drill",
    nameKey: "improv.ex.rh-read.e1.name",
    descKey: "improv.ex.rh-read.e1.desc",
    params: readingParams,
};

/** Strumming-shaped drill: a catalog strum pattern, passed only by the microphone. */
const strumParams: RhythmDrillParams = {
    sourceId: "straight-eights",
    bpm: 90,
    bars: 4,
    requiredRuns: 3,
    verify: "mic",
    chords: ["C", "G", "Am", "F"],
};

const strumming: ImprovExercise = {
    id: "rh-strum.e1",
    engine: "rhythm-drill",
    nameKey: "improv.ex.rh-strum.e1.name",
    descKey: "improv.ex.rh-strum.e1.desc",
    params: strumParams,
};

const strumModule: ImprovModule = {
    id: "rh-strum",
    order: 1,
    theoryKey: "improv.modules.rh-strum.theory",
    exercises: [strumming],
};

const nextModule: ImprovModule = {
    id: "rh-next",
    order: 2,
    theoryKey: "improv.modules.rh-next.theory",
    exercises: [reading],
};

describe("rhythm-drill pass (plan 5.2)", () => {
    it("shapes a reading exercise as verify tap", () => {
        expect(RHYTHM_READING_EXERCISES.some((cell) => cell.id === readingParams.sourceId)).toBe(true);
        expect(readingParams.verify).toBe("tap");
    });

    it("passes curriculum rh-quarters.e2 at two tap runs with verifiedRuns absent, and not below two", () => {
        const exercise = RHYTHM_CURRICULUM.find((module) => module.id === "rh-quarters")
            ?.exercises.find((item) => item.id === "rh-quarters.e2");
        expect(exercise?.engine).toBe("rhythm-drill");
        const params = exercise?.params as RhythmDrillParams;
        expect(params.sourceId).toBe("rr-l1-quarters-a");
        expect(params.verify).toBe("tap");
        expect(params.requiredRuns).toBe(2);
        expect(params.bpm).toBe(72);
        expect(params.bars).toBe(4);
        expect(isExercisePassed(exercise!, { exerciseRuns: { "rh-quarters.e2": 1 } })).toBe(false);
        expect(isExercisePassed(exercise!, { exerciseRuns: { "rh-quarters.e2": 2 } })).toBe(true);
    });

    it("does not pass a tap exercise below requiredRuns and passes at 3", () => {
        expect(isExercisePassed(reading, undefined)).toBe(false);
        expect(isExercisePassed(reading, { exerciseRuns: { "rh-read.e1": 2 } })).toBe(false);
        expect(isExercisePassed(reading, { exerciseRuns: { "rh-read.e1": 3 } })).toBe(true);
    });

    it("shapes a strumming exercise as verify mic", () => {
        expect(STRUM_PATTERNS.some((pattern) => pattern.id === strumParams.sourceId)).toBe(true);
        expect(strumParams.verify).toBe("mic");
    });

    it("does not pass a mic exercise from unverified runs, and does not open the next module", () => {
        const offMic = { exerciseRuns: { "rh-strum.e1": 3 }, verifiedRuns: { "rh-strum.e1": 0 } };
        expect(isExercisePassed(strumming, offMic)).toBe(false);
        expect(isExercisePassed(strumming, { exerciseRuns: { "rh-strum.e1": 9 } })).toBe(false);
        expect(isExercisePassed(strumming, { exerciseRuns: {}, verifiedRuns: { "rh-strum.e1": 2 } })).toBe(false);
        expect(isModuleComplete(strumModule, offMic)).toBe(false);
        expect(isModuleUnlocked("rh-next", { "rh-strum": { ...offMic, completed: false } }, false, null, [strumModule, nextModule])).toBe(false);

        const verified = { exerciseRuns: { "rh-strum.e1": 3 }, verifiedRuns: { "rh-strum.e1": 3 } };
        expect(isExercisePassed(strumming, verified)).toBe(true);
        expect(isModuleComplete(strumModule, verified)).toBe(true);
        expect(isModuleUnlocked("rh-next", { "rh-strum": { ...verified, completed: false } }, false, null, [strumModule, nextModule])).toBe(true);
    });

    it("counts a rhythm-drill as verified only from verifiedRuns, and keeps pattern-drill on the same split", () => {
        const tapPassed = { exerciseRuns: { "rh-read.e1": 3 }, verifiedRuns: { "rh-read.e1": 2 } };
        expect(isExercisePassed(reading, tapPassed)).toBe(true);
        expect(isExerciseVerified(reading, tapPassed)).toBe(false);
        expect(isExerciseVerified(reading, { exerciseRuns: { "rh-read.e1": 3 }, verifiedRuns: { "rh-read.e1": 3 } })).toBe(true);
        expect(isExercisePassed(reading, { exerciseRuns: {}, verifiedRuns: { "rh-read.e1": 3 } })).toBe(false);

        expect(isExerciseVerified(strumming, { exerciseRuns: { "rh-strum.e1": 3 } })).toBe(false);
        expect(isExerciseVerified(strumming, { exerciseRuns: { "rh-strum.e1": 3 }, verifiedRuns: { "rh-strum.e1": 2 } })).toBe(false);
        expect(isExerciseVerified(strumming, { exerciseRuns: {}, verifiedRuns: { "rh-strum.e1": 3 } })).toBe(true);

        const pattern: ImprovExercise = {
            id: "fs-test.e1",
            engine: "pattern-drill",
            nameKey: "improv.ex.fs-test.e1.name",
            descKey: "improv.ex.fs-test.e1.desc",
            params: { patternId: "pima-up", chords: ["Am"], defaultBpm: 70, targetBpm: 70, requiredRuns: 2 },
        };
        expect(isExercisePassed(pattern, { exerciseRuns: { "fs-test.e1": 2 } })).toBe(true);
        expect(isExerciseVerified(pattern, { exerciseRuns: { "fs-test.e1": 2 } })).toBe(false);
        expect(isExerciseVerified(pattern, { exerciseRuns: { "fs-test.e1": 2 }, verifiedRuns: { "fs-test.e1": 2 } })).toBe(true);
    });

    it("leaves the default session unchanged and picks a caller-supplied rhythm-drill", () => {
        expect(dailySession({}).map((step) => step.exercise.engine)).toEqual(["choice-quiz", "diagram-drill", "backing-improv"]);
        const session = dailySession({}, [strumModule]);
        expect(session.map((step) => step.exercise.engine)).toEqual(["rhythm-drill"]);
        expect(session[0]?.moduleId).toBe("rh-strum");
        expect(session[0]?.exercise.id).toBe("rh-strum.e1");
    });

    it("labels the engine in both locales", () => {
        expect(ENGINE_LABEL_KEYS["rhythm-drill"]).toBe("improv.engine.rhythmDrill");
        expect(en.improv.engine.rhythmDrill).toBe("Rhythm drill");
        expect(pl.improv.engine.rhythmDrill).toBe("Ćwiczenie rytmu");
    });
});
