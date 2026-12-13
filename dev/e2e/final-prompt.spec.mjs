// Feature: see the final prompt. Diagnostic Mode shows a read-only "Will be sent as" line that
// follows the edits, and the image keeps what ComfyUI actually got, shown in the enlarged view.
//
// The ComfyUI request is intercepted and answered with a 1x1 PNG: nothing is rendered, and the
// made-up LoRA name never reaches a real ComfyUI.
import { test, expect } from "@playwright/test";
import { addMessages, flushSettings, openST, openScratchChat, setCheckbox, trackExtensionErrors } from "./helpers.mjs";

const LORA = "kazuma_e2e_final.safetensors";
const KEYS = ["loras", "loraTriggers", "customPositive", "debugPrompt"];
const PNG_1X1 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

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

test("popup previews the final prompt, and the image keeps it", async ({ page }) => {
    const errors = trackExtensionErrors(page);
    await setCheckbox(page, "kazuma_debug", true);
    await page.evaluate((LORA) => {
        const s = SillyTavern.getContext().extensionSettings["Image-gen-kazuma"];
        s.loras = [{ name: LORA, weight: 0.5, min: -2, max: 2, enabled: true }];
        s.loraTriggers = { ...(s.loraTriggers || {}), [LORA]: "e2e_final_trigger" };
        s.customPositive = "e2e_suffix";
    }, LORA);

    let sent;
    const got = new Promise((resolve) => { sent = resolve; });
    await page.route("**/api/sd/comfy/generate", async (route) => {
        sent(JSON.stringify(route.request().postDataJSON()));
        await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ format: "png", data: PNG_1X1 }) });
    });

    await page.locator("#kazuma_quick_gen").dispatchEvent("click");
    const popup = page.locator(".popup:has-text('Review generated prompt')");
    const box = popup.locator("textarea:not(.popup-input)");
    await expect(box).toBeVisible({ timeout: 180_000 });

    // Follows the edit, with the model's underscores already turned into spaces.
    await box.fill("1girl, long_hair, lantern");
    const expected = "1girl, long hair, lantern, e2e_final_trigger, e2e_suffix";
    await expect(popup.locator(".kazuma-sent-as")).toHaveText(`Will be sent as: ${expected}`);
    await popup.locator(".popup-button-ok").click();

    // The preview is exactly what went out.
    expect(await got).toContain(expected);

    // The title stays the plain prompt (a swipe re-adds triggers); the sent one is kept beside it.
    await expect.poll(() => page.evaluate(() => {
        const chat = SillyTavern.getContext().chat;
        const media = chat[chat.length - 1]?.extra?.media?.at(-1);
        return media && { title: media.title, sent: media.kazuma_sent_prompt };
    }), { timeout: 30_000 }).toEqual({ title: "1girl, long_hair, lantern", sent: expected });

    // Enlarged view shows it read-only under the editable prompt.
    await page.locator("#chat .mes").last().locator(".mes_img").first().dispatchEvent("click"); // a 1x1 image sits under the swipe arrows
    await expect(page.locator(".kazuma-sent-as").last()).toHaveText(`Sent as: ${expected}`, { timeout: 10_000 });
    expect(errors).toEqual([]);
});
