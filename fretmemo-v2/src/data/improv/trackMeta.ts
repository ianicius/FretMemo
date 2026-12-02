/**
 * Identity of every learning track: id, roadmap path and search-engine text.
 * Kept free of curriculum imports so the app shell (SeoManager) can read it
 * without pulling the lesson data into the main bundle. The full registry in
 * tracks.ts builds on these entries.
 */

export interface TrackMeta {
    /** Also the last path segment of the roadmap (`/learn/<id>`). */
    id: string;
    /** Roadmap path. Module pages live at `/learn/<trackId>/<moduleId>`. */
    path: string;
    /** Page title and description of the roadmap (English, like the rest of SeoManager). */
    seo: { title: string; description: string };
}

/** Track list. Module and session paths hang off this prefix. */
export const LEARN_PATH = "/learn";

/** Day session. The track id rides in `?track=` when one is selected. */
export const LEARN_SESSION_PATH = `${LEARN_PATH}/session`;

export function trackPath(trackId: string): string {
    return `${LEARN_PATH}/${trackId}`;
}

export function modulePath(trackId: string, moduleId: string): string {
    return `${trackPath(trackId)}/${moduleId}`;
}

export const TRACK_META = {
    improv: {
        id: "improv",
        path: trackPath("improv"),
        seo: {
            title: "Guitar Improv Training Roadmap | FretMemo",
            description: "Learn guitar improvisation step by step with a 22-module roadmap covering scales, modes, arpeggios, chord tones, and backing-track practice.",
        },
    },
    voicings: {
        id: "voicings",
        path: trackPath("voicings"),
        seo: {
            title: "Guitar Triads & Voice Leading Roadmap | FretMemo",
            description: "Learn guitar triads in 12 modules: inversions on every string set, the whole fretboard map, voice leading through real progressions, and triads in your solos.",
        },
    },
    sevenths: {
        id: "sevenths",
        path: trackPath("sevenths"),
        seo: {
            title: "Seventh Chords & Comping Roadmap | FretMemo",
            description: "Learn seventh chords and comping in 12 modules: shell voicings, drop 2 and drop 3 on every string set, guide tones, and comping real progressions over swing and bossa backing tracks.",
        },
    },
    blues: {
        id: "blues",
        path: trackPath("blues"),
        seo: {
            title: "Blues Guitar Roadmap | FretMemo",
            description: "Learn blues guitar in 14 modules: the 12-bar form, shuffle rhythm, string bends with pitch feedback, licks, phrasing, and playing the changes over backing tracks.",
        },
    },
    ear: {
        id: "ear",
        path: trackPath("ear"),
        seo: {
            title: "Ear Training Roadmap for Guitarists | FretMemo",
            description: "Train your ear in 12 modules: scale degrees after a cadence, intervals, chord qualities and inversions, chord functions and progressions, then play back what you hear on the guitar.",
        },
    },
    fingerstyle: {
        id: "fingerstyle",
        path: trackPath("fingerstyle"),
        seo: {
            title: "Fingerstyle Guitar Roadmap | FretMemo",
            description: "Learn fingerstyle guitar in 14 modules: right-hand posture and p-i-m-a naming, arpeggio patterns over open chords, planting, block chords, Travis picking with alternating bass, and stage IV pieces — melodies over a bass, classical etudes, and a Travis tune.",
        },
    },
    rhythm: {
        id: "rhythm",
        path: trackPath("rhythm"),
        seo: {
            title: "Guitar Rhythm Roadmap | FretMemo",
            description: "Learn rhythm in 12 modules: the quarter-note pulse and eighths, strumming patterns in 4/4, dotted notes, triplets and other grids, then syncopation and one pattern through a chord change.",
        },
    },
} satisfies Record<string, TrackMeta>;

export const TRACK_META_LIST: TrackMeta[] = Object.values(TRACK_META);
