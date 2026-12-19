# Green Power Handoff

## Goal

Make `exports\green-power` playable from the secret mod command `secretM0d("Bobfriend")`, following the existing Out-Funked/Train custom-song pattern.

## Current layout

- Audio: `songs\green-power\Inst.ogg`, `Voices.ogg`, `Voices-BF.ogg`, `Voices-Keith.ogg`
- Charts and manifest: `charts\green-power\green-power-easy.json`, `green-power-normal.json`, `green-power-hard.json`, and `green-power-manifest.json`
- Runtime config: `green-power-runtime.js`, loaded from `index.html`
- The original WAVs were removed; `.gitignore` ignores `songs/green-power/*.wav`.
- No `exports\green-power` copies should remain.

## Engine integration

- `game-controller.js` registers Green Power in Freeplay when `secretM0d("Bobfriend")` runs.
- The package generator loads the selected chart and the three playback stems (instrumental, BF vocals, Keith vocals) using paths from `window.GREEN_POWER_CONFIG`.
- Difficulties are easy/normal/hard with 4/5/6 keys respectively.
- The chart's `Change Character` event is at `43076.92` milliseconds. Keep it in milliseconds: gameplay dispatch calls `triggerChartEvents(songTime * 1000, ...)`.
- The existing secret-mod initialization dynamically registers Keith and Super Keith.

## Super Keith transition: next verification priority

The user reported that the mid-song Keith-to-Super-Keith change was not visible. An in-place atlas replacement was tried but could keep drawing cached `frame.baked` canvases from Keith. The latest implementation rebuilds the `FNFCharacter` with Super Keith's atlas and Keith's opponent-side JSON/offsets. It subtracts the source JSON's base `position` from the current actor coordinates before constructing the replacement, preventing the base position from being applied twice.

Keith and Super Keith XML frame maps were verified identical; their PNG sprite sheets differ. The latest reconstruction has passed syntax and static asset/chart checks, but has **not** been visually verified in a running browser. Next, run the game, invoke `secretM0d("Bobfriend")`, play Green Power through the event (~43.08s), and confirm the visible character changes while remaining correctly positioned. If it still does not, trace event dispatch and `FNFCharacter` frame/cache behavior.

## Recent fixes and checks

- Corrected the event-time units after an earlier seconds conversion caused the swap to happen near song start.
- Moved the charts and manifest from `songs\green-power` to `charts\green-power`; updated runtime and manifest paths.
- Removed the four WAV files and added a WAV ignore rule.
- Verified the three charts have 64 sections, 156 BPM, and 444/678/782 notes (easy/normal/hard); each contains the swap event at `43076.92`.
- Last checks: `node --check game-controller.js`, `node --check green-power-runtime.js`, `git diff --check`, and a Node script verifying configured audio/chart files exist. No full gameplay/browser test has been run.

## Worktree state

Changes are uncommitted. Relevant modified files: `.gitignore`, `game-controller.js`, `game-data.js`, and `green-power-runtime.js`. Green Power chart/manifest and OGG files are untracked under the directories above. `game-data.js` has the previous ineffective Green Power global-IIFE patch removed; song registration now lives in `game-controller.js`.
