# FretMemo + Amplitude (Free Plan) - plan obserwowalnosci

## 1. Stan obecny (audyt + migracja 2026-11-28)
- SDK: `@amplitude/unified` (npm) inicjalizowany w `src/lib/analytics.ts` (wywolanie w `main.tsx`),
  poprzedni snipped CDN w `index.html` usuniety (jedna inicjalizacja, client-side).
- Konfiguracja: `serverZone: "US"` (default; `VITE_AMPLITUDE_SERVER_ZONE` = `EU`/`US`),
  `fetchRemoteConfig: true`, pelny autocapture (attribution, fileDownloads, formInteractions,
  pageViews, sessions, elementInteractions, networkTracking, webVitals, frustrationInteractions),
  Session Replay `sampleRate: 0.2` (limit free planu).
- UWAGA: `serverZone` musi zgadzac sie z centrum danych projektu Amplitude — zly zone =
  `Invalid API key` i zero danych. Klucz `1255f5...` nalezy do projektu **US** (zweryfikowane
  2026-11-28: EU endpoint odrzuca klucz, US przyjmuje). Migracja do rezydencji EU = nowy projekt
  w EU DC + nowy klucz + `VITE_AMPLITUDE_SERVER_ZONE=EU`. Klucz: `VITE_AMPLITUDE_API_KEY`,
  fallback w `analytics.ts`.
- Eventy wyslane przed zakonczeniem `initAll()` trafiaja do kolejki w wrapperze i sa
  flushowane po init (nie gubimy `fm_v2_app_loaded`).

## 2. Pokrycie eventow (`fm_v2_*`)
- Aplikacja: `app_loaded`, `route_viewed`, `navigation_clicked`, `feature_opened`,
  `opened_from_v1`, `user_activated`, `attribution_captured`, `frontend_error`,
  `web_vital_reported` (sampling 10%).
- Sesje treningowe: `practice/_ended`, `ear_training/_ended`, `rhythm/_ended`,
  `technique/_ended`, `theory/_ended`, preflight, latency calibration, PWA funnel, questy.
- **Sound Studio** (2026-11): `sound_preset_selected` (`preset_id`, `preset_kind`),
  `sound_rig_saved` (`is_new`, `block_count`), `sound_rig_deleted`,
  `sound_live_input_toggled` (`enabled`), `sound_user_model_uploaded` (`ok`, `error_code`),
  `sound_audition_played`.
- **ScoreViewer / Your Songs** (2026-11): `score_opened`, `score_playback_toggled`
  (`playing`, `guitar_mode`), `score_speed_changed`, `score_guitar_mode_toggled`,
  `score_guitar_render_finished` (`ok`, `track_count`), `score_audio_exported` (`ok`, `duration_s`),
  `score_loop_toggled`, `score_loop_weak_bars`, `score_mic_scoring_toggled`,
  `score_resume_clicked`, `score_editor_saved`/`score_editor_downloaded` (`ok`).
- **Improv Training** (2026-11): `feature_opened(improv, module_id)`, `improv_quiz_passed`
  (`module_id`, `exercise_id`, `correct`), `improv_drill_run`, `improv_loop_passed`
  (`module_id`, `verified`), `improv_practice_passed`, `improv_review_recorded`,
  `improv_entrance_test_completed` (`track`, `modules_unlocked`), `improv_unlock_all_toggled`,
  `improv_session_of_day_started` (`track`), `improv_session_finished` (`track`, `steps_done`).
- **Pozostale** (2026-11): `home_next_step_clicked`, `challenge_started` (`challenge_type`, `challenge_id`),
  `score_imported`/`score_removed` (`format`), `library_section_opened` (`section`),
  `pinned_toggled` (`item_id`, `pinned`), `ear_answer_submitted` (`mode`, `correct`),
  `me_tab_changed`, `streak_milestone` (`days`), `achievement_unlocked` (`achievement_id`).

## 3. Rekomendowane dashboardy (Amplitude)
- Adoption Funnel:
  - `fm_v2_feature_opened` (`feature_area=practice`) -> `fm_v2_practice_session_started` -> `fm_v2_practice_session_ended`.
- Cross-feature usage:
  - breakdown `fm_v2_feature_opened` po `feature_area`, `entry_source`.
- Sound Studio adoption:
  - `fm_v2_sound_preset_selected` -> `fm_v2_sound_audition_played` -> `fm_v2_sound_rig_saved`;
  - live input: `fm_v2_sound_live_input_toggled(enabled=true)` vs `error_code`.
- Guitar mode (ScoreViewer):
  - `fm_v2_score_guitar_mode_toggled` -> `fm_v2_score_guitar_render_finished(ok=true)`;
  - ratio `ok=false` jako health-check renderu NAM.
- Improv progress:
  - `fm_v2_improv_session_of_day_started` -> `fm_v2_improv_session_finished`;
  - loop passes: `verified=true` vs `false` (mikrofon) per `module_id`.
- Retencja: `streak_milestone`, `achievement_unlocked` i `user_activated` jako momenty aktywacji.
- Technique performance:
  - `fm_v2_technique_session_started` vs `fm_v2_technique_session_ended`,
  - mediana `duration_seconds`, `final_bpm`, `completed_steps`.
- PWA conversion:
  - `fm_v2_pwa_install_available` -> `install_prompt_clicked` -> `fm_v2_pwa_install_prompt_result(outcome=accepted)` -> `fm_v2_pwa_installed`.
- Replay triage:
  - filtruj sesje z niska skutecznoscia (`accuracy`) i odtwarzaj je przez Session Replay.

## 4. Guardrails dla Free plan
- Trzymaj niska kardynalnosc:
  - kontrolowane wartosci dla `feature_area`, `entry_source`, `mode`, `preset_id` (built-in id lub `custom`),
  - NIE wysylamy tytulow utworow ani hashy zawartosci utworow w propsach.
- Eventy per-odpowiedz (`ear_answer_submitted`, `improv_*`) sa lekkie; jesli miesieczny wolumen
  eventow podejdzie do limitu free planu, pierwszym kandydatem do wylaczenia jest
  `ear_answer_submitted` i `improv_review_recorded`.
- `networkTracking` (autocapture) dodaje wolumen na kazdy fetch (m.in. assety audio) —
  obserwuj limit; wylaczenie = usuniecie flagi w `analytics.ts`.
- Kontroluj sampling replay:
  - start od `0.2`, podnos tylko jesli miesieczny wolumen sesji jest niski.

## 5. Minimalna konfiguracja env
- `VITE_AMPLITUDE_API_KEY=<api_key>` (opcjonalny; fallback w `analytics.ts`)
- `VITE_AMPLITUDE_SERVER_ZONE=US` (musi odpowiadac centrum danych projektu; EU tylko z kluczem projektu EU)
- `VITE_AMPLITUDE_REPLAY_SAMPLE_RATE=0.2`
