// Run: node subject-triggers.test.mjs
import assert from "node:assert/strict";
import { activeSubjects, isTagList, markerInstruction, resolveSubjectMarkers, tidyBreaks, underscoresToSpaces } from "./subject-triggers.js";

const on = (name) => ({ name, enabled: true });
const off = (name) => ({ name, enabled: false });
const SUBJECTS = {
    "duo.safetensors": [
        { name: "Alice", trigger: "xyz_alice, green_eyes" },
        { name: "John", trigger: "xyz_john" },
    ],
    "alice_solo.safetensors": [{ name: " alice ", trigger: "alice_v1" }],
    "style.safetensors": [],
    "blank.safetensors": [{ name: "", trigger: "x" }, { name: "Nobody", trigger: "  " }],
};
const subj = (loras) => activeSubjects(loras, SUBJECTS);

// --- activeSubjects ---
{
    const s = subj([on("duo.safetensors"), on("alice_solo.safetensors"), on("style.safetensors"), on("blank.safetensors")]);
    assert.deepEqual([...s.keys()], ["alice", "john"]);
    // Same person in two enabled LoRAs: both LoRAs' words, list order, display name from the first.
    assert.deepEqual(s.get("alice"), { name: "Alice", triggers: ["xyz_alice, green_eyes", "alice_v1"] });
    // Disabled LoRAs and rows without a file don't count.
    assert.deepEqual([...subj([off("duo.safetensors"), on("alice_solo.safetensors"), { name: "", enabled: true }]).keys()], ["alice"]);
    assert.equal(activeSubjects(undefined, undefined).size, 0);
    assert.equal(activeSubjects([on("duo.safetensors")], undefined).size, 0);
    // The same trigger twice is kept once.
    const dup = activeSubjects([on("a"), on("b")], { a: [{ name: "X", trigger: "t" }], b: [{ name: "x", trigger: "t" }] });
    assert.deepEqual(dup.get("x").triggers, ["t"]);
}

// --- markerInstruction ---
assert.equal(markerInstruction(new Map()), "");
assert.equal(markerInstruction(undefined), "");
{
    const line = markerInstruction(subj([on("duo.safetensors")]));
    assert.ok(line.startsWith("Identity markers: Alice, John."));
    assert.ok(line.includes("[[Alice]]"));
}

// --- isTagList ---
assert.equal(isTagList("1girl, long_hair, smile, indoors"), true);
assert.equal(isTagList("[[Alice]] long_hair, smile"), true);
assert.equal(isTagList("A woman stands by the window, smiling softly."), false);
assert.equal(isTagList("single_tag"), false);

const duo = subj([on("duo.safetensors")]);
const names = { charName: "Alice", personaName: "John" };

// --- markers, booru 4 segments ---
assert.equal(
    resolveSubjectMarkers("masterpiece, 1girl, 1boy, hug BREAK [[Alice]], long_hair, smile BREAK [[John]], military_jacket BREAK indoors, bedroom", duo, names),
    "masterpiece, 1girl, 1boy, hug BREAK xyz_alice, green_eyes, long_hair, smile BREAK xyz_john, military_jacket BREAK indoors, bedroom");
// Marker straight against the next tag, no comma.
assert.equal(
    resolveSubjectMarkers("hug BREAK [[Alice]] long_hair BREAK [[john]] military_jacket", duo, names),
    "hug BREAK xyz_alice, green_eyes, long_hair BREAK xyz_john, military_jacket");
// Case and spacing in the marker don't matter.
assert.equal(resolveSubjectMarkers("a, b BREAK [[ ALICE ]], c BREAK d", duo), "a, b BREAK xyz_alice, green_eyes, c BREAK d");
// 3 segments (older custom 2p) and 5 segments (3 people) work the same way.
assert.equal(resolveSubjectMarkers("x, y BREAK [[John]], a BREAK [[Alice]], b", duo), "x, y BREAK xyz_john, a BREAK xyz_alice, green_eyes, b");
{
    const three = activeSubjects([on("trio")], { trio: [{ name: "A", trigger: "ta" }, { name: "B", trigger: "tb" }, { name: "C", trigger: "tc" }] });
    assert.equal(
        resolveSubjectMarkers("s, t BREAK [[A]], a1 BREAK [[B]], b1 BREAK [[C]], c1 BREAK room, r", three),
        "s, t BREAK ta, a1 BREAK tb, b1 BREAK tc, c1 BREAK room, r");
}
// Unknown name: marker removed, no stray commas.
assert.equal(resolveSubjectMarkers("hug, kiss BREAK [[Bob]], short_hair, frown BREAK [[Alice]], smile", duo), "hug, kiss BREAK short_hair, frown BREAK xyz_alice, green_eyes, smile");
assert.equal(resolveSubjectMarkers("a, [[Bob]], b", duo), "a, b");
// Tag already in the segment (the LLM copied it): not added twice; the rest still is.
assert.equal(resolveSubjectMarkers("p, q BREAK [[Alice]], green_eyes, smile BREAK r", duo), "p, q BREAK xyz_alice, green_eyes, smile BREAK r");
// Marker repeated in one segment: the words appear once.
assert.equal(resolveSubjectMarkers("q, w BREAK [[John]], [[John]], jacket", duo), "q, w BREAK xyz_john, jacket");
// Disabled LoRA (e.g. a swipe on an older image): markers just disappear.
assert.equal(
    resolveSubjectMarkers("hug, kiss BREAK [[Alice]], smile, blush BREAK [[John]], frown, glare", subj([off("duo.safetensors")]), names),
    "hug, kiss BREAK smile, blush BREAK frown, glare");
assert.equal(resolveSubjectMarkers("[[Alice]] stands by the window.", undefined), "stands by the window.");
{
    const onlyOther = activeSubjects([on("o")], { o: [{ name: "Zed", trigger: "z" }] });
    assert.equal(resolveSubjectMarkers("hug, kiss BREAK [[Alice]], smile, blush", onlyOther), "hug, kiss BREAK smile, blush");
}

// --- markers in prose (Qwen / Flux style phrase triggers) ---
{
    const qwen = activeSubjects([on("q")], { q: [{ name: "Alice", trigger: "a photo of sks woman" }] });
    assert.equal(
        resolveSubjectMarkers("In a sunlit kitchen, [[Alice]] leans against the counter, smiling.", qwen),
        "In a sunlit kitchen, a photo of sks woman leans against the counter, smiling.");
    assert.equal(
        resolveSubjectMarkers("[[Alice]] stands by the window. Soft light.", qwen),
        "a photo of sks woman stands by the window. Soft light.");
}

// --- fallback without markers ---
assert.equal(
    resolveSubjectMarkers("masterpiece, hug BREAK long_hair, smile BREAK military_jacket BREAK indoors, bedroom", duo, names),
    "masterpiece, hug BREAK xyz_alice, green_eyes, long_hair, smile BREAK xyz_john, military_jacket BREAK indoors, bedroom");
assert.equal(resolveSubjectMarkers("hug BREAK long_hair BREAK jacket", duo, names), "hug BREAK xyz_alice, green_eyes, long_hair BREAK xyz_john, jacket");
assert.equal(resolveSubjectMarkers("1girl, solo, long_hair", duo, names), "xyz_alice, green_eyes, 1girl, solo, long_hair");
assert.equal(resolveSubjectMarkers("1girl, solo, long_hair", duo, { charName: "Nobody", personaName: "John" }), "1girl, solo, long_hair");
assert.equal(resolveSubjectMarkers("hug BREAK a BREAK b", duo, { charName: "Alice" }), "hug BREAK xyz_alice, green_eyes, a BREAK b");
assert.equal(resolveSubjectMarkers("hug BREAK a BREAK b", duo, { personaName: "John" }), "hug BREAK a BREAK xyz_john, b");
// Re-running on an already resolved prompt doesn't stack the words (swipe safety).
{
    const once = resolveSubjectMarkers("hug BREAK a BREAK b", duo, names);
    assert.equal(resolveSubjectMarkers(once, duo, names), once);
}

// --- no-regression: no subjects and no markers means the text is returned as is ---
for (const t of ["", "1girl, solo", "x BREAK y BREAK z", "A woman, in prose.  Two spaces stay."]) {
    assert.equal(resolveSubjectMarkers(t, new Map(), names), t);
    assert.equal(resolveSubjectMarkers(t, undefined, names), t);
}

// No comma next to BREAK; anything without the uppercase keyword is untouched.
assert.equal(tidyBreaks("a, b, BREAK 1girl, c BREAK, d ,BREAK e"), "a, b BREAK 1girl, c BREAK d BREAK e");
for (const t of ["", "1girl, solo", "breakfast, BREAKING, outbreak", "x BREAK y"]) assert.equal(tidyBreaks(t), t);

// Underscores become spaces everywhere except inside [[Name]] markers; no emoticon exceptions.
assert.equal(underscoresToSpaces("long_hair, closed_eyes BREAK [[Altena_Latis]], looking_at_viewer, ^_^"),
    "long hair, closed eyes BREAK [[Altena_Latis]], looking at viewer, ^ ^");
for (const t of ["", undefined, "1girl, long hair"]) assert.equal(underscoresToSpaces(t), t);
// Typed triggers are inserted as typed, and a trigger already in the segment in the other form isn't doubled.
assert.equal(resolveSubjectMarkers(underscoresToSpaces("a BREAK [[Alice]], green_eyes, smile"), duo), "a BREAK xyz_alice, green eyes, smile");
assert.equal(resolveSubjectMarkers("a BREAK [[Alice_Smith]], smile", new Map([["alice smith", { name: "Alice Smith", triggers: ["as_v1"] }]])),
    "a BREAK as_v1, smile");

console.log("subject-triggers: ok");
