# Anthony's Face Lab

> **Per-face liveness, retained live movement and physical-trial measurement.** See the [current acceptance audit](docs/ANTHONYS_FACE_LAB_MOVEMENT_AND_PHYSICAL_EVALUATION_CHECKLIST.md) for verification status. The [original meter audit](docs/ANTHONYS_FACE_LAB_LIVENESS_METER_IMPLEMENTATION_CHECKLIST.md) documents the capture-proof baseline. Real-camera and spoof-presentation measurements remain operator work. No deployment was performed.

A standalone React JavaScript + MUI prototype for browser-local YuNet/SFace face recognition. Enrollment, verification, settings, people, templates, probe embeddings and capture history stay in localStorage. No application server or database service is required.

## Android and iPhone

See the [architecture review and mobile acceptance checklist](docs/MOBILE_COMPATIBILITY_REVIEW.md) for the implementation, measured asset sizes, compatibility limits and proposed next steps. Use a trusted HTTPS origin for camera access from a phone. The default development server listens only on this computer. Use current Chrome on Android or Safari on iPhone. Physical-device acceptance remains open.

Tap **Start live scan**, allow camera access and hold the phone steady. Enter a name and tap **Start checks**. Complete the enabled turns or blink, then follow the movement instructions until both checks pass. A high displayed percentage alone cannot save a sample. Rotating into a different camera geometry restarts tracking and requires confirmation of unfinished faces. Sealed reviews and pending saves remain available.

The model and camera preview start together on Enroll and Scan. MediaPipe loads a single verified runtime variant. Browsers without a usable worker canvas run the same motion checks on the page. Scan still reports similarity with advisory movement feedback. A green Scan result cannot authorize an attendance action.

## Multiple appearances and evaluation

Enroll retains up to five samples per person. Add face samples across days, such as with/without makeup or glasses; label, replace and delete samples individually. All eligible samples have equal standing. Settings controls left/right turns and optional blinking for future enrollment sessions; new live enrollments require at least one enabled challenge and a separate motion-evidence meter pass. Guided capture collects front/slight-left/slight-right references for atomic review and saving. Scan compares against every eligible sample and ranks each person by their best score. Changing the winning sample does not reset the person's stability window. Once confirmed, tracking continues without repeated SFace comparisons while its supporting references remain valid.

**Evaluate recognition** collects fresh, manually labeled webcam trials for known and unenrolled participants. It evaluates all eligible samples, preserves historical paired reports, shows independent error categories and denominators, and explores 20–95% thresholds. The live 85% threshold stays fixed. Reports are marked outdated when references change; explicitly rerun compatible saved probes. Evaluation never creates enrollments or attendance/identification events. Full reference/video frames are not retained.

See [the multi-sample specification](docs/ANTHONYS_FACE_LAB_MULTI_SAMPLE_EVALUATION_SPEC.md). Physical-camera and held-out participant evaluation remain necessary before choosing a different threshold.

## Run

Use Node.js 20.20+ or a current supported LTS release, and npm. Run commands from the repository root.

```powershell
npm.cmd run dev
```

Open the URL printed by Vite. For a fresh checkout:

```powershell
npm.cmd ci
npm.cmd run setup:assets
npm.cmd run dev
```

`setup:assets` downloads the official models using the exact revision and SHA-256 hashes in `asset-lock.json`, copies the pinned runtime assets, and writes the browser model manifest. It needs internet access during setup. The application subsequently serves all assets locally. Keep `asset-lock.json` when rebuilding; it is the reproducibility record.

## Try it

1. On **Enroll**, click **Start live scan**. Faces are compared automatically against all eligible enrollees. Each unmatched, stable face gets its own name field in **Current match similarity**. Multiple people can enroll together. Enter its name and tap **Start checks** or press **Enter** to confirm browser-local storage and begin enrollment. An internal code is generated; no person selector or employee-code entry is needed.

2. Keep each named face visible and follow the enabled prompts in its own face box (turns default on; blink default off). **Liveness evidence** separately observes natural blinking, slight head movements and expression changes. Capture starts automatically when both the meter and configured challenge pass and a fresh, usable capture is ready. The name and sample save atomically, so failed or abandoned new captures leave no empty person. Existing faces show their matched record; explicitly choose **Add face sample** or replace a sample to extend it. Every visible face keeps its own match analysis, percentage, closest-reference thumbnail and status. Several named faces can capture independently. Ambiguous or lost association blocks only the affected person, without resetting other people's progress.

3. On **Scan face**, click **Start scanning**. Each face shows its own closest enrolled record, stored thumbnail and similarity. Amber means unconfirmed, below 85%, ambiguous or conflicting. Three consistent comparisons **at least 85%**, with a unique winner and a 0.05 raw-score separation from the runner-up, turn that face green. Exactly 85% qualifies. Closest suggestions below threshold remain Unknown in history. Scanning continues automatically and suppresses duplicate rows.

4. Open **Local database** to inspect People, Templates, Captures, and Settings/Metadata. Each **View** dialog exposes the full stored record, including numeric face embeddings.

5. Use **Settings** to change thumbnail retention. Scan uses raw cosine >= 0.85 with stability/uniqueness; enrollment consistency retains > 0.85. **Export JSON** includes the entire database. Deletion and reset always require an explicit action.

**Diagnostic image enrollment** and **Diagnostic image comparison** in Settings open the diagnostic capture flows. It runs the real models, displays similarity and saves diagnostic records, but cannot complete liveness or produce a live match. Image-created templates are excluded from live verification. Fixtures under `tests/fixtures/` are never automatically seeded into localStorage.

Completed challenge steps stay saved for the same tracked face during the camera session. Wrong movements or delays retry the current instruction and retain earlier passed steps. Capture starts automatically once configured checks and a fresh same-pose reference are ready. A rejected capture explains what to correct and retains completed steps for retry. Changing/lost or ambiguous tracking invalidates only the affected enrollment session. Other named faces continue. Stop cancels unfinished captures and live tracking evidence. Sealed reviews and failed-save operations remain available for explicit save, retry or discard; their original capture evidence is retained. Reload still loses unsaved in-memory work.

**Scan face** searches the complete eligible local gallery independently for each tracked face. Its **Liveness evidence** meter is advisory and separate from matching; Scan gives no challenge instructions and identity acceptance is not gated by this meter. Recorded recognition events retain their existing `not_checked` liveness meaning. Enrollment's earlier challenge and meter proof are separate provenance. Being enrolled does not guarantee a score above the requested cutoff. **Settings → Diagnostic image comparison** retains selected-person image testing separately from automatic scanning.

Each face previews its closest record at any measured score; green still requires stable, unique acceptance. A missing enrollment photo uses a placeholder. Per-face **Low light**, **Overexposed** and **Uneven lighting** labels are advisory; Enroll adds corrective guidance without resetting completed steps. Use even frontal light and avoid bright windows behind the face. See the [closest-record and lighting specification](docs/STK_CLOSEST_FACE_MATCH_AND_LIGHTING_SPEC.md) for current policy and test criteria.

After recognition, **Tracking confirmed face** keeps that identity/photo green while the same face remains continuously tracked. SFace stops comparing that track; **Confirmed similarity** retains the original accepted score. Disappearance or lost/ambiguous tracking requires a new confirmation. Other visible faces continue searching independently. Removing or replacing the confirmed enrollment also invalidates its label.

Camera access needs localhost or HTTPS. Model loading is explicit and may take longer on the first visit. Ready sessions can run inference without network access; a cold offline reload is outside the MVP. Clearing browser data, changing origin/port, or using another profile creates a different local database.

## Storage behavior

The initial key is `stk:face-prototype:v1:standalone:stk-prototype:db`. The repository commits one validated JSON envelope per operation. An exclusive Web Lock allows one writer tab; other tabs observe data in read-only mode. Close the writer and reload another tab to take over.

Limits are 50 people, five samples per person, 100 recognition evaluation trials, 100 physical trials, 200 combined capture/identification history records, and a conservative 3 MiB estimated storage budget. The first reached limit blocks additions; there is no automatic eviction. A failed write leaves prior data intact and keeps the new result explicitly unsaved. Retry reuses the same operation ID without repeating inference. Physical-trial reviews survive in-app navigation; a full reload loses unsaved transient reviews.

Retained thumbnails are at most 96 × 96 JPEG and 4,096 characters. Embeddings contain 128 normalized numeric values. Full video and source frames are not retained. Corrupt or unsupported data is preserved for download; recovery never silently resets the database. Reset touches only the prototype's scoped key.

Schema 1/2/3/4 migrates atomically to schema 5 under the existing writer lock and key. Historical scores, outcomes and threshold snapshots remain unchanged; old templates show that enrollment liveness was not checked. Historical identification v1 uses >85%; historical v2 uses >=85%; new v3 uses >=85% with person-level multi-sample ranking. Export before upgrading when you need a backup. Failed migration preserves original data for recovery.

This is a local test database accessible to scripts on the same origin. Results remain non-authoritative. MediaPipe landmarks support a **basic randomized motion challenge** and a separate motion-evidence score. The score measures observed event completion, not the probability that someone is alive. Photo/video replay, masks and virtual-camera injection remain unvalidated. Similarity percentage is a raw score conversion, not identity probability; 0.85 is much stricter than the former experimental 0.363 threshold. Target-user/camera calibration and production STK authorization remain separate acceptance work.

## Architecture and STK integration

```text

src/app/                              Standalone shell, theme composition and routing

src/features/face-recognition/        Public feature entry, contracts, pages and UI

src/components/dialogs/faceRecognition/  Dialogs following STK placement rules

src/utils/hooks/faceRecognition/      Hooks, workflows, persistence and image helpers

src/workers/                         Worker entry for OpenCV.js and ONNX Runtime

src/theme/                           MUI theme tokens and component defaults

public/models/                       Verified ONNX weights and manifest

public/runtime/                      Pinned local OpenCV.js / ONNX WASM assets

tests/                               Unit, browser and native-reference fixtures

```

`features/face-recognition/index.js` is the public boundary. The module has no root router or theme provider. A host can inject services and mount the exported screens under its existing providers:

```jsx
import { FaceRecognitionModule, EnrollmentPage } from './features/face-recognition';

// Inside the existing STK theme and router:

<FaceRecognitionModule services={services}>
  <EnrollmentPage />
</FaceRecognitionModule>;
```

`createPrototypeServices({ context, baseUrl, repository, engine })` builds the local workflow, or supply the `context`, `repository`, `engine` and `workflow` service object directly. Hooks and standalone functions remain under `utils/hooks`; dialogs remain under `components/dialogs`. There are no imports from the production STK checkout.

Later, replace `FaceWorkflow` with an STK API adapter for server-authoritative enrollment/verification, replace local queries with scoped API queries, and supply actual company/store/employee identity from STK. Keep the raw database viewer prototype-only. Production attendance must use a server-issued decision tied to employee, scope and action; it must not trust a browser score.

`liveIdentificationWorkflow.js` coordinates the gallery, per-face evidence, continuous scanning and deduplicated events. `liveFaceWorkflow.js` retains guided enrollment; `faceWorkflow.js` retains enrollment/diagnostic operations. Schema 5 preserves historical records and their interpretation. See the [automatic identification specification](docs/STK_AUTOMATIC_FACE_IDENTIFICATION_SPEC.md), [UML](docs/STK_FACE_RECOGNITION_PROTOTYPE_UML.puml), and [validation record](docs/IMPLEMENTATION.md).

## Validation

The [live tracking specification](docs/STK_LIVE_FACE_TRACKING_SPEC.md) covers multi-face overlays, the matching percentage, basic liveness and session persistence. See [implementation evidence](docs/IMPLEMENTATION.md) for verified behavior and remaining physical-device acceptance.

```powershell
npm.cmd test
npm.cmd run build
# With Chrome and Playwright WebKit installed
npm.cmd run test:mobile
# Run while the dev server is available at http://127.0.0.1:5190:
npm.cmd run dev -- --port 5190 --strictPort
# In a second terminal:
npm.cmd run test:e2e
```

The regular browser suite uses installed Google Chrome. The mobile command builds the production bundle, serves it on loopback and runs synthetic mobile camera checks with real inference using Chrome and Playwright WebKit. `PROTOTYPE_URL` can select a production preview; source-level native parity is skipped for that mode. The camera lifecycle test uses Chrome's synthetic camera device, not a physical webcam.

Native parity fixtures are checked in. To regenerate them, create a development-only Python environment with `opencv-python-headless==4.12.0.88` and run `scripts/reference-fixtures.py`. Python is never involved in serving or using the application. The script writes the detector landmarks and normalized SFace vectors used by the browser parity test.

## Build and hosting

`npm.cmd run build` produces a static `dist/` directory. Test it using `npm.cmd run preview`. The build also packages the unchanged FP32 SFace model into two verified parts totaling 32.88 MB. Serve the `.shuffle.bin` files unchanged. The verified original remains available for fallback. Deploy on an HTTPS static host that accepts the SFace model's approximately 38.7 MB file, with SPA fallback to `index.html` and WASM MIME support. Cloudflare Pages' 25 MiB per-asset limit requires a separate, tested asset-serving arrangement; do not upload the current build unchanged there. No deployment was performed by this task.

### Vercel

Use the directory containing `package.json` and `vercel.json` as the Vercel project root, with the **Vite** framework preset, **`npm run build`** build command, and **`dist`** output directory.

The included `vercel.json` rewrites page requests to `index.html` so React Router can resolve `/enroll`, `/scan`, `/database` and `/settings` on direct visits or browser refresh. This follows [Vercel's Vite SPA guidance](https://vercel.com/docs/frameworks/frontend/vite#using-vite-to-make-spas). Commit and push the configuration to the branch Vercel deploys, then wait for a new deployment; the existing deployment cannot pick up local file changes. After deployment, open each page URL directly and refresh it.

## Models and notices

Exact model provenance and hashes are in `asset-lock.json`; input/output conventions and quality gates are in `public/models/model-manifest.json`. The detector uses its declared **640 × 640** input and BGR 0–255 planes. Five-point alignment produces a **112 × 112** RGB SFace input without unrelated pixel normalization. The OpenCV.js UMD wrapper has a documented `globalThis` adaptation for module workers in `setup-assets.mjs`; the underlying package is pinned.

Current automatic identification uses `identify-85-multisample-v3`: cosine >= 0.85, stable and unique. Historical `identify-85-strict-v1` and enrollment consistency retain > 0.85. These thresholds have not been calibrated for operational use. The MediaPipe 1.2.0 package, Face Landmarker bundle revision 1 and local runtime hashes are recorded in `public/models/liveness-manifest.json`. `setup:assets` also prepares these assets; `node scripts/setup-liveness.mjs` prepares them independently. A model/hash/preprocessing change requires compatible enrollment or re-enrollment. Review code/model notices in `public/licenses/` before redistribution. Development fixtures are excluded from the production build.

## Configurable enrollment and guided sets

Choose **Add one sample** or **Guided set — three samples** on Enroll. Guided mode requires three free slots, completes configured liveness once, then captures front, slight left and slight right. On Enroll, capture runs automatically at each ready pose after name confirmation or an explicit add/replace action. Review each person's sealed samples while the camera and other people continue, then **Save three samples** for that person. Failed storage leaves the review available; discard never removes existing samples. Exactly 85% qualifies on Scan; enrollment capture consistency remains strictly above 85% against its own same-pose candidate.

Settings offers independent **Turn left**, **Turn right** and **Blink** switches. Changes apply to the next session. Every enabled test is required; at least one must be enabled for new live enrollment. Historical all-disabled records retain **Not checked — disabled in Settings**. Blink uses observed open/closed/open eye scores through the existing MediaPipe worker; low sampling cadence cannot silently pass it. Turning off the prompted Blink challenge does not disable the meter's passive blink observations. This remains basic liveness, with physical-camera replay resistance unvalidated.

Current behavior and acceptance requirements: [equal samples and configurable liveness specification](docs/ANTHONYS_FACE_LAB_SAMPLE_MATCHING_AND_CONFIGURABLE_LIVENESS_SPEC.md). Scan keeps its confirmed reference and score while tracking the same face; new evaluation reports use every eligible sample without a primary baseline.

### Curated sample comparison

Evaluate offers **Compare 1 / 3 / 5 samples** alongside all-samples evaluation.
Load models, select a cohort and order each person's references, then freeze the
experiment. Each selected person needs at least three eligible references;
five each enables the third comparison. The first reference is an evaluation
baseline only; live Scan still uses every eligible reference.

Record actual identity, a capture-session label, lighting, appearance and pose.
Use separately captured probes and include genuinely non-enrolled participants.
The same three observations are replayed against each nested reference set at
85%, with the existing margin, uniqueness and stability rules. Results separate
correct, missed, wrong-person and unknown outcomes, with paired changes and
participant breakdowns. Reference changes make results historical; they never
silently substitute new samples. The comparison report export omits probe vectors;
full database export includes biometric vectors. Keep the 100-trial/3 MiB limits
in mind when designing pilot batches.

See [the curated-sample specification](docs/ANTHONYS_FACE_LAB_CURATED_SAMPLES_AND_COMPARATIVE_EVALUATION_SPEC.md).

## Multiple enrollment capture

Each face card owns its name confirmation, immutable liveness settings, challenge
steps, capture consistency checks, optional three-sample review and pending save.
A shared MediaPipe worker returns up to ten poses and optional eye-blink scores;
exclusive overlap matching associates those observations with tracked faces.
The order returned by the two models is never treated as identity.

Historical automatic captures use `enrollment-per-face-liveness-v2`. History records the
actual scene face count separately from the single target, plus track/detection
IDs, capture/pose timestamps and bounding-box association evidence. Historical
single-face policies retain their original rules. Schema 5 and storage limits
remain. Writes are atomic per person; retrying one failed capture does not repeat
or discard another person's saved or pending capture. Physical-camera throughput
and usability with a group still require evaluation.

## Liveness evidence meter

Every tracked face on Enroll and Scan has its own live movement meter alongside detection confidence and match similarity. Once a blink, supported expression, or head rotation is detected, the meter shows one calculated percentage for that movement. A later movement replaces the stored magnitude for that signal, so the meter rises or falls from the new calculation. Jitter, coefficient-only changes, and box translation do not count. The meter does not reset after a period of stillness. Completed enrollment checks remain ready; their accepted proof and sealed captures do not change with the live display.

The original capture-proof algorithm remains separate: blink/head/expression weights are 40/25/35, requiring at least 60 points from two completed signal families and sufficient fresh observations over at least two seconds. Live movement reaching 100% does not replace this gate or the configured enrollment challenge. Neither percentage is a calibrated probability. See the [movement amendment](docs/ANTHONYS_FACE_LAB_LIVE_MOVEMENT_RETENTION_SPEC.md).

Enroll requires both this meter and the separate configured challenge. A confirmed name or explicit Add/Replace action starts fresh meter evidence. The configured movement percentage (90% by default) is an additional requirement. Accepted proof remains valid for a continuous face session. A quiet face does not need to repeat completed checks. Current capture quality and association must still be usable. Disappearance, uncertain tracking, camera shutdown or a new operation requires fresh evidence. Each person's sealed guided review and failed save retain their original proof for retry.

New live captures use `enrollment-per-face-meter-v3` and `motion-evidence-v1`, with compact proof recorded separately from challenge evidence on attempts and samples. Schema 5 and historical rules remain; old samples show **Not recorded** for the meter and do not require bulk re-enrollment. Scan's meter stays transient and advisory, including after identity confirmation. Basic motion signals can occur in replayed videos; physical-camera and attack-presentation evaluation is still required.

## Physical camera and spoof trials

On **Evaluate recognition**, choose **Physical camera and spoof trials**. Enter the session/device labels and conditions, choose a 15/30/60-second duration, and acknowledge authorization for local testing. At least one prompted challenge must be enabled in Settings. The measurement clock starts after the camera is ready, excluding initialization and permission wait.

Each continuous face segment gets independent meter and challenge checks. At the end, explicitly label segments **Genuine person**, **Attack presentation** with a subtype, or **Unscored**, then save. Stop, hiding, navigation and worker/camera failures interrupt measurement. Interrupted/lost segments and missing observations are excluded from completed-result denominators; no observations means **Unmeasured**. Reports show counts, cadence, gaps, time to pass and condition coverage. Repeated segments are not independent participants.

Trials use optional schema-5 `physicalTrials` under the existing storage budget. Old databases without this collection still load. Saved trials contain bounded conditions, camera/model/policy provenance, aggregate metrics and compact proof; they do not store images, video, embeddings or raw landmarks. View them in **Local database → Physical trials**, export JSON or delete individual trials. Failed saves retain the exact sealed operation for retry without rescanning.

The tool supports operator-run physical evaluation. Automated fixtures do not establish real-camera usability or certified presentation-attack detection. See the [physical evaluation specification](docs/ANTHONYS_FACE_LAB_PHYSICAL_CAMERA_EVALUATION_SPEC.md).

See the [meter specification](docs/ANTHONYS_FACE_LAB_LIVENESS_METER_SPEC.md) and [implementation coverage](docs/ANTHONYS_FACE_LAB_LIVENESS_METER_IMPLEMENTATION_CHECKLIST.md).
