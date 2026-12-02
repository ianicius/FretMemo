import { describe, expect, it } from "vitest";
import { patternMicPass, type PatternMicStep } from "../curriculum";

/** Eight attacks on bar 0, half a second apart. */
const EIGHT_STEPS: PatternMicStep[] = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].map((timeSec) => ({
    timeSec,
    bar: 0,
}));

describe("patternMicPass", () => {
    it("passes an exact loop with every step hit and no extras", () => {
        const result = patternMicPass(EIGHT_STEPS, [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], 0);
        expect(result.pass).toBe(true);
        expect(result.hitSteps).toBe(8);
        expect(result.expectedSteps).toBe(8);
        expect(result.extrasByBar).toEqual({ 0: 0 });
    });

    it("passes a sloppy loop when 7 of 8 steps land inside the ok window", () => {
        const onsets = EIGHT_STEPS.map((step, index) => step.timeSec + (index < 7 ? 0.10 : 0.30));
        const result = patternMicPass(EIGHT_STEPS, onsets, 0);
        expect(result.pass).toBe(true);
        expect(result.hitSteps).toBe(7);
        expect(result.expectedSteps).toBe(8);
    });

    it("fails when only 6 of 8 steps land inside the ok window", () => {
        const onsets = EIGHT_STEPS.map((step, index) => step.timeSec + (index < 6 ? 0.10 : 0.30));
        const result = patternMicPass(EIGHT_STEPS, onsets, 0);
        expect(result.pass).toBe(false);
        expect(result.hitSteps).toBe(6);
        expect(result.expectedSteps).toBe(8);
    });

    it("fails when one bar has three extra hits even if every step is hit", () => {
        const result = patternMicPass(
            EIGHT_STEPS,
            [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 0.25, 0.75, 1.25],
            0,
        );
        expect(result.pass).toBe(false);
        expect(result.hitSteps).toBe(8);
        expect(result.extrasByBar[0]).toBeGreaterThanOrEqual(3);
    });

    it("still passes when a bar has exactly two extra hits", () => {
        const result = patternMicPass(
            EIGHT_STEPS,
            [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 0.25, 0.75],
            0,
        );
        expect(result.pass).toBe(true);
        expect(result.hitSteps).toBe(8);
        expect(result.extrasByBar).toEqual({ 0: 2 });
    });

    it("fails a silent take", () => {
        const result = patternMicPass(EIGHT_STEPS, [], 0);
        expect(result.pass).toBe(false);
        expect(result.hitSteps).toBe(0);
        expect(result.expectedSteps).toBe(8);
    });

    it("fails a 200 ms offset until 100 ms of latency compensation brings it inside ok", () => {
        const onsets = EIGHT_STEPS.map((step) => step.timeSec + 0.20);
        expect(patternMicPass(EIGHT_STEPS, onsets, 0).pass).toBe(false);
        expect(patternMicPass(EIGHT_STEPS, onsets, 100).pass).toBe(true);
        expect(patternMicPass(EIGHT_STEPS, onsets, 100).hitSteps).toBe(8);
    });

    it("assigns three extras to the nearer bar and fails that bar", () => {
        const steps: PatternMicStep[] = [
            { timeSec: 0, bar: 0 },
            { timeSec: 0.5, bar: 0 },
            { timeSec: 2.0, bar: 1 },
            { timeSec: 2.5, bar: 1 },
        ];
        const result = patternMicPass(steps, [0, 0.5, 2.0, 2.5, 1.75, 2.25, 2.75], 0);
        expect(result.pass).toBe(false);
        expect(result.hitSteps).toBe(4);
        expect(result.expectedSteps).toBe(4);
        expect(result.extrasByBar).toEqual({ 0: 0, 1: 3 });
    });

    it("does not pass when there are no expected steps", () => {
        expect(patternMicPass([], [], 0).pass).toBe(false);
        expect(patternMicPass([], [0.25, 0.75], 0).pass).toBe(false);
    });

    it("passes 4 of 5 exact onsets with no extras", () => {
        const steps: PatternMicStep[] = [0, 0.5, 1, 1.5, 2].map((timeSec) => ({ timeSec, bar: 0 }));
        const result = patternMicPass(steps, [0, 0.5, 1, 1.5], 0);
        expect(result.pass).toBe(true);
        expect(result.hitSteps).toBe(4);
        expect(result.expectedSteps).toBe(5);
        expect(result.extrasByBar).toEqual({ 0: 0 });
    });

    it("fails 7 of 9 exact onsets with no extras", () => {
        const steps: PatternMicStep[] = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4].map((timeSec) => ({
            timeSec,
            bar: 0,
        }));
        const result = patternMicPass(steps, [0, 0.5, 1, 1.5, 2, 2.5, 3], 0);
        expect(result.pass).toBe(false);
        expect(result.hitSteps).toBe(7);
        expect(result.expectedSteps).toBe(9);
        expect(result.extrasByBar).toEqual({ 0: 0 });
    });

    it("passes when every onset is 0.139 s late and latency is 0", () => {
        const onsets = EIGHT_STEPS.map((step) => step.timeSec + 0.139);
        const result = patternMicPass(EIGHT_STEPS, onsets, 0);
        expect(result.pass).toBe(true);
        expect(result.hitSteps).toBe(8);
    });

    it("fails with no hits when the same eight onsets are 0.141 s late and latency is 0", () => {
        const onsets = EIGHT_STEPS.map((step) => step.timeSec + 0.141);
        const result = patternMicPass(EIGHT_STEPS, onsets, 0);
        expect(result.pass).toBe(false);
        expect(result.hitSteps).toBe(0);
    });
});
