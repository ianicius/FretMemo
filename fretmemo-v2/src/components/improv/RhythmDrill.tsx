/**
 * Rhythm drill (rhythm plan 5.2). One player for a pinned reading cell,
 * strum pattern, or groove preset. The clock loop stays in RhythmClock and
 * MetronomeScheduler; timing uses InputEvaluator's existing windows.
 * Tempo, metronome, and bar count come from the exercise. Adaptive tempo
 * stays off. A finished run is recorded with recordDrillRun (exerciseRuns
 * only). Microphone gating, echo checking, and chord-boundary playback
 * are not part of this player.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SessionStartActions } from "@/components/session-setup/session-start-actions";
import { SessionStopButton } from "@/components/session-setup/session-stop-button";
import {
    isExercisePassed,
    isExerciseVerified,
    isNonGating,
    type ImprovExercise,
    type RhythmDrillParams,
} from "@/data/improv/curriculum";
import { GROOVE_PRESETS, type GroovePreset } from "@/rhythm/data/groovePresets";
import {
    getRhythmExerciseStepCount,
    getRhythmExpectedOnsets,
    RHYTHM_READING_EXERCISES,
    type RhythmReadingExercise,
} from "@/rhythm/data/rhythmExercises";
import {
    getExpectedStepFromSymbol,
    STRUM_PATTERNS,
    type StrumStepSymbol,
} from "@/rhythm/data/strumPatterns";
import { scheduleHat, scheduleKick, scheduleSnare } from "@/rhythm/engine/drumVoices";
import {
    applyInputLatencyCompensation,
    DEFAULT_MATCH_WINDOW_SEC,
    evaluateTapTiming,
    TIMING_WINDOWS_RELAXED,
    type TapEvaluation,
} from "@/rhythm/engine/InputEvaluator";
import { MetronomeScheduler, type ScheduledStep } from "@/rhythm/engine/MetronomeScheduler";
import { RhythmClock } from "@/rhythm/engine/RhythmClock";
import { PatternGrid } from "@/rhythm/ui/PatternGrid";
import { RhythmNotation } from "@/rhythm/ui/RhythmNotation";
import { TapZone } from "@/rhythm/ui/TapZone";
import { TimingFeedback } from "@/rhythm/ui/TimingFeedback";
import { selectModuleProgress, useImprovStore } from "@/stores/useImprovStore";
import { useRhythmDojoStore } from "@/stores/useRhythmDojoStore";
import { ExerciseFrame } from "./ExerciseFrame";

interface RhythmDrillProps {
    moduleId: string;
    exercise: ImprovExercise;
}

interface ExpectedHit {
    id: number;
    time: number;
    matched: boolean;
}

type SessionStatus = "idle" | "running";

interface ResolvedSource {
    kind: "reading" | "strum" | "groove";
    timeSignatureTop: number;
    subdivision: number;
    stepsPerBar: number;
    reading?: RhythmReadingExercise;
    slots?: StrumStepSymbol[];
    groove?: GroovePreset;
}

function resolveSource(sourceId: string): ResolvedSource | null {
    const reading = RHYTHM_READING_EXERCISES.find((cell) => cell.id === sourceId);
    if (reading) {
        return {
            kind: "reading",
            timeSignatureTop: reading.timeSignatureTop,
            subdivision: reading.subdivision,
            stepsPerBar: getRhythmExerciseStepCount(reading),
            reading,
        };
    }
    const strum = STRUM_PATTERNS.find((pattern) => pattern.id === sourceId);
    if (strum) {
        return {
            kind: "strum",
            timeSignatureTop: 4,
            subdivision: strum.subdivision,
            stepsPerBar: strum.slots.length,
            slots: strum.slots,
        };
    }
    const groove = GROOVE_PRESETS.find((preset) => preset.id === sourceId);
    if (groove) {
        return {
            kind: "groove",
            timeSignatureTop: groove.timeSignatureTop,
            subdivision: groove.subdivision,
            stepsPerBar: groove.slots.length,
            slots: groove.slots,
            groove,
        };
    }
    return null;
}

function scheduleGrooveDrums(clock: RhythmClock, preset: GroovePreset, step: ScheduledStep): void {
    const context = clock.getContext();
    const slotIndex = step.barStepIndex % preset.slots.length;
    const accentHat = preset.drums.accentHat?.includes(slotIndex) ?? false;
    if (preset.drums.kick.includes(slotIndex)) {
        scheduleKick(context, step.time, step.isBarStart || accentHat);
    }
    if (preset.drums.snare.includes(slotIndex)) {
        scheduleSnare(context, step.time, accentHat);
    }
    if (preset.drums.hat.includes(slotIndex)) {
        scheduleHat(context, step.time, accentHat);
    }
}

export function RhythmDrill({ moduleId, exercise }: RhythmDrillProps) {
    const { t } = useTranslation();
    const params = exercise.params as RhythmDrillParams;
    const recordDrillRun = useImprovStore((state) => state.recordDrillRun);
    const progress = useImprovStore((state) => selectModuleProgress(state, moduleId));
    const inputLatencyMs = useRhythmDojoStore((state) => state.inputLatencyMs);
    const runs = progress.exerciseRuns[exercise.id] ?? 0;
    const passed = isExercisePassed(exercise, progress);
    const source = useMemo(() => resolveSource(params.sourceId), [params.sourceId]);

    const [status, setStatus] = useState<SessionStatus>("idle");
    const [playheadStep, setPlayheadStep] = useState<number | null>(null);
    const [lastEvaluation, setLastEvaluation] = useState<TapEvaluation | null>(null);
    const [runEarned, setRunEarned] = useState(false);

    const clockRef = useRef(new RhythmClock());
    const schedulerRef = useRef<MetronomeScheduler | null>(null);
    const expectedHitsRef = useRef<ExpectedHit[]>([]);
    const finishTimerRef = useRef<number | null>(null);
    const scheduleTokenRef = useRef(0);
    const statusRef = useRef<SessionStatus>("idle");
    const inputLatencyRef = useRef(inputLatencyMs);

    useEffect(() => {
        inputLatencyRef.current = inputLatencyMs;
    }, [inputLatencyMs]);

    const stopScheduler = useCallback(() => {
        scheduleTokenRef.current += 1;
        if (finishTimerRef.current !== null) {
            window.clearTimeout(finishTimerRef.current);
            finishTimerRef.current = null;
        }
        schedulerRef.current?.stop();
        schedulerRef.current = null;
    }, []);

    const stopSession = useCallback((earned: boolean) => {
        const wasRunning = statusRef.current === "running";
        stopScheduler();
        statusRef.current = "idle";
        setStatus("idle");
        setPlayheadStep(null);
        if (earned && wasRunning) setRunEarned(true);
    }, [stopScheduler]);

    useEffect(() => () => {
        stopScheduler();
    }, [stopScheduler]);

    const startSession = useCallback(async () => {
        if (!source) return;
        await clockRef.current.warmUp();
        stopScheduler();
        expectedHitsRef.current = [];
        setLastEvaluation(null);
        setPlayheadStep(null);
        setRunEarned(false);
        setStatus("running");
        statusRef.current = "running";

        const scheduleToken = scheduleTokenRef.current;
        const totalSteps = params.bars * source.stepsPerBar;
        const attackSteps = source.reading
            ? new Set(getRhythmExpectedOnsets(source.reading))
            : null;

        const scheduler = new MetronomeScheduler({
            clock: clockRef.current,
            bpm: params.bpm,
            timeSignatureTop: source.timeSignatureTop,
            subdivision: source.subdivision,
            maxSteps: totalSteps,
            clickEnabled: true,
            onStep: (step) => {
                if (source.groove) {
                    try {
                        scheduleGrooveDrums(clockRef.current, source.groove, step);
                    } catch {
                        // A missing audio context skips the drum voices. The tap run still counts.
                    }
                }
                const isAttack = attackSteps
                    ? attackSteps.has(step.barStepIndex)
                    : Boolean(source.slots && getExpectedStepFromSymbol(source.slots[step.barStepIndex % source.slots.length] ?? "R"));
                if (isAttack) {
                    expectedHitsRef.current.push({
                        id: step.index,
                        time: step.time,
                        matched: false,
                    });
                }
                const delayMs = clockRef.current.toDelayMs(step.time);
                window.setTimeout(() => {
                    if (scheduleTokenRef.current !== scheduleToken) return;
                    setPlayheadStep(step.barStepIndex);
                }, delayMs);
            },
        });
        schedulerRef.current = scheduler;
        scheduler.start();

        const stepDurationSec = 60 / params.bpm / source.subdivision;
        const durationMs = Math.ceil(totalSteps * stepDurationSec * 1000 + 350);
        finishTimerRef.current = window.setTimeout(() => {
            finishTimerRef.current = null;
            stopSession(true);
        }, durationMs);
    }, [params.bars, params.bpm, source, stopScheduler, stopSession]);

    const handleTap = useCallback(() => {
        if (statusRef.current !== "running") return;
        const tapTime = applyInputLatencyCompensation(clockRef.current.now(), inputLatencyRef.current);
        const nearest = expectedHitsRef.current
            .filter((hit) => !hit.matched)
            .map((hit) => ({
                hit,
                offsetSec: tapTime - hit.time,
                absOffsetSec: Math.abs(tapTime - hit.time),
            }))
            .sort((left, right) => left.absOffsetSec - right.absOffsetSec)[0];
        const candidate = nearest && nearest.absOffsetSec <= DEFAULT_MATCH_WINDOW_SEC ? nearest : null;
        if (!candidate) {
            const offsetMs = nearest ? nearest.offsetSec * 1000 : 0;
            setLastEvaluation({
                offsetMs,
                absOffsetMs: Math.abs(offsetMs),
                rating: "miss",
                isHit: false,
                directionCorrect: true,
            });
            return;
        }
        candidate.hit.matched = true;
        setLastEvaluation(evaluateTapTiming(tapTime, candidate.hit.time, true, TIMING_WINDOWS_RELAXED));
    }, []);

    const handleRun = () => {
        if (!runEarned) return;
        recordDrillRun(moduleId, exercise.id);
        setRunEarned(false);
    };

    return (
        <ExerciseFrame
            engine={exercise.engine}
            name={t(exercise.nameKey)}
            description={t(exercise.descKey)}
            thresholdLabel={t("improv.voicing.threshold", { required: params.requiredRuns })}
            passed={passed}
            unverified={passed && !isExerciseVerified(exercise, progress)}
        >
            {isNonGating(exercise) && (
                <Badge variant="secondary" className="w-fit text-[10px]">{t("improv.practiceLink.extra")}</Badge>
            )}
            <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
                <p className="rounded-md border border-border bg-muted/20 px-2 py-1.5 font-semibold text-foreground">
                    {t("rhythm.common.tempoBpm", { bpm: params.bpm })}
                </p>
                <p className="rounded-md border border-border bg-muted/20 px-2 py-1.5 text-foreground">
                    {t("rhythm.common.barsLabel")}: {params.bars}
                </p>
                <p className="rounded-md border border-border bg-muted/20 px-2 py-1.5 text-foreground">
                    {t("rhythm.common.audioClickLabel")}: {t("rhythm.common.on")}
                </p>
            </div>
            {params.chords && params.chords.length > 0 && (
                <p className="text-xs text-muted-foreground">{params.chords.join(" · ")}</p>
            )}
            {source?.reading && (
                <RhythmNotation
                    tokens={source.reading.tokens}
                    timeSignatureTop={source.reading.timeSignatureTop}
                    timeSignatureBottom={source.reading.timeSignatureBottom}
                    subdivision={source.reading.subdivision}
                    playheadStep={playheadStep}
                />
            )}
            {source?.slots && (
                <PatternGrid slots={source.slots} playheadStep={playheadStep} />
            )}
            {!source && (
                <p className="text-xs text-muted-foreground">{t("improv.pick.empty")}</p>
            )}
            <TimingFeedback evaluation={lastEvaluation} />
            {status === "running" ? (
                <SessionStopButton onStop={() => stopSession(false)} label={t("rhythm.common.stop")} />
            ) : (
                <SessionStartActions
                    primaryLabel={t("rhythm.common.startScored")}
                    onPrimary={() => { void startSession(); }}
                    primaryDisabled={!source || params.bars <= 0}
                />
            )}
            <TapZone disabled={status !== "running"} onTap={() => handleTap()} />
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">
                    {t("improv.pick.runs", { done: Math.min(runs, params.requiredRuns), required: params.requiredRuns })}
                </p>
                <Button type="button" size="sm" variant={passed ? "secondary" : "default"} disabled={!runEarned} onClick={handleRun}>
                    {t("improv.pick.runButton")}
                </Button>
            </div>
        </ExerciseFrame>
    );
}
