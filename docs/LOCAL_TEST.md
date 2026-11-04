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

### Feature C — tag autocomplete (`tag-autocomplete.spec.mjs`)

Needs a `tags.csv` in the extension folder (skipped otherwise). The tests read its first tag and
type the first four characters of it.

- With Diagnostic Mode on, typing a prefix in the review box shows suggestions; Enter inserts the
  top one followed by `, `, in both insert styles; the popup stays open.
- Escape closes the dropdown, not the popup.
- With the setting off, no dropdown.
- The editable prompt in the enlarged image view gets suggestions, and Enter doesn't add a newline.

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

### Feature C — tag autocomplete

Copy your own list to `tags.csv` in the extension folder first (see README for the format).

- [ ] F12 console on first focus of the review box: one "Tag autocomplete: N tags loaded" line
      with the right N. Rename `tags.csv` away and reload: one warning, no toasts, nothing breaks.
- [ ] Diagnostic Mode review box: type 2+ characters of a tag you know. Your tags appear, most-used
      first; an alias you defined finds its tag. Arrow keys move, Enter/Tab insert, Escape closes.
- [ ] Insert style **underscores**: `long_hair`; switch to **spaces**: `long hair`. A tag with
      parentheses comes out as `name_\(series\)` in both.
- [ ] Editing in the middle of a tag list (caret before an existing `, `) doesn't leave `,,`.
- [ ] Enlarged image view (click a generated image): the prompt box gets suggestions; then
      "Regenerate with this prompt" uses the edited text.
- [ ] Positive Prompt Suffix and a LoRA's trigger-words field: suggestions appear there too.
- [ ] With a big list (20k+ lines): no noticeable lag on first focus or while typing.
- [ ] Phone / narrow window: dropdown is readable and doesn't run off-screen.
