// Feature: per-person LoRA triggers. The LLM is asked for [[Name]] markers, and each marker turns
// into that person's trigger words inside the segment it was written in.
//
// The prompt text is set in Diagnostic Mode's review popup, so the result doesn't depend on what
// the LLM writes. The ComfyUI request is intercepted and answered here: nothing is rendered, and
// the made-up LoRA name never reaches a real ComfyUI.
import { test, expect } from "@playwright/test";
import { addMessages, flushSettings, openST, openScratchChat, setCheckbox, trackExtensionErrors } from "./helpers.mjs";

const LORA = "kazuma_e2e_duo.safetensors";
const KEYS = ["loras", "loraSubjects", "loraTriggers", "debugPrompt"];

let saved;
test.beforeEach(async ({ page }) => {
    await openST(page);
    saved = await page.evaluate((keys) => {
        const s = SillyTavern.getContext().extensionSettings["Image-gen-kazuma"];
        return Object.fromEntries(keys.map((k) => [k, structuredClone(s[k])]));
    }, KEYS);
    await openScratchChat(page);
    await addMessages(page, [
        { is_user: true, mes: "I hand her the lantern." },
        { mes: "She takes it and smiles, the light warm on her face." },
    ]);
});
test.afterEach(async ({ page }) => {
    if (!saved) return;
    await page.evaluate((saved) => {
        const s = SillyTavern.getContext().extensionSettings["Image-gen-kazuma"];
        for (const [k, v] of Object.entries(saved)) {
            if (v === undefined) delete s[k]; else s[k] = v;
        }
    }, saved);
    await setCheckbox(page, "kazuma_debug", !!saved.debugPrompt);
    await flushSettings(page);
});

/** Turn on one LoRA that knows {{char}} and the persona; return their names. */
async function setUpDuo(page, { enabled = true } = {}) {
    return page.evaluate(([LORA, enabled]) => {
        const c = SillyTavern.getContext();
        const s = c.extensionSettings["Image-gen-kazuma"];
        s.loras = [{ name: LORA, weight: 0.5, min: -2, max: 2, enabled }];
        s.loraTriggers = { ...(s.loraTriggers || {}), [LORA]: "e2e_general_tag" };
        s.loraSubjects = {
            ...(s.loraSubjects || {}),
            [LORA]: [{ name: c.name2, trigger: "e2e_char_tag, e2e_char_eyes" }, { name: c.name1, trigger: "e2e_persona_tag" }],
        };
        return { char: c.name2, persona: c.name1 };
    }, [LORA, enabled]);
}

/** Generate with `text` as the reviewed prompt; resolve with the positive prompt sent to ComfyUI. */
async function generateWith(page, text) {
    const instructions = [];
    page.on("request", (r) => {
        const body = r.postData() || "";
        if (r.method() === "POST" && body.includes("Identity markers:")) instructions.push(body);
    });
    let sent;
    const got = new Promise((resolve) => { sent = resolve; });
    await page.route("**/api/sd/comfy/generate", async (route) => {
        sent(JSON.stringify(route.request().postDataJSON()));
        await route.fulfill({ status: 500, body: "kazuma e2e: blocked on purpose" });
    });

    await page.locator("#kazuma_quick_gen").dispatchEvent("click");
    const popup = page.locator(".popup:has-text('Review generated prompt')");
    await expect(popup.locator("textarea:not(.popup-input)")).toBeVisible({ timeout: 180_000 });
    await popup.locator("textarea:not(.popup-input)").fill(text);
    await popup.locator(".popup-button-ok").click();
    return { body: await got, instructions };
}

test("markers become each person's trigger words, in that person's segment", async ({ page }) => {
    const errors = trackExtensionErrors(page);
    await setCheckbox(page, "kazuma_debug", true);
    const { char, persona } = await setUpDuo(page);

    const { body, instructions } = await generateWith(page,
        `masterpiece, 1girl, 1boy, hug BREAK [[${char}]], long_hair, smile BREAK [[${persona}]] military_jacket BREAK indoors, bedroom`);

    // The LLM was told who to mark.
    expect(instructions.length).toBeGreaterThan(0);
    // Names are trimmed: some card names end in a space.
    expect(instructions[0]).toContain(`Identity markers: ${char.trim()}, ${persona.trim()}.`);
    // Each person's words open their own segment; the general trigger stays at the end.
    // The model's underscores become spaces; typed trigger words are sent exactly as typed.
    expect(body).toContain("hug BREAK e2e_char_tag, e2e_char_eyes, long hair, smile BREAK e2e_persona_tag, military jacket BREAK indoors, bedroom, e2e_general_tag");
    expect(body).not.toContain(`[[${char}]]`);
    expect(body).not.toContain(`[[${persona}]]`);
    expect(errors).toEqual([]);
});

test("with the LoRA off, markers are removed and no trigger words are added", async ({ page }) => {
    await setCheckbox(page, "kazuma_debug", true);
    const { char, persona } = await setUpDuo(page, { enabled: false });

    const { body, instructions } = await generateWith(page,
        `masterpiece, hug BREAK [[${char}]], long_hair BREAK [[${persona}]], jacket BREAK indoors, bedroom`);

    expect(instructions).toEqual([]); // nobody has triggers, so no marker line was sent
    expect(body).not.toContain("e2e_char_tag");
    expect(body).not.toContain("e2e_general_tag");
    // A stored prompt may still carry markers (swipe after the LoRA went off): never sent on.
    expect(body).toContain("masterpiece, hug BREAK long hair BREAK jacket BREAK indoors, bedroom");
    expect(body).not.toContain("[[");
});
