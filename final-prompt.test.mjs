// Run: node final-prompt.test.mjs
import assert from "node:assert/strict";
import { buildFinalPrompt } from "./final-prompt.js";

const on = (name) => ({ name, enabled: true });
const off = (name) => ({ name, enabled: false });

// Nothing configured: only the text clean-up applies.
assert.equal(buildFinalPrompt("1girl, long_hair, a ,BREAK, b"), "1girl, long hair, a BREAK b");
assert.equal(buildFinalPrompt("plain prose", {}), "plain prose");
assert.equal(buildFinalPrompt("", {}), "");
assert.equal(buildFinalPrompt(undefined, {}), "");

// LoRA triggers of the LoRAs that are on, then the suffix, after the model's text.
{
    const s = {
        loras: [on("a.safetensors"), off("b.safetensors"), on("c.safetensors")],
        loraTriggers: { "a.safetensors": "trig_a", "b.safetensors": "trig_b", "c.safetensors": " trig_c " },
        customPositive: "  masterpiece  ",
    };
    assert.equal(buildFinalPrompt("1girl, smile", s), "1girl, smile, trig_a, trig_c, masterpiece");
    // An empty prompt still sends the extras, with no leading comma.
    assert.equal(buildFinalPrompt("", s), "trig_a, trig_c, masterpiece");
    // A blank suffix adds nothing.
    assert.equal(buildFinalPrompt("x", { ...s, customPositive: "   " }), "x, trig_a, trig_c");
}

// [[Name]] markers resolve inside their segment; trigger words are kept exactly as typed.
{
    const s = {
        loras: [on("duo.safetensors")],
        loraSubjects: { "duo.safetensors": [{ name: "Alice", trigger: "xyz_alice" }, { name: "John", trigger: "xyz_john" }] },
        customPositive: "best quality",
    };
    assert.equal(
        buildFinalPrompt("hug BREAK [[Alice]], long_hair BREAK [[John]], jacket", s),
        "hug BREAK xyz_alice, long hair BREAK xyz_john, jacket, best quality",
    );
    // No markers: {{char}}'s words go first, found through charName.
    assert.equal(buildFinalPrompt("smile", s, { charName: "alice" }), "xyz_alice, smile, best quality");
    // Same input, same output: the popup preview and the request can't disagree.
    const text = "a BREAK [[John]], b";
    assert.equal(buildFinalPrompt(text, s), buildFinalPrompt(text, s));
}

console.log("final-prompt tests passed");
