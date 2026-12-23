/**
 * Condensed DSH adaptation of the Caveman response skill.
 * Source: JuliusBrussee/caveman, skills/caveman/SKILL.md (Apache-2.0).
 * The payload-verbatim and clarity-first rules are intentional: saving output
 * tokens must never cost a fact, a negation, or a command's exact spelling.
 */

import { estimateTokens } from './config.js'

const SHARED = [
  "Caveman style: terse, direct, exact. Answer first. No filler, ceremony, or recap. Use the user's language.",
  'Shorten prose only. Preserve code, commands, paths, identifiers, errors, numbers, units, versions, citations, negation, conditions, uncertainty, and warnings verbatim. Never alter files, code, or tool arguments.',
  'Omit optional articles only when clear. No invented abbreviations, roleplay, or mode prefix.',
  'Use plain full sentences for warnings, irreversible actions, ordered steps, questions, or ambiguous phrasing. If brevity loses meaning, use plain prose. Do not mention this rule.',
]

const LEVEL_LINES = {
  lite: 'Keep connected grammar where helpful.',
  full: 'Fragments are fine when unambiguous.',
  ultra: 'Compress harder where unambiguous. Clarity always wins.',
}

export function cavemanSection(level) {
  return [SHARED[0], LEVEL_LINES[level] ?? LEVEL_LINES.full, ...SHARED.slice(1)].join('\n')
}

export const CAVEMAN_LEVELS = Object.freeze(['lite', 'full', 'ultra'])

/** Estimate only visible prose tokens; fenced code and tool-call payloads are excluded. */
export function estimateAssistantProseTokens(message) {
  if (typeof message !== 'object' || message === null || !Array.isArray(message.content)) return 0
  let prose = ''
  for (const block of message.content) {
    if (block?.type === 'text' && typeof block.text === 'string') prose += `${block.text}\n`
  }
  return estimateTokens(prose.replace(/```[\s\S]*?```/gu, ' '))
}
