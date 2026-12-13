/**
 * The prompt ComfyUI actually gets.
 *
 * What the LLM writes (and what an image keeps as its title) is not what is sent: BREAKs are
 * tidied, underscores become spaces, [[Name]] markers become that person's trigger words, and the
 * triggers of the LoRAs that are on plus the Positive Prompt Suffix go on the end. The title stays
 * the plain text on purpose - a swipe runs it through here again, so baked-in triggers would double.
 * This one function is used both to build the request and to show the user what it will contain.
 *
 * Deliberately free of SillyTavern imports so final-prompt.test.mjs can run it under node.
 */

import { collectLoraTriggers } from "./loras.js";
import { activeSubjects, resolveSubjectMarkers, tidyBreaks, underscoresToSpaces } from "./subject-triggers.js";

/**
 * @param {string} text  the prompt as the LLM (or the user) wrote it
 * @param {object} s     extension settings: loras, loraTriggers, loraSubjects, customPositive
 * @param {object} names { charName, personaName } for {{char}} / {{user}}-style markers
 */
export function buildFinalPrompt(text, s = {}, { charName = "", personaName = "" } = {}) {
    const loras = s.loras || [];
    const body = resolveSubjectMarkers(underscoresToSpaces(tidyBreaks(text)), activeSubjects(loras, s.loraSubjects), { charName, personaName });
    const extras = [collectLoraTriggers(loras, s.loraTriggers), (s.customPositive || "").trim()].filter(Boolean);
    return [body, ...extras].filter(Boolean).join(", ");
}
