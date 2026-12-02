/**
 * Pattern drill (fingerstyle plan 5.2): a right-hand picking pattern from
 * data/improv/pickPatterns.ts played over one open chord per bar. The tab
 * timeline shows every step of every bar (strings 6→1) with the fret number
 * and the finger letter beneath — thumb (p) in amber, fingers (i/m/a) in
 * sky; a null step stays empty (the strings ring on) and a pluck the chord
 * shape mutes shows as a faded "×". The fretboard holds the bar's chord
 * with the notes of the step that sounds highlighted (the thumb's bass
 * note emphasized). "Listen" plays one full cycle of all bars; the
 * metronome loop runs a per-step lookahead scheduler with the same policy
 * as lib/improv/click.ts (click.ts itself stays untouched) preceded by a
 * count-in of one bar of the pattern's meter, and a run
 * counts after a full loop at `targetBpm` or faster. With the mic off, the
 * self-attest button records only exerciseRuns (recordDrillRun), so the
 * pass keeps the unverified badge. With the mic on, patternMicPass checks
 * the rhythm of the attacks — not pitch, and not which string: at least
 * 80% of the expected steps inside the ok window and at most 2 extra hits
 * in any bar, after input-latency compensation. A mic pass calls
 * recordLoopPass once (exerciseRuns and verifiedRuns) and consumes the
 * earned-run flag so the button cannot record that loop again. A failed
 * mic check does not auto-record. A pieceId plays the same controls over
 * PICK_PIECES: the fretboard shows only the notes of the current step,
 * and Listen goes through pieceSound. A step with at least one pluck the
 * current mode plays is one expected mic hit.
 */

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
// Bars, tab cells and board notes are plain expressions: the React compiler memoizes them.
import { useTranslation } from "react-i18next";
import { Mic, MicOff, Volume2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Fretboard } from "@/components/fretboard/Fretboard";
import { getNoteAt } from "@/lib/constants";
import { normalizeTuning } from "@/lib/tuning";
import { playChord, playTone } from "@/lib/audio";
import { getSoundEngineContext } from "@/audio/engine";
import { rms } from "@/audio/gate";
import { RmsOnsetDetector } from "@/lib/micLatency";
import { openStringMidi, patternSound, pieceSound, resolvePattern, type PickEvent } from "@/lib/improv/pickPattern";
import { playSoundSteps } from "@/lib/improv/playSound";
import { pickChord, type PickChord } from "@/data/improv/pickChords";
import { PICK_PATTERNS, type PickPattern, type PickPiece } from "@/data/improv/pickPatterns";
import { PICK_PIECES } from "@/data/improv/pickPieces";
import { IMPROV_FRETBOARD_ROWS, localizeToken } from "@/lib/improv/display";
import {
    isExercisePassed,
    isExerciseVerified,
    isNonGating,
    patternMicPass,
    type ImprovExercise,
    type PatternDrillParams,
    type PatternMicStep,
} from "@/data/improv/curriculum";
import { selectModuleProgress, useImprovStore } from "@/stores/useImprovStore";
import { useRhythmDojoStore } from "@/stores/useRhythmDojoStore";
import { useSettingsStore } from "@/stores/useSettingsStore";
import type { NoteStatus } from "@/types/fretboard";
import { cn } from "@/lib/utils";
import { ExerciseFrame } from "./ExerciseFrame";

interface PatternDrillProps {
    moduleId: string;
    exercise: ImprovExercise;
}

/** One pattern step inside a bar, ready for the tab grid. */
interface BarStep {
    /** A null pattern step: nothing plucks, the strings ring on — the column stays empty. */
    ring: boolean;
    /** Plucks of the step that resolve on the bar's chord, keyed by string 1–6. */
    events: Record<number, PickEvent>;
    /** Strings the step intends but the chord shape mutes — shown as a faded "×". */
    muted: number[];
}

interface Bar {
    chord: string;
    /** Null on a piece: the fretboard shows the current step, not a chord shape. */
    shape: PickChord | null;
    steps: BarStep[];
}

/** Tab cells of one bar: resolved events per step plus the muted-string "×" markers. */
function buildBarSteps(pattern: PickPattern, chord: PickChord): BarStep[] {
    const events = resolvePattern(pattern, chord);
    return pattern.steps.map((plucks, step) => {
        const perString: Record<number, PickEvent> = {};
        for (const event of events) {
            if (event.step === step) perString[event.string] = event;
        }
        const muted: number[] = [];
        if (plucks) {
            for (const [, string] of plucks) {
                // Same role resolution as lib/improv/pickPattern.ts: "B1"–"B4" go through the chord's bass order.
                const guitarString = typeof string === "number" ? string : chord.bass[Number(string.slice(1)) - 1];
                if (guitarString !== undefined && guitarString >= 1 && guitarString <= 6 && chord.frets[6 - guitarString] < 0) {
                    muted.push(guitarString);
                }
            }
        }
        return { ring: plucks === null, events: perString, muted: [...new Set(muted)] };
    });
}

/** Piece bars: frets are already on the events. A null step rings; a pinch is one column. */
function buildPieceBars(piece: PickPiece): Bar[] {
    return piece.bars.map((bar) => ({
        chord: "",
        shape: null,
        steps: bar.map((plucks) => {
            const events: Record<number, PickEvent> = {};
            for (const [finger, string, fret] of plucks ?? []) {
                events[string] = { step: 0, string, fret, midi: openStringMidi(string) + fret, finger };
            }
            return { ring: plucks === null, events, muted: [] };
        }),
    }));
}

/** Share of the step length during which a second onset cannot fire. */
const STEP_REFRACTORY_RATIO = 0.45;

/** Triangle click straight to ctx.destination — same policy as lib/improv/click.ts.
 * Returns the oscillator so a pending count-in click can be cancelled on Stop. */
function scheduleClick(ctx: AudioContext, when: number, accent: boolean): OscillatorNode {
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.type = "triangle";
    oscillator.frequency.setValueAtTime(accent ? 1040 : 760, when);
    gain.gain.setValueAtTime(accent ? 0.14 : 0.08, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.05);
    oscillator.start(when);
    oscillator.stop(when + 0.05);
    return oscillator;
}

export function PatternDrill({ moduleId, exercise }: PatternDrillProps) {
    const { t } = useTranslation();
    const params = exercise.params as PatternDrillParams;
    const recordDrillRun = useImprovStore((state) => state.recordDrillRun);
    const recordLoopPass = useImprovStore((state) => state.recordLoopPass);
    const inputLatencyMs = useRhythmDojoStore((state) => state.inputLatencyMs);
    const progress = useImprovStore((state) => selectModuleProgress(state, moduleId));
    const runs = progress.exerciseRuns[exercise.id] ?? 0;
    const passed = isExercisePassed(exercise, progress);
    const leftHanded = useSettingsStore((state) => state.full.instrument.leftHanded);
    const quickTuning = useSettingsStore((state) => state.quick.tuning);
    const tuning = useMemo(() => normalizeTuning(quickTuning), [quickTuning]);

    // An unknown pattern id or piece id lands in the empty state. A piece wins when both are set.
    const piece = params.pieceId ? PICK_PIECES[params.pieceId] : undefined;
    const pattern = piece ? undefined : params.patternId ? PICK_PATTERNS[params.patternId] : undefined;
    const bars: Bar[] = piece ? buildPieceBars(piece) : [];
    if (pattern) {
        for (const chord of params.chords ?? []) {
            const shape = pickChord(chord);
            if (!shape) {
                bars.length = 0;
                break;
            }
            bars.push({ chord, shape, steps: buildBarSteps(pattern, shape) });
        }
    }

    const stepsPerBar = piece?.stepsPerBar ?? pattern?.steps.length ?? 0;
    const totalSteps = bars.length * stepsPerBar;
    const meterBeats = piece?.meter[0] ?? pattern?.meter[0] ?? 4;
    /** One step of the pattern at the given tempo: the bar's meter spread over its steps. */
    const stepSeconds = (bpm: number) => (60 / bpm) * meterBeats / Math.max(1, stepsPerBar);

    const [bpm, setBpm] = useState(params.defaultBpm);
    const [playing, setPlaying] = useState(false);
    const [thumbOnly, setThumbOnly] = useState(false);
    /** Flat index (bar × stepsPerBar + step) of the sounding step; null when stopped. */
    const [currentStep, setCurrentStep] = useState<number | null>(null);
    const [runEarned, setRunEarned] = useState(false);
    const [micOn, setMicOn] = useState(false);
    const [micError, setMicError] = useState(false);

    const bpmRef = useRef(bpm);
    useEffect(() => { bpmRef.current = bpm; }, [bpm]);
    // The toggle takes effect mid-loop: the scheduler reads the latest flag without a restart.
    const thumbOnlyRef = useRef(thumbOnly);
    useEffect(() => { thumbOnlyRef.current = thumbOnly; }, [thumbOnly]);
    const micOnRef = useRef(false);
    useEffect(() => { micOnRef.current = micOn; }, [micOn]);
    const inputLatencyRef = useRef(inputLatencyMs);
    useEffect(() => { inputLatencyRef.current = inputLatencyMs; }, [inputLatencyMs]);
    const playingRef = useRef(false);

    const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const clockRef = useRef<{ now(): number } | null>(null);
    const audioRef = useRef(false);
    const nextStepTimeRef = useRef(0);
    const scheduledRef = useRef(0);
    const timersRef = useRef<number[]>([]);
    const countInNodesRef = useRef<OscillatorNode[]>([]);
    const listenCancelRef = useRef<(() => void) | null>(null);
    const captureTokenRef = useRef(0);
    const frameRef = useRef(0);
    const streamRef = useRef<MediaStream | null>(null);
    const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
    const analyserRef = useRef<AnalyserNode | null>(null);
    const detectorRef = useRef<RmsOnsetDetector | null>(null);
    const loopStepsRef = useRef<PatternMicStep[]>([]);
    const loopOnsetsRef = useRef<number[]>([]);
    /** Audio-clock time of this loop's first pattern step. Count-in onsets before it are dropped. */
    const patternStartRef = useRef(Number.POSITIVE_INFINITY);

    const clearTimers = () => {
        for (const id of timersRef.current) window.clearTimeout(id);
        timersRef.current = [];
    };

    const releaseMicGraph = () => {
        captureTokenRef.current += 1;
        window.cancelAnimationFrame(frameRef.current);
        frameRef.current = 0;
        streamRef.current?.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        try {
            sourceRef.current?.disconnect();
        } catch {
            // Already disconnected.
        }
        sourceRef.current = null;
        analyserRef.current = null;
    };

    const stopMicCapture = () => {
        releaseMicGraph();
        detectorRef.current = null;
    };

    /** Analyser on the scheduler's AudioContext so onset times share its clock. */
    const startMicCapture = () => {
        releaseMicGraph();
        const token = captureTokenRef.current;
        if (!micOnRef.current || !playingRef.current) return;
        if (!detectorRef.current) {
            detectorRef.current = new RmsOnsetDetector({
                refractorySec: stepSeconds(bpmRef.current) * STEP_REFRACTORY_RATIO,
            });
        }
        void (async () => {
            let stream: MediaStream;
            try {
                if (!navigator.mediaDevices?.getUserMedia) throw new Error("getUserMedia unavailable");
                const ctx = getSoundEngineContext();
                stream = await navigator.mediaDevices.getUserMedia({
                    audio: {
                        autoGainControl: false,
                        echoCancellation: false,
                        noiseSuppression: false,
                    },
                });
                if (token !== captureTokenRef.current || !micOnRef.current || !playingRef.current) {
                    stream.getTracks().forEach((track) => track.stop());
                    return;
                }
                const source = ctx.createMediaStreamSource(stream);
                const analyser = ctx.createAnalyser();
                analyser.fftSize = 1024;
                source.connect(analyser);
                streamRef.current = stream;
                sourceRef.current = source;
                analyserRef.current = analyser;
                setMicError(false);
                const buffer = new Float32Array(analyser.fftSize);
                const pump = () => {
                    if (token !== captureTokenRef.current || !micOnRef.current) return;
                    const node = analyserRef.current;
                    const detector = detectorRef.current;
                    if (!node || !detector) return;
                    node.getFloatTimeDomainData(buffer);
                    let now = 0;
                    try {
                        now = getSoundEngineContext().currentTime;
                    } catch {
                        return;
                    }
                    const onset = detector.feed(rms(buffer), now);
                    if (onset !== null && onset >= patternStartRef.current) {
                        loopOnsetsRef.current.push(onset);
                    }
                    frameRef.current = window.requestAnimationFrame(pump);
                };
                frameRef.current = window.requestAnimationFrame(pump);
            } catch {
                if (token !== captureTokenRef.current) return;
                setMicError(true);
            }
        })();
    };

    useEffect(() => () => {
        if (intervalRef.current !== null) clearInterval(intervalRef.current);
        clearTimers();
        listenCancelRef.current?.();
        captureTokenRef.current += 1;
        window.cancelAnimationFrame(frameRef.current);
        streamRef.current?.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        try {
            sourceRef.current?.disconnect();
        } catch {
            // Already disconnected.
        }
        sourceRef.current = null;
        analyserRef.current = null;
        detectorRef.current = null;
    }, []);

    const stop = () => {
        playingRef.current = false;
        stopMicCapture();
        if (intervalRef.current !== null) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
        }
        // Abort a pending count-in: cancel the clicks scheduled but not sounding yet.
        for (const node of countInNodesRef.current) {
            try {
                node.stop();
                node.disconnect();
            } catch {
                // Already finished — nothing to cancel.
            }
        }
        countInNodesRef.current = [];
        clearTimers();
        setPlaying(false);
        setCurrentStep(null);
        setRunEarned(false);
    };

    /** "Listen": one full cycle of all bars through playSoundSteps — no click, no step highlight. */
    const listen = () => {
        stop();
        listenCancelRef.current?.();
        if (bars.length === 0) return;
        const secondsPerStep = stepSeconds(bpmRef.current);
        // Listen plays the whole pattern or piece. Thumb-first filters the metronome loop only.
        const steps = piece
            ? pieceSound(piece, secondsPerStep)
            : pattern
                ? bars.flatMap((bar) => (bar.shape ? patternSound(pattern, bar.shape, secondsPerStep) : []))
                : [];
        if (steps.length === 0) return;
        listenCancelRef.current = playSoundSteps(steps);
    };

    /** Plucks of one step through the guitar voice — playTone/playChord have no audio-clock
     * `when`, so they are deferred by the same delay as the step highlight (backingLoop.ts).
     * The bars depend only on the exercise params, so the closures stay valid for the whole loop. */
    const scheduleStepPlucks = (barIndex: number, stepInBar: number, delayMs: number) => {
        const bar = bars[barIndex];
        if (!bar) return;
        const events = Object.values(bar.steps[stepInBar]?.events ?? {})
            .filter((event) => !thumbOnlyRef.current || event.finger === "p");
        if (events.length === 0 || !audioRef.current) return;
        const midis = events.map((event) => event.midi).sort((a, b) => a - b);
        const duration = Math.max(0.7, stepSeconds(bpmRef.current));
        const timer = window.setTimeout(() => {
            try {
                if (midis.length === 1) void playTone(midis[0], duration);
                else void playChord(midis, duration, { strumDelaySec: 0 });
            } catch {
                // Audio unavailable — the highlight still follows the pattern.
            }
        }, delayMs);
        timersRef.current.push(timer);
    };

    /** Per-step lookahead pass: 25 ms interval, 0.12 s ahead — the MetronomeClicker policy
     * at pattern-step resolution (accent on each bar's first step). */
    const tick = () => {
        const clock = clockRef.current;
        if (!clock || intervalRef.current === null || totalSteps === 0) return;
        while (intervalRef.current !== null && nextStepTimeRef.current < clock.now() + 0.12) {
            const flat = scheduledRef.current % totalSteps;
            const barIndex = Math.floor(flat / stepsPerBar);
            const stepInBar = flat % stepsPerBar;
            const time = nextStepTimeRef.current;
            const delayMs = Math.max(0, Math.round((time - clock.now()) * 1000));
            // Snapshot the loop that just finished before this step joins the next one.
            const loopCompleted = flat === 0 && scheduledRef.current > 0;
            let finishedSteps: PatternMicStep[] | null = null;
            if (loopCompleted) {
                finishedSteps = loopStepsRef.current.slice();
                loopStepsRef.current = [];
            }
            const expected = Object.values(bars[barIndex]?.steps?.[stepInBar]?.events ?? {})
                .filter((event) => !thumbOnlyRef.current || event.finger === "p");
            // A pinch is one hit. A ring, a muted step, or a finger step in thumb-first mode is not.
            if (expected.length > 0) {
                loopStepsRef.current.push({ timeSec: time, bar: barIndex });
            }
            scheduleStepPlucks(barIndex, stepInBar, delayMs);
            if (audioRef.current) {
                try {
                    scheduleClick(getSoundEngineContext(), time, stepInBar === 0);
                } catch {
                    // Audio unavailable — visual practice still works.
                }
            }
            scheduledRef.current += 1;
            const timer = window.setTimeout(() => {
                setCurrentStep(flat);
                if (!loopCompleted || finishedSteps === null) return;
                const endSec = time;
                const startSec = finishedSteps.reduce((min, step) => Math.min(min, step.timeSec), endSec);
                const onsets = loopOnsetsRef.current.filter((onset) => onset >= startSec && onset < endSec);
                loopOnsetsRef.current = loopOnsetsRef.current.filter((onset) => onset >= endSec);
                const earned = bpmRef.current >= params.targetBpm;
                if (earned && micOnRef.current) {
                    const result = patternMicPass(finishedSteps, onsets, inputLatencyRef.current);
                    if (result.pass) {
                        recordLoopPass(moduleId, exercise.id, undefined, true);
                        setRunEarned(false);
                        return;
                    }
                }
                setRunEarned(earned);
            }, delayMs);
            timersRef.current.push(timer);
            nextStepTimeRef.current += stepSeconds(bpmRef.current);
        }
    };

    const start = () => {
        stop();
        playingRef.current = true;
        listenCancelRef.current?.();
        listenCancelRef.current = null;
        let clock: { now(): number } | null = null;
        try {
            const ctx = getSoundEngineContext();
            audioRef.current = true;
            clock = { now: () => ctx.currentTime };
        } catch {
            // Audio unavailable — the loop still highlights steps on the wall clock.
            audioRef.current = false;
            clock = { now: () => performance.now() / 1000 };
        }
        clockRef.current = clock;
        if (!clock) {
            playingRef.current = false;
            return;
        }
        // Count-in (plan 5.2 "odliczanie, potem pętla"): one bar of the pattern's meter —
        // meterBeats clicks at the current bpm, accent on the first — then the loop begins.
        // Scheduled through this component's click policy instead of playCountInClicks so
        // Stop/Start can cancel the pending clicks (playCountInClicks has no cancel handle);
        // the same lead margin and click constants as playCountInClicks are kept.
        scheduledRef.current = 0;
        const leadSec = 0.08;
        const beatSec = 60 / Math.max(1, bpmRef.current);
        const countInEnd = clock.now() + leadSec + meterBeats * beatSec;
        countInNodesRef.current = [];
        if (audioRef.current) {
            for (let beat = 0; beat < meterBeats; beat += 1) {
                try {
                    const node = scheduleClick(getSoundEngineContext(), clock.now() + leadSec + beatSec * beat, beat === 0);
                    countInNodesRef.current.push(node);
                } catch {
                    // Audio unavailable — the silent count-in still delays the loop start.
                }
            }
        }
        nextStepTimeRef.current = countInEnd;
        loopStepsRef.current = [];
        loopOnsetsRef.current = [];
        patternStartRef.current = countInEnd;
        detectorRef.current = new RmsOnsetDetector({
            refractorySec: stepSeconds(bpmRef.current) * STEP_REFRACTORY_RATIO,
        });
        setPlaying(true);
        intervalRef.current = setInterval(() => tick(), 25);
        tick();
        if (micOnRef.current) startMicCapture();
    };

    /** Tempo changes take effect on the next step; dropping below the target revokes the earned run. */
    const changeBpm = (value: number) => {
        setBpm(value);
        bpmRef.current = value;
        if (value < params.targetBpm) setRunEarned(false);
        if (playingRef.current && micOnRef.current) {
            detectorRef.current = new RmsOnsetDetector({
                refractorySec: stepSeconds(value) * STEP_REFRACTORY_RATIO,
            });
        }
    };

    const handleRun = () => {
        if (!runEarned) return;
        recordDrillRun(moduleId, exercise.id);
        // One mark per completed loop: the next run needs another full pass.
        setRunEarned(false);
    };

    const activeBar = currentStep !== null && stepsPerBar > 0
        ? bars[Math.floor(currentStep / stepsPerBar)]
        : bars[0];

    // A pattern keeps the chord shape faded behind the sounding step. A piece has no
    // shape: only the notes of the current step (step 0 while stopped, so the board is not blank).
    const boardNotes = ((): NoteStatus[] => {
        if (!activeBar) return [];
        const stepEvents = currentStep !== null && stepsPerBar > 0
            ? activeBar.steps[currentStep % stepsPerBar]?.events ?? {}
            : activeBar.shape
                ? {}
                : activeBar.steps[0]?.events ?? {};
        if (!activeBar.shape) {
            return Object.values(stepEvents)
                .filter((event) => !thumbOnly || event.finger === "p")
                .map((event): NoteStatus => {
                    const stringIndex = event.string - 1;
                    return {
                        position: { stringIndex, fret: event.fret, note: getNoteAt(tuning[stringIndex] ?? "E", event.fret) },
                        status: "active",
                        emphasis: event.finger === "p" ? "strong" : "normal",
                    };
                });
        }
        return activeBar.shape.frets.flatMap((fret, index): NoteStatus[] => {
            if (fret < 0) return [];
            const stringIndex = 5 - index; // frets run string 6 → 1; stringIndex 0 = high E
            const string = stringIndex + 1;
            const event = stepEvents[string];
            if (event && (!thumbOnly || event.finger === "p")) {
                return [{
                    position: { stringIndex, fret, note: getNoteAt(tuning[stringIndex] ?? "E", fret) },
                    status: "active",
                    emphasis: event.finger === "p" ? "strong" : "normal",
                }];
            }
            return [{
                position: { stringIndex, fret, note: getNoteAt(tuning[stringIndex] ?? "E", fret) },
                status: "idle",
                opacity: 0.4,
            }];
        });
    })();

    return (
        <ExerciseFrame
            engine={exercise.engine}
            name={t(exercise.nameKey)}
            description={t(exercise.descKey)}
            thresholdLabel={t("improv.pick.threshold", { required: params.requiredRuns, bpm: params.targetBpm })}
            passed={passed}
            unverified={passed && !isExerciseVerified(exercise, progress)}
        >
            {isNonGating(exercise) && (
                <Badge variant="secondary" className="w-fit text-[10px]">{t("improv.practiceLink.extra")}</Badge>
            )}

            <div className="flex flex-wrap items-center gap-2">
                <Button type="button" size="sm" variant="outline" disabled={playing || !activeBar} onClick={listen}>
                    <Volume2 className="mr-2 h-4 w-4" />
                    {t("improv.pick.listen")}
                </Button>
                <div className="flex items-center gap-2">
                    <Switch
                        id={`${exercise.id}-thumb`}
                        checked={thumbOnly}
                        onCheckedChange={setThumbOnly}
                    />
                    <Label htmlFor={`${exercise.id}-thumb`} className="text-xs">{t("improv.pick.thumbOnly")}</Label>
                </div>
                <Button
                    type="button"
                    size="sm"
                    variant={micOn ? "secondary" : "outline"}
                    onClick={() => {
                        const next = !micOn;
                        micOnRef.current = next;
                        setMicOn(next);
                        setMicError(false);
                        if (!next) {
                            stopMicCapture();
                            return;
                        }
                        if (playingRef.current) startMicCapture();
                    }}
                >
                    {micOn ? <MicOff className="mr-2 h-4 w-4" /> : <Mic className="mr-2 h-4 w-4" />}
                    {micOn ? t("improv.pick.micDisable") : t("improv.pick.micEnable")}
                </Button>
            </div>
            {micOn && (
                <p className="text-xs text-muted-foreground">
                    {micError ? t("improv.pick.micError") : t("improv.pick.micHint")}
                </p>
            )}

            {activeBar ? (
                <>
                    {/* One bar per row-group on the phone, two on the desktop — no horizontal scroll. */}
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        {bars.map((bar, barIndex) => (
                            <div key={`${bar.chord}-${barIndex}`} className="rounded-lg border border-border bg-card/60 p-3">
                                <p className="mb-1 text-xs font-semibold text-muted-foreground">
                                    {t("improv.pick.bar", { bar: barIndex + 1 })}{bar.chord ? ` · ${localizeToken(bar.chord)}` : ""}
                                </p>
                                <div
                                    className="grid items-stretch gap-y-0.5"
                                    style={{ gridTemplateColumns: `1.25rem repeat(${stepsPerBar}, minmax(0, 1fr))` }}
                                >
                                    {[6, 5, 4, 3, 2, 1].map((string) => (
                                        <Fragment key={string}>
                                            <div className="flex items-center justify-center text-[10px] tabular-nums text-muted-foreground">{string}</div>
                                            {bar.steps.map((step, stepIndex) => {
                                                const current = barIndex * stepsPerBar + stepIndex === currentStep;
                                                const event = step.events[string];
                                                return (
                                                    <div
                                                        key={stepIndex}
                                                        className={cn(
                                                            "flex min-h-[2.25rem] flex-col items-center justify-center rounded-sm px-0.5",
                                                            current && "bg-primary/15",
                                                        )}
                                                    >
                                                        {event ? (
                                                            <>
                                                                <span className="text-xs font-semibold leading-tight tabular-nums">{event.fret}</span>
                                                                <span
                                                                    className={cn(
                                                                        "text-[10px] font-bold leading-tight",
                                                                        event.finger === "p" ? "text-amber-600 dark:text-amber-300" : "text-sky-600 dark:text-sky-300",
                                                                        thumbOnly && event.finger !== "p" && "opacity-[0.35]",
                                                                    )}
                                                                >
                                                                    {event.finger}
                                                                </span>
                                                            </>
                                                        ) : step.muted.includes(string) ? (
                                                            <span className="text-[10px] text-muted-foreground opacity-50">×</span>
                                                        ) : null}
                                                    </div>
                                                );
                                            })}
                                        </Fragment>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                    <Fretboard
                        frets={15}
                        activeNotes={boardNotes}
                        tuning={tuning}
                        leftHanded={leftHanded}
                        fitContainer
                        className={`rounded-lg border border-border bg-card/60 ${IMPROV_FRETBOARD_ROWS}`}
                    />
                    <p className="text-xs text-muted-foreground">{t("improv.pick.legend")}</p>
                </>
            ) : (
                <p className="text-sm text-muted-foreground">{t("improv.pick.empty")}</p>
            )}

            <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-40 flex-1 space-y-1">
                    <Label className="text-xs text-muted-foreground">{t("improv.loop.bpm", { bpm })}</Label>
                    <Slider
                        value={[bpm]}
                        min={40}
                        max={160}
                        step={5}
                        onValueChange={(values) => changeBpm(values[0] ?? params.defaultBpm)}
                    />
                </div>
                <Button type="button" size="sm" variant={playing ? "secondary" : "default"} disabled={totalSteps === 0} onClick={playing ? stop : start}>
                    {playing ? t("improv.drill.stop") : t("improv.drill.start")}
                </Button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">
                    {t("improv.pick.runs", { done: Math.min(runs, params.requiredRuns), required: params.requiredRuns })}
                </p>
                <Button
                    type="button"
                    size="sm"
                    variant={passed ? "secondary" : "default"}
                    disabled={!runEarned}
                    title={runEarned ? undefined : t("improv.pick.runNeedsTempo", { steps: totalSteps, bpm: params.targetBpm })}
                    onClick={handleRun}
                >
                    {t("improv.pick.runButton")}
                </Button>
            </div>
        </ExerciseFrame>
    );
}
