/**
 * Per-person LoRA trigger words.
 *
 * A multi-character LoRA knows several people, each called up by its own trigger words, and those
 * words have to sit with that person - in a BREAK-split prompt, inside that person's segment. The
 * trigger belongs to the pair (LoRA file, person): the same character can have different triggers
 * in different LoRAs, so the words are stored per LoRA filename, as a list of { name, trigger }.
 *
 * The LLM only says *who* a part of the prompt is about, by writing [[Name]]. The code swaps the
 * marker for the trigger exactly as typed, so the wording can never be paraphrased. The stored
 * image prompt keeps the markers, which means a swipe resolves them against the LoRAs that are on
 * at that moment.
 *
 * Deliberately free of SillyTavern imports so subject-triggers.test.mjs can run it under node.
 */

const MARKER = /\[\[\s*([^[\]]+?)\s*\]\]/g;
const BREAK_SPLIT = /(\s*\bBREAK\b\s*)/;

/** `a, BREAK b` / `a BREAK, b` -> `a BREAK b`: BREAK is a separator, not a tag. */
export const tidyBreaks = (text) => text && String(text).replace(/[\s,]*\bBREAK\b[\s,]*/g, " BREAK ");

/** `long_hair` -> `long hair`, the form Illustrious learned and fewer tokens. [[Name]] markers keep theirs. */
export const underscoresToSpaces = (text) => text && String(text).replace(/\[\[[^\]]*\]\]|_/g, m => m === "_" ? " " : m);

// `long_hair` and `long hair` are one tag (and one name) when matching.
const key = (name) => String(name || "").trim().toLowerCase().replace(/_/g, " ");
const splitTags = (text) => String(text || "").split(",").map(t => t.trim()).filter(Boolean);

/**
 * Who has triggers among the LoRAs that are on: lowercased name -> { name, triggers[] }.
 * List order is kept, and a name found in two enabled LoRAs gets both LoRAs' words, once each.
 */
export function activeSubjects(loras, loraSubjects) {
    const out = new Map();
    for (const lora of loras || []) {
        if (!lora?.enabled || !lora.name) continue;
        for (const s of loraSubjects?.[lora.name] || []) {
            const k = key(s?.name);
            const trigger = String(s?.trigger || "").trim();
            if (!k || !trigger) continue;
            if (!out.has(k)) out.set(k, { name: String(s.name).trim(), triggers: [] });
            const entry = out.get(k);
            if (!entry.triggers.includes(trigger)) entry.triggers.push(trigger);
        }
    }
    return out;
}

/** The instruction line that asks for markers, or "" when nobody has triggers (then nothing changes). */
export function markerInstruction(subjects) {
    if (!subjects?.size) return "";
    const names = [...subjects.values()].map(s => s.name);
    return `Identity markers: ${names.join(", ")}. For each of these people shown in the image, write their marker `
        + `[[Name]] exactly once, spelled as listed (e.g. [[${names[0]}]]): at the very start of that person's own segment `
        + `if your output is split into segments, otherwise right where that person is first described. `
        + `Do not write a marker for anyone else, and do not write their names as tags.`;
}

/** A comma tag list rather than prose: short comma-separated items, no sentence ends. */
export function isTagList(text) {
    const s = String(text || "").replace(MARKER, "").trim();
    if (!s || /[.!?](\s|$)/.test(s)) return false;
    const items = s.split(",").map(t => t.trim()).filter(Boolean);
    const words = items.reduce((n, t) => n + t.split(/\s+/).length, 0);
    return items.length > 1 && words / items.length <= 4;
}

/** The person's triggers minus any tag the segment already has (the LLM copied it, or it was there). */
function wordsFor(subject, segmentText) {
    if (!subject) return "";
    const present = new Set(splitTags(segmentText.replace(MARKER, "")).map(key));
    const tags = [];
    for (const t of subject.triggers.flatMap(splitTags)) {
        if (!present.has(key(t)) && !tags.some(x => key(x) === key(t))) tags.push(t);
    }
    return tags.join(", ");
}

/** Drop the empty items a removed marker leaves behind, without touching anything else. */
function tidy(segment) {
    return segment
        .replace(/[ \t]+,/g, ",")
        .replace(/,(\s*,)+/g, ",")
        .replace(/^[\s,]+|[\s,]+$/g, "")
        .replace(/[ \t]{2,}/g, " ");
}

function resolveSegment(segment, subjects, tagMode) {
    const done = new Set(); // a person repeated in one segment gets their words once
    const replaced = segment.replace(MARKER, (_, name, offset, whole) => {
        const words = done.has(key(name)) ? "" : wordsFor(subjects.get(key(name)), whole);
        done.add(key(name));
        if (!words) return "";
        // In a tag list the marker is often followed straight by the next tag: "[[A]] long_hair".
        const next = whole.slice(offset + _.length).match(/^\s*(\S)/)?.[1];
        return tagMode && next && next !== "," ? `${words},` : words;
    });
    return tidy(replaced);
}

function prepend(segment, subject) {
    const words = wordsFor(subject, segment);
    if (!words) return segment;
    return segment.trim() ? `${words}, ${segment.trim()}` : words;
}

/**
 * Turn every [[Name]] into that person's trigger words. Unknown names lose their marker, and so
 * does every marker when nobody has triggers - ComfyUI must never see "[[".
 *
 * Without any marker (a format that doesn't ask for them, an older stored prompt, a model that
 * ignored the request) it falls back to positions: with two or more BREAKs, segment 2 is {{char}}
 * and segment 3 the persona - the order booru_2p uses - and otherwise {{char}}'s words go first.
 */
export function resolveSubjectMarkers(text, subjects, { charName = "", personaName = "" } = {}) {
    if (!text) return text;
    subjects = subjects || new Map();
    // A stored prompt can carry markers after its LoRA was switched off: strip them all the same.
    if (!subjects.size && !MARKER.test(text)) return text;
    MARKER.lastIndex = 0;
    const parts = String(text).split(BREAK_SPLIT);
    const segIdx = parts.map((_, i) => i).filter(i => i % 2 === 0);

    if (MARKER.test(text)) {
        MARKER.lastIndex = 0;
        // BREAK only exists in tag prompts; without it, judge the whole text, not one short segment.
        const tagMode = segIdx.length > 1 || isTagList(text);
        for (const i of segIdx) parts[i] = resolveSegment(parts[i], subjects, tagMode);
        return parts.join("");
    }

    const char = subjects.get(key(charName));
    const persona = subjects.get(key(personaName));
    if (segIdx.length >= 3) {
        parts[segIdx[1]] = prepend(parts[segIdx[1]], char);
        parts[segIdx[2]] = prepend(parts[segIdx[2]], persona);
        return parts.join("");
    }
    return prepend(String(text), char);
}
