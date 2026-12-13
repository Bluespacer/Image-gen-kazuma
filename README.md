# 🎨 Image Gen Kazuma

**The Ultimate ComfyUI Integration for SillyTavern.**

Image Gen Kazuma is a power-user extension designed to seamlessly bridge **SillyTavern** with **ComfyUI**. It goes beyond simple image generation by giving you full control over workflows, smart prompting logic, and persistent settings—all without leaving your chat window.

> Fork of [Arif-salah/Image-gen-kazuma](https://github.com/Arif-salah/Image-gen-kazuma) — see [Changes from upstream](#-changes-from-upstream).

---

## ✨ Key Features

### 🧠 Smart & Context-Aware
*   **Smart Prompting Logic:** Three knobs shape the prompt the LLM writes — **Prompt Instructions** (the format: Booru tags for Pony/Illustrious, natural language for SDXL/qwen, expanded paragraphs for Krea), **Style Constraint** (photograph, 3D render, cartoon, anime, hyperrealistic) and **Camera Perspective**. Every one of them also takes **Custom...**, so the presets are worked examples rather than a menu you are stuck inside.
*   **Image Profiles:** A profile is one workflow plus everything that has to travel with it — checkpoint, sampler, scheduler, steps/CFG/denoise/CLIP, resolution, positive and negative prompt and the whole LoRA list. Link a profile to characters (by avatar file, so two Lyras never collide), to groups, or to one specific chat, and it swaps itself in when you open them. Two profiles can share a workflow with completely different parameters.
*   **LoRA Trigger Words:** Each LoRA carries its own trigger words, appended to the prompt only while that LoRA is switched on. Flip a LoRA on, generate, flip it off — the words come and go with it. They are stored against the filename, so you type them once and every profile using that LoRA gets them.
*   **Positive Prompt Suffix:** Text appended to every prompt the LLM writes, next to the negative override in Image Parameters — a style tag or quality string you always want. It lives in the profile, so it follows the character it belongs to.
*   **Diagnostic Mode:** Preview and edit the exact prompt the LLM generated before sending it to the image server. A read-only *Will be sent as* line underneath shows the prompt ComfyUI will actually get, and follows your edits.

### 🛠️ Advanced Workflow Studio
*   **Built-in JSON Editor:** Edit ComfyUI workflows directly inside SillyTavern. Includes syntax formatting.
*   **Variable Injection:** Use simple placeholders like `"*seed*"` or `"*lora*"` to let SillyTavern control your Comfy nodes dynamically.
*   **Cloud Saving:** Workflows are saved to your SillyTavern server, so they persist across reloads.

### ⚡ Performance & UX
*   **Zero-Lag Chat:** High-res images are compressed to JPEG or WebP at a quality you pick before being added to the chat history, keeping SillyTavern fast. Turn it off to keep the original PNG.
*   **Live Progress Bar:** a subtle, animated progress bar tracks the generation status (Prompting -> Rendering -> Saving).
*   **Swipe-to-Vary:** Swipe right on any generated image in the chat to instantly trigger a variation of that specific image.

---

## 🔌 Prerequisites & Installation

### 1. ComfyUI Setup (Important!)
Generation runs through the SillyTavern server, so the ComfyUI URL you enter is resolved on the machine running SillyTavern — not in your browser. If both are on the same box, `http://127.0.0.1:8188` works with no ComfyUI flags at all, and you can reach SillyTavern from your phone or another PC without exposing ComfyUI to the network.

The LoRA picker is the one exception: SillyTavern proxies checkpoints, samplers, schedulers and VAEs, but has no equivalent route for LoRAs, so that list is read by your browser talking to ComfyUI directly. On a same-machine setup, add `--enable-cors-header` to your `run_nvidia_gpu.bat` (or equivalent) and it works:

```bat
.\python_embeded\python.exe -s ComfyUI\main.py --windows-standalone-build --enable-cors-header
```

If you browse SillyTavern from a phone or another PC, that flag isn't enough — your browser is asking *itself* for the list. Install the bundled server plugin instead (below). Without either, everything still works; the LoRA dropdown just comes back empty.

Note that reloading or closing the SillyTavern tab cancels an in-flight render: the server interrupts the ComfyUI job when the browser disconnects.

### 2. LoRA list plugin (optional — only for remote access)
**Skip this if you use SillyTavern on the same machine as ComfyUI.** The `--enable-cors-header` flag above covers you.

If you open SillyTavern from another device, this plugin fetches the LoRA list server-side so the picker populates there too — and lets you drop the CORS flag entirely.

It ships in this repo under `server-plugin/`. Link or copy it into SillyTavern's `plugins/` folder:

```bash
ln -s /path/to/Image-gen-kazuma/server-plugin /path/to/SillyTavern/plugins/kazuma-loras
```

A symlink means `git pull` on the extension updates the plugin too. Copying works equally well if your filesystem dislikes symlinks.

Then set `enableServerPlugins: true` in SillyTavern's `config.yaml` and restart the server. You should see `[kazuma-loras] Plugin loaded` in the console.

The extension calls the plugin first and falls back to asking ComfyUI directly when it isn't mounted, so installing it is never required and never breaks a working setup.

### 3. rgthree-comfy (soft requirement)
Unlimited LoRAs need [rgthree-comfy](https://github.com/rgthree/rgthree-comfy) installed in ComfyUI — the extension drives its **Power Lora Loader** node to write any number of LoRAs into a single slot. Install it from the ComfyUI Manager, or clone it into `ComfyUI/custom_nodes/`.

Without it everything else still works; you fall back to the numbered `*lora2*`, `*lora3*`… placeholders, where each LoRA needs its own hand-wired `LoraLoader` node and the workflow file sets the ceiling.

### 4. Install Extension
1.  Open **SillyTavern**.
2.  Navigate to **Extensions** -> **Install Extension**.
3.  Paste the URL of this repository.
4.  Click **Install**.
5.  **Refresh/Reload** the SillyTavern page.

---

## 📖 The Workflow Studio (Tutorial)

This extension does not use "hardcoded" generation methods. Instead, it injects values into **your** specific ComfyUI workflows.

### Step 1: Prepare Workflow in ComfyUI
1.  Open ComfyUI in your browser.
2.  Enable **Dev Mode Options** (Click the Gear icon -> Turn on "Enable Dev mode Options").
3.  Build your graph normally.
4.  **Crucial:** Click **"Save (API Format)"**. Do not use the standard "Save" button.

### Step 2: Import into SillyTavern
1.  Open the **Image Gen Kazuma** drawer settings.
2.  Under **Image Profile**, look for **Active Workflow**.
3.  Click the **+ (New)** button to create a blank file, or click **Import** inside the editor.
4.  Click the **Pen Icon** to open the **Workflow Studio**.

### Step 3: Inject Placeholders
In the Workflow Studio, you will see the raw JSON. You must replace specific hardcoded numbers or text with **Placeholders**.

**Example:**
*   *Before:* `"inputs": { "text": "1girl, sitting", ... }`
*   *After:* `"inputs": { "text": "*input*", ... }`

**Available Placeholders:**

| Placeholder | Replaces | Description |
| :--- | :--- | :--- |
| `"*input*"` | Positive Prompt | The text generated by the LLM based on chat context, with the trigger words of any active LoRA and your **Positive Prompt Suffix** appended. |
| `"*ninput*"` | Negative Prompt | Your custom negative prompt from settings. |
| `"*seed*"` | Seed Number | Allows SillyTavern to randomize/fix seeds. |
| `"*steps*"` | Step Count | Linked to the Steps slider. |
| `"*cfg*"` | CFG Float | Linked to the CFG slider. |
| `"*model*"` | Checkpoint Name | Linked to the Model dropdown. |
| `"*sampler*"` | Sampler Name | Linked to the Sampler dropdown. |
| `"*scheduler*"` | Scheduler Name | Linked to the Scheduler dropdown. |
| `"*width*"` | Width Integer | Image resolution width. |
| `"*height*"` | Height Integer | Image resolution height. |
| `"*lora*"` | LoRA Name | LoRA 1 filename. |
| `"*lorawt*"` | LoRA Strength | LoRA 1 weight (model & clip). |
| `"*lora2*"` / `"*lorawt2*"` | LoRA Name / Strength | LoRA 2, and so on for `*lora3*`, `*lora4*`… |

**For an unlimited number of LoRAs, use [rgthree's](https://github.com/rgthree/rgthree-comfy) Power Lora Loader.** Set only its *first* slot to
`*lora*` / `*lorawt*` and the extension takes over the whole node: every LoRA in the profile is
written into it at generation time, with its own on/off state. Nothing in the JSON caps the count,
so you never touch the file again to add, remove or toggle a LoRA.

The numbered placeholders are for classic `LoraLoader` chains, where each LoRA needs its own node
wired by hand — there the workflow decides the ceiling. A LoRA that is switched off, or a numbered
slot the profile has no LoRA for, is sent as a valid filename at strength `0` (a no-op), because
ComfyUI rejects the entire prompt if `lora_name` is not a file it can see.

5.  Click **Save Changes**.

---

## 🎨 Prompting & Automation Guide

### 1. Smart Prompt Logic
The **Image Profile** section owns the prompt instructions — they swap with the profile when you
switch characters or chats, so everything that shapes the prompt text lives under the profile, not
under *General*.

*   **Strategy: Follow Current Connection Profile** (Recommended, set under *General*)
    *   This uses your *current* SillyTavern connection profile and text generation preset.
    *   **Prompt Builder:** The knobs under the profile allow you to select:
        *   **Prompt Instructions:** How the prompt itself is written — *Booru Tags* (for Anime/Pony models), *Natural Prose* (for SDXL/qwen/Realism), or one of the expanded-paragraph Krea formats.
        *   **Style Constraint:** What the image should look like — *Realistic Photograph*, *3D Render*, *Cartoon Illustration*, *Anime Illustration*, *Hyperrealistic Digital Illustration*, or *None* to leave it to the model.
        *   **Camera Perspective:** Forces the image to be *Scene-focused*, *Character-focused*, or *POV*.
        *   Each of the three has a **Custom...** option with its own text box, if none of the presets say what you want.
        *   **Character Appearance** (optional): how {{char}} should look, in your words. Whatever you put here takes precedence over the model's own reading of the character card, so a character it keeps drawing wrong stays fixed. Empty means it interprets the card as before. Saved per character (by avatar), not in the image profile: swapping to another character brings back its own text, and swapping back restores yours. In a group chat the box holds a group-wide fallback, but generation runs off a finished reply so it knows who spoke - a member with their own text set elsewhere gets theirs.
    *   The extension constructs a complex system instruction behind the scenes to ensure the LLM adheres to these constraints.

*   **Strategy: Use Specific Connection Profile** (set under *General*)
    *   Fires the prompt request at its own connection profile without touching your active one.
    *   The **Generation Context** preset (next to it) decides the system prompt, how many recent
        messages and which character info the generator sees — only in effect under this strategy.

### 2. Auto-Generation
*   **Enable:** Automatically generates an image after the character replies.
*   **Frequency:** Set to `1` for every message, or `3` to generate every 3rd message.

### 3. Manual Generation
*   Click the **Paintbrush Icon 🖌️** next to the chat input bar to visualize the most recent message immediately.

### 4. LoRA Lab
*   **Manage LoRAs** opens the editor. Only the LoRAs you picked live there — **Add LoRA** brings up
    the full collection with a search box, and takes as many as you tick in one go. Click a name to
    swap that row for a different file.
*   Each row has its own slider range. A LoRA that only behaves between `0` and `0.4` gets a slider
    for exactly that, instead of a shared `-2 … 2` you have to aim inside of.
*   Each row also takes **trigger words**, appended to the prompt while that LoRA is on. Turn the
    LoRA on for the messages that need it and off again afterwards; the words follow the toggle, so
    the prompt never mentions a character LoRA that isn't loaded. They are keyed by filename rather
    than stored in the profile, so a LoRA you use in five profiles is typed once.
*   **People** (<i class="fa-solid fa-users"></i> on each row) is for LoRAs that know specific
    characters, one trigger per person. Add each person by name - as they are called in the chat:
    a character card, a persona, or one of several characters inside one card - with that person's
    own trigger words (several tags are fine, e.g. `xyz_alice, green_eyes`). While the LoRA is on,
    the prompt LLM is told to mark each of these people as `[[Name]]`, and each marker is replaced
    with that person's words exactly as typed - in a BREAK format, at the start of that person's
    segment. The same character can have different words in different LoRAs. The saved image
    prompt keeps the markers, so a swipe uses whatever is set up at that moment; a marker for
    someone with no words (LoRA off, unknown name) is simply removed. If the model writes no
    markers at all, a prompt with BREAKs gets {{char}}'s words in segment 2 and the persona's in
    segment 3; any other prompt gets {{char}}'s words in front.
*   The drawer keeps the day-to-day controls — one row per LoRA, a checkbox and a weight slider.
    Off means strength `0`, and the row stays put so you can flip it back.
*   **Import from workflow** lifts the LoRAs you hardcoded into a Power Lora Loader into the list,
    so they become toggles instead of JSON edits.
*   The list belongs to the active **Image Profile**, so it follows the character or chat it is
    linked to.

### 5. Image Profiles
*   The profile dropdown at the top holds the workflow, all image parameters and the LoRA list.
*   **Manage profiles** lets you create, duplicate and delete them, and link each one to any number
    of characters, groups or chats. Linked characters show up as thumbnails; click one to unlink.
*   A chat link beats a character link, so one specific chat can override its character's profile.
*   Opening a chat with nothing linked falls back to the profile marked with the crown, so leaving a
    linked character can't leave you generating with its workflow. Staying in that chat keeps
    whatever you picked by hand — a reload of the visible chat (switching connection profiles causes
    one) no longer snaps you back to the crown.
*   Your tweaks are stored back into the profile you are leaving, so switching around never loses
    a setting.

---

## 🔀 Changes from upstream

Everything listed here is new in this fork; the rest of the extension is upstream's.

**Added**
*   **Image Profiles.** Upstream remembered settings per workflow file. A profile is now its own thing — workflow, checkpoint, sampler, scheduler, all ten image params, negative prompt and the LoRA list — and can be linked to characters, groups or a single chat. Two profiles can share one workflow with different settings, which the old per-workflow store could not express. Old snapshots migrate automatically.
*   **Unlimited LoRAs.** Upstream had four fixed slots; a fifth meant editing the workflow JSON. LoRAs are now a managed list with a searchable picker, per-LoRA slider ranges and on/off toggles. Point the first slot of an [rgthree-comfy](https://github.com/rgthree/rgthree-comfy) Power Lora Loader at `*lora*`/`*lorawt*` and the extension writes every configured LoRA into the node at generation time — that node is the one soft requirement this fork adds. Numbered `*lora2*` placeholders still drive classic `LoraLoader` chains without it.
*   **Positive prompt suffix.** Upstream had a negative override and nothing on the positive side. The suffix is appended to whatever the LLM writes, and lives in the profile alongside the LoRA list.
*   **Per-LoRA trigger words.** Upstream had nowhere to put them, so triggers went into the prompt by hand and had to be edited back out the moment the LoRA came off. Each LoRA now carries its own, appended only while it is on, keyed by filename so they are typed once and shared across profiles.
*   **Per-person trigger words for multi-character LoRAs.** A LoRA that knows several people needs each person's trigger next to that person, not at the end of the prompt. Each LoRA row now has a People list (name + trigger words); the prompt LLM marks people as `[[Name]]` and the code puts in the exact words, inside that person's BREAK segment. Works for any number of people and for prose prompts too. Nothing changes until a People list is filled in.
*   **Server-routed generation.** Requests to ComfyUI go through the SillyTavern server instead of your browser, so the URL resolves on the SillyTavern machine: no CORS flag, and ComfyUI never has to be reachable from your phone.
*   **LoRA list server plugin.** Optional plugin under `server-plugin/` that fetches the LoRA list server-side, the one list SillyTavern has no proxy route for. Falls back to asking ComfyUI directly when it isn't mounted.
*   **Compression format and quality.** Upstream hardcoded JPEG at 0.9; the toggle now reveals a JPEG/WebP select and a quality slider, and the saved extension is read back from the canvas so a browser that can't encode WebP doesn't leave a mislabeled file.
*   **Connection profile for prompt generation.** Requests go through `ConnectionManagerRequestService`, so generating an image prompt no longer breaks the prompt cache or forces a chat refresh.
*   **Image gen context presets.** Configurable system prompt, message count and character-info inclusion for the prompt LLM, separate from your chat preset.
*   **Include Tracker.** Optionally prepends the newest [SillyTavern-Tracker-Enhanced](https://github.com/kaldigo/SillyTavern-Tracker-Enhanced) tracker to the scene, which keeps clothing and similar details consistent. Soft dependency — read straight off the message.
*   **AI Role selector.** The instruction was hardcoded to "Write an image generation prompt", which some models refuse outright. Pick *Prompt Engineer* (upstream behaviour) or *Scene Description Writer*.
*   **Scheduler selection**, missing upstream entirely.
*   **krea2 / krea2beta / krea2mini** prompt formats.
*   **Style Constraint selector.** Photograph, 3D render, cartoon, anime or hyperrealistic digital illustration, added as its own line in the instruction. Defaults to *None*, so existing profiles generate exactly as before.
*   **Character Appearance override.** An optional per-character description of {{char}} that the prompt LLM must prefer over the character card. Upstream had no way to correct an interpretation you did not like short of editing the card itself. It is stored against the character's avatar rather than the image profile, so each character keeps its own and swapping restores it, groups included - the reply that triggers generation names the speaker, so their own text is preferred over the group's. Text written before this change is moved onto every character the owning profile was linked to; text on a profile linked to no character has nobody to belong to and is dropped.
*   **Custom option on all three prompt knobs.** Prompt Instructions, Style Constraint and Camera Perspective each get a *Custom...* entry with its own text box. The presets are examples that work, not the only things you are allowed to want.
*   Macro resolution (`{{char}}`, `{{user}}`, `{{group_info}}`, …) in system prompts, chat history and instructions — upstream only resolved its own placeholders, and only on the specific-preset path.
*   `<think>` block stripping from reasoning models.
*   Regrouped settings drawer: prompt-shaping controls in one place, server address and debug toggles collapsed out of the way.
*   **Generate an image for any past message.** A camera button in every message's action menu (next to ST's own paintbrush) illustrates *that* message using the chat as it stood then: its text, the history window ending at it, and the newest tracker at or before it - a later tracker would bring later clothes and rooms with it. The image goes into that message's own gallery, and swipe-to-vary works on it. Images are tagged `kazuma: true` so swipes only trigger this extension for its own images.
*   **Detailed prompt formats**, added next to the existing ones (none is the default):
    *   *Illustrious / Pony (Booru, 1 person)* - a step-by-step tag recipe for WAI-Illustrious: fixed order, closed vocabularies for emotion, gaze, pose, framing and angle, indoors + room tags, `masterpiece`. Reads {{char}}'s Character Appearance and the tracker's `[Scene state]` when present. It does not ask the model for LoRA syntax or trigger words: those are appended after the model runs.
    *   *Illustrious / Pony (Booru, 2 people, BREAK)* - first draft of the same vocabularies split into four segments: shared composition (quality, count, what the two do together, framing) `BREAK` {{char}} `BREAK` {{user}} `BREAK` environment (`indoors` + room), so each person's hair, outfit, posture, state (`unconscious`, `restrained` …) and expression stay in their own segment. The pose list is split for this: pair interactions (`hug`, `face-to-face`, `sitting_on_lap` …) are shared, one-person postures (`standing`, `sitting`, `own_hands_clasped` …) go to that person, to both if both hold them. A comma the model puts next to `BREAK` (`cowboy_shot, BREAK 1girl`) is removed before the prompt is sent, and the model's underscores become spaces (`long_hair` → `long hair`): that is the form Illustrious models learned, and each `_` costs a CLIP token. LoRA trigger words are still sent exactly as you typed them, so copy them from the LoRA's page as written. The environment comes last on purpose: LoRA trigger words and the Positive Prompt Suffix are appended after the model runs, and this way they land in the shared segment instead of in {{user}}'s. The room is taken from the tracker's `Location` field if your tracker has one, otherwise from the message text. **`BREAK` only works if your workflow's text encoder understands it**: ComfyUI's stock `CLIPTextEncode` reads it as an ordinary word. Use a BREAK-aware node such as smZ's *CLIP Text Encode++* ([ComfyUI_smZNodes](https://github.com/shiimizu/ComfyUI_smZNodes)).
    *   *Natural language (detailed review)* - for SDXL prose, Flux and Krea: the model drafts a prompt, then runs a checklist on it (concrete physical evidence instead of feelings, garment and visibility consistency, gaze targets, depth prepositions for overlapping subjects, angle-based culling of unseen body parts). Adapted from [carmex1012's fork](https://github.com/carmex1012/Image-gen-kazuma).
*   **Anti-roleplay guard.** With *Use Current Active Preset*, the chat preset's roleplay instructions sit right above the image request, and some models answer in character. The request now starts with "This is a separate task. Do not continue the story, write dialogue or roleplay." (idea from [alpkabac's fork](https://github.com/alpkabac/Image-gen-kazuma)). On by default; checkbox under *AI Role*. The specific-connection-profile path doesn't use it - it sends no chat preset.
*   **See the final prompt.** LoRA trigger words, the Positive Prompt Suffix, `[[Name]]` markers and the BREAK/underscore clean-up are all applied after the model runs, so neither the Diagnostic Mode popup nor the image showed what ComfyUI actually got. The popup now has a read-only *Will be sent as* line under the editable text, updated as you type. Each new image also keeps that final prompt (`kazuma_sent_prompt`), shown read-only as *Sent as* in the enlarged view, like ST's own `{{prefixedPrompt}}`. The image title stays the plain prompt on purpose: a swipe runs it through the same steps again, so baked-in trigger words would be doubled. Images made before this change have no *Sent as* line.

**Fixed**
*   A generation started in one chat could insert its image into whichever chat was open when it finished. The chat ID is pinned at the start and both write points bail if it changed (the image is still saved to disk).
*   ComfyUI history polling had no exit except success — a prompt that never landed polled until the tab closed. Now capped at 20 minutes, with no overlapping polls.
*   Auto-gen fired on a character's greeting: ST tags those events `first_message` and the handler dropped that argument.
*   Quick-gen right after an image was inserted read the image message's empty text as the scene. It now walks back to the last message with text.
*   Placeholders reached the model verbatim when using a Custom System Prompt Override, or when Include Character Information was unchecked.
*   The format selector was labelled *Model Style* in the UI but reached the LLM as `Style Constraint:`, so a formatting rule was announced as an art-direction one. Both ends now say **Prompt Instructions**, and *Style Constraint* means what it says. *Extra Instructions* had the same split — it arrived as `Additional Req: , your text`, leading comma and all — and now matches its label and is omitted entirely when empty.
*   A saved checkpoint that ComfyUI no longer has (renamed, or replaced by a newer version) was still sent, so ComfyUI rejected every prompt while the Model dropdown just showed blank. The extension now warns with the missing name when the model list loads or a profile is applied.

**Removed**
*   Per-preset temperature and max-tokens controls — they were never sent with the request. Sampling comes from the completion preset attached to the connection profile.
*   The two separate prompt boxes, collapsed into one with a *Restore built-in default* button. Any non-empty override migrates into it on load.

---

## ❓ Troubleshooting

**Q: The extension connects, but images don't appear.**
A: Check the **Diagnostic Mode**. If the prompt looks correct, open your browser console (F12) and check for "Comfy Error". Usually, this means your workflow JSON is missing a placeholder or has an invalid node.

**Q: "Save (API Format)" isn't visible in ComfyUI.**
A: You must go to ComfyUI Settings (Gear icon) and check "Enable Dev mode Options".

**Q: My settings keep changing when I swap workflows.**
A: This is intended! The **Context Switcher** feature ensures that settings appropriate for one model (e.g., 1024x1024 for SDXL) don't accidentally break another workflow (e.g., 512x512 for SD1.5).

---

## 📜 License

MIT License. Free to use and modify.


