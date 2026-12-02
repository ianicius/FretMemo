import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import i18n from "@/lib/i18n";
import ImprovTraining from "@/pages/ImprovTraining";
import { isExercisePassed } from "@/data/improv/curriculum";
import { RHYTHM_CURRICULUM } from "@/data/improv/rhythm";
import { useImprovStore } from "@/stores/useImprovStore";

/**
 * /learn/rhythm/rh-quarters renders the gating reading drill through the
 * same branch as the module page. A finished pinned run is recorded with
 * recordDrillRun (exerciseRuns only).
 */
describe("rhythm-drill player on /learn/rhythm/rh-quarters", () => {
    beforeAll(() => {
        class FakeAudioParam {
            setValueAtTime(): void {}
            exponentialRampToValueAtTime(): void {}
            linearRampToValueAtTime(): void {}
        }
        class FakeAudioNode {
            frequency = new FakeAudioParam();
            gain = new FakeAudioParam();
            connect(): FakeAudioNode { return this; }
            start(): void {}
            stop(): void {}
        }
        class FakeAudioContext {
            state = "running";
            currentTime = 0;
            destination = new FakeAudioNode();
            resume(): Promise<void> { return Promise.resolve(); }
            close(): Promise<void> { return Promise.resolve(); }
            createOscillator(): FakeAudioNode { return new FakeAudioNode(); }
            createGain(): FakeAudioNode { return new FakeAudioNode(); }
        }
        vi.stubGlobal("AudioContext", FakeAudioContext);
        Object.defineProperty(window, "scrollTo", { configurable: true, value: vi.fn() });
    });

    beforeEach(async () => {
        localStorage.clear();
        useImprovStore.setState({
            moduleState: {},
            unlockAll: false,
            entranceUnlockCount: null,
        });
        await i18n.changeLanguage("en");
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    function renderModule(path: string): void {
        render(
            <MemoryRouter initialEntries={[path]}>
                <Routes>
                    <Route path="/learn/:trackId/:moduleId" element={<ImprovTraining />} />
                </Routes>
            </MemoryRouter>,
        );
    }

    function frameOf(name: string): HTMLElement {
        const heading = screen.getByRole("heading", { name, level: 3 });
        const frame = heading.closest("div.rounded-xl");
        if (!(frame instanceof HTMLElement)) throw new Error(`missing exercise frame for ${name}`);
        return frame;
    }

    async function completePinnedRun(name: string): Promise<void> {
        vi.useFakeTimers();
        fireEvent.click(within(frameOf(name)).getByRole("button", { name: "Start scored" }));
        await act(async () => {
            await Promise.resolve();
        });
        await act(async () => {
            vi.advanceTimersByTime(20_000);
        });
        const done = within(frameOf(name)).getByRole("button", { name: "Run done" });
        expect(done).toBeEnabled();
        fireEvent.click(done);
        vi.useRealTimers();
    }

    it("renders rh-quarters.e2 as a pinned reading player and records two tap runs without verifiedRuns", async () => {
        renderModule("/learn/rhythm/rh-quarters");

        const quiz = frameOf("Name the duration");
        expect(within(quiz).getByText("Quiz")).toBeInTheDocument();
        expect(within(quiz).queryByRole("button", { name: "Start scored" })).not.toBeInTheDocument();
        expect(within(quiz).queryByText("Notation lane")).not.toBeInTheDocument();

        const player = frameOf("Quarter pulse with a rest");
        expect(within(player).getByText("Rhythm drill")).toBeInTheDocument();
        expect(within(player).getByText("Notation lane")).toBeInTheDocument();
        expect(within(player).getByText("4/4 · grid 4")).toBeInTheDocument();
        expect(within(player).getByText("Tempo: 72 BPM")).toBeInTheDocument();
        expect(within(player).getByText("Bars: 4")).toBeInTheDocument();
        expect(within(player).getByText("Audio click: On")).toBeInTheDocument();
        expect(within(player).getByRole("button", { name: "Tap Beat" })).toBeDisabled();
        expect(within(player).queryByRole("switch", { name: "Adaptive tempo" })).not.toBeInTheDocument();
        expect(within(player).queryByRole("slider")).not.toBeInTheDocument();
        expect(within(player).queryByRole("button", { name: "Verify with mic" })).not.toBeInTheDocument();
        expect(within(player).getByRole("button", { name: "Run done" })).toBeDisabled();

        await completePinnedRun("Quarter pulse with a rest");
        await completePinnedRun("Quarter pulse with a rest");

        const progress = useImprovStore.getState().moduleState["rh-quarters"];
        expect(progress?.exerciseRuns["rh-quarters.e2"]).toBe(2);
        expect(progress?.verifiedRuns?.["rh-quarters.e2"]).toBeUndefined();
        const exercise = RHYTHM_CURRICULUM[0]?.exercises.find((item) => item.id === "rh-quarters.e2");
        expect(exercise).toBeDefined();
        expect(isExercisePassed(exercise!, progress)).toBe(true);
    });

    it("renders a strum source and a groove source as players that record a tap run", async () => {
        useImprovStore.setState({ unlockAll: true });
        renderModule("/learn/rhythm/rh-motion");

        const strum = frameOf("Downstrokes on the beat");
        expect(within(strum).getByText("Rhythm drill")).toBeInTheDocument();
        expect(within(strum).getByText("Pattern grid")).toBeInTheDocument();
        expect(within(strum).queryByText("Notation lane")).not.toBeInTheDocument();
        expect(within(strum).queryByText(/12\/8/)).not.toBeInTheDocument();
        expect(within(strum).queryByRole("button", { name: "Verify with mic" })).not.toBeInTheDocument();

        await completePinnedRun("Downstrokes on the beat");
        const strumProgress = useImprovStore.getState().moduleState["rh-motion"];
        expect(strumProgress?.exerciseRuns["rh-motion.e1"]).toBe(1);
        expect(strumProgress?.verifiedRuns?.["rh-motion.e1"]).toBeUndefined();

        cleanup();
        useImprovStore.setState({ moduleState: {}, unlockAll: true, entranceUnlockCount: null });
        renderModule("/learn/rhythm/rh-echo");

        const groove = frameOf("Echo the straight rock groove");
        expect(within(groove).getByText("Pattern grid")).toBeInTheDocument();
        expect(within(groove).queryByText(/12\/8/)).not.toBeInTheDocument();
        expect(within(groove).queryByRole("button", { name: "Verify with mic" })).not.toBeInTheDocument();

        await completePinnedRun("Echo the straight rock groove");
        const grooveProgress = useImprovStore.getState().moduleState["rh-echo"];
        expect(grooveProgress?.exerciseRuns["rh-echo.e1"]).toBe(1);
        expect(grooveProgress?.verifiedRuns?.["rh-echo.e1"]).toBeUndefined();
    });
});
