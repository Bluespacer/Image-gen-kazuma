# Local testing

Cloud sessions can only test against mocks (`dev/mock-comfy.mjs`, `dev/mock-llm.mjs`). Image and
prompt quality, real renders and real chats have to be checked on a real install. This file has two
parts: an automated e2e suite you run against your own SillyTavern, and a manual checklist for what
only a person (or a local Claude session driving the browser) can judge.

Setup assumed below: SillyTavern, ComfyUI and Playwright all running natively on the same Windows
machine, with this repo cloned into ST's third-party extensions folder as `Image-gen-kazuma`.

## Before you start (real install)

- In the extension settings, the ComfyUI URL is `http://127.0.0.1:8188`. Generation goes through
  the ST server, so this address is resolved on the machine running ST. (Only if ST runs somewhere
  else, e.g. in Docker, use an address that machine can reach, such as
  `http://host.docker.internal:8188`, and start ComfyUI with `--listen`.)
- If the LoRA list is empty, install the bundled `server-plugin/` (see README).
- Pick a workflow and checkpoint once in the UI, and check one image generates by hand. Saved
  profiles keep their own checkpoint: if you renamed or replaced a model file, re-pick it in every
  profile that uses it (the extension warns when the saved checkpoint is not in ComfyUI's list).
- The connection the prompt LLM uses must be working (send one normal chat message first).

## Part 1 — Automated (Playwright)

Run from PowerShell on Windows, in the extension folder:

```powershell
cd dev
npm install
npx playwright install chromium
$env:ST_URL = "http://localhost:8000"
npx playwright test
```

Optional environment variables:

| Variable | Default | Use |
|---|---|---|
| `ST_URL` | `http://localhost:8000` | Your SillyTavern. |
| `ST_USER`, `ST_PASS` | unset | Basic-auth credentials if you enabled them. Never commit these. |
| `ST_CHARACTER` | first character | Character the tests open. |
| `KAZUMA_GEN_TIMEOUT` | `180000` | Milliseconds to wait for one prompt + render. |

What the suite does to your data: each test that needs a chat opens `ST_CHARACTER` and starts a
**new** chat named `kazuma-e2e-<timestamp>`, adds a few messages to it without calling the LLM,
and generates images into it. Existing chats are not touched. Delete the `kazuma-e2e-*` chats
afterwards from the chat list.

Results: `npx playwright show-report` opens the HTML report; failures keep a screenshot and a trace.
If the extension shows an error toast while a test waits for an image, the test fails at once with
the toast's text instead of waiting for `KAZUMA_GEN_TIMEOUT`; the details are in ComfyUI's console
and ST's server log.

### Baseline checks (every branch)

- `baseline.spec.mjs` — no console/page errors from the extension on load; every `#kazuma_*` id
  referenced in `index.js` exists in the DOM. Two ids are known missing at the Deaquay baseline
  (`kazuma_import_btn`, `kazuma_import_file`, a dead legacy import binding) and are allowlisted.

### Feature A — past-message generation (`past-message-gen.spec.mjs`)

- The camera button is on every message exactly once, including messages added later and after a
  full chat re-render.
- Clicking it on a past message puts an image in **that** message's gallery; no message is appended.
- Swiping right on that image adds a variation to the same gallery (skipped unless User Settings →
  Image Swipe Behavior is "Generate").
- A second click while generating is ignored.
- With Diagnostic Mode on, the review popup appears and **Send** still lands in the clicked message.
### Feature B — detailed prompts (`detailed-prompts.spec.mjs`)

- The three new formats are in the Prompt Instructions select, after the shipped ones.
- The anti-roleplay checkbox exists and mirrors the saved setting.
- Picking a new format saves it; the test then restores your previous choice.

### Per-person LoRA triggers (`subject-triggers.spec.mjs`)

Uses Diagnostic Mode to set the prompt, and intercepts the ComfyUI request, so nothing is rendered
and the made-up LoRA name never reaches ComfyUI. Your LoRA list and Diagnostic Mode are restored.
- The LLM instruction names the people with triggers (`Identity markers: …`).
- `[[Name]]` markers become that person's words at the start of their own segment; the LoRA's
  general trigger still goes at the end.
- With the LoRA off, no marker line is sent and leftover markers are removed.

### Final prompt visibility (`final-prompt.spec.mjs`)

Uses Diagnostic Mode and answers the ComfyUI request with a 1x1 PNG, so nothing is rendered. Your
LoRA list, suffix and Diagnostic Mode are restored; the tiny image stays in the scratch chat.
- The popup's *Will be sent as* line follows the edited text and matches what is sent.
- The image keeps the plain prompt as its title and the sent one as `kazuma_sent_prompt`.
- The enlarged view shows it as a read-only *Sent as* line.

### Dev harness (cloud / Linux only)

```bash
dev/setup.sh    # clone ST release, npm ci, symlink this repo, seed it to use the mocks
dev/start.sh    # mock ComfyUI :8188, mock LLM :5001, ST :8000
cd dev && npx playwright test
```

## Part 2 — Manual / visual checklist

Write down pass/fail and a one-line note per item. A local Claude session driving the browser can
follow the same list; it should take a screenshot for every visual item.

### Baseline

- [ ] Open the extension drawer: every section renders, no blank selects, no console errors (F12).
- [ ] Quick-gen paintbrush next to the send button produces an image in a new "Image Gen Kazuma" message.
- [ ] Swiping right on that image produces a variation in the same gallery.

### Feature A — past-message generation

Use a real chat of 10+ messages where the scene changes (different room or outfit part-way).
Turn on **Include Tracker** if you use Tracker-Enhanced.

- [ ] Open a message's `…` menu: a camera icon ("Kazuma: generate image for this message") sits
      next to ST's paintbrush. Exactly one, on every message, also after switching chats and back.
- [ ] Click it on an **early** message. The image appears in that message, not at the end of chat.
- [ ] The image matches the scene **at that message** (room, outfit), not the current one. With
      Diagnostic Mode on, the review text should describe that message.
- [ ] Same with Include Tracker on: the outfit/location match the tracker of that point in the
      story, not the latest tracker.
- [ ] With "Specific connection profile" as prompt source: same check (history ends at that message).
- [ ] Swipe right on that image: a variation is added to the same message's gallery.
- [ ] If ST's built-in Image Generation extension is also configured (any source), swipe right on
      a Kazuma image: note whether **both** extensions generate. Known limitation, see PR.
- [ ] Click the button, then switch chats before the image arrives: you get a "chat changed"
      warning and nothing is written into the other chat.
- [ ] Quick-gen paintbrush right after an image message: the prompt describes the last real
      message, not an empty scene.
### Feature B — detailed prompts

Turn on **Diagnostic Mode** so every generated prompt is shown before it is sent. Use the same
two or three chat moments for every format, so they're comparable.

- [ ] After upgrading, your previously selected Prompt Instructions format is still selected.
- [ ] **Booru, 1 person**: output is one line of comma-separated tags, no prose. Order: `1girl, solo`,
      appearance, outfit, 1–5 emotion tags, exactly one gaze tag, pose, framing (+ angle),
      `indoors` + room, `masterpiece`. No LoRA syntax and no trigger words in the LLM output (they
      are added afterwards; check the final prompt in the enlarged image view has them once).
- [ ] Booru 1p with Character Appearance empty and Include Tracker off: still sensible tags, no
      "CHARACTER DESCRIPTION" / "SCENE STATE" text leaking into the output.
- [ ] **Booru, 2 people, BREAK**: exactly three ` BREAK ` separators. Segment 1 starts with
      `masterpiece, best_quality`, then the count tags (`1girl, 1boy` …), the pair's interaction
      (`hug`, `face-to-face` …), framing - but no one-person posture like `standing` or `sitting`;
      segment 2 starts with {{char}}'s own `1girl`/`1boy`, then only {{char}}'s hair/outfit/posture/state/emotion/gaze
      (`standing` in both person segments when both stand); segment 3 only {{user}}'s; segment 4
      `indoors` + room. In the final prompt (enlarged image view) LoRA triggers and the Positive
      Prompt Suffix come after the room, not in {{user}}'s segment. Note any attribute in the
      wrong segment.
- [ ] Booru 2p with a tracker that has a `Location` field: the room tags follow it. Without one:
      the room still comes from the message text.
- [ ] **Per-person triggers**: in Manage LoRAs, open People on a multi-character LoRA, add
      {{char}} and your persona with their trigger words. Booru 2p with Diagnostic Mode on: the
      review popup shows `[[Name]]` at the start of segments 2 and 3. The enlarged image view
      shows the markers; the image matches the right person to the right words. Change a
      trigger, swipe: the new words are used. Turn the LoRA off, swipe: no markers, no words.
- [ ] Booru 2p image, with a BREAK-aware encoder (smZ "CLIP Text Encode++") in the workflow: the two
      people keep their own hair/outfit colors. Then with stock CLIPTextEncode: expect bleed.
- [ ] **Natural language (detailed review)**: output is one prose prompt with no headers, bullets,
      step names or commentary. Compare to *Natural Prose* on the same scene.
- [ ] **Anti-roleplay guard**, with *Use Current Active Preset* and a roleplay chat preset: with the
      guard on, the model writes a prompt; turn it off and note whether it answers in character.
