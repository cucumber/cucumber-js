import path from 'node:path'
import type { GherkinDocument } from '@cucumber/messages'
import {
  getGherkinScenarioMap,
  getGherkinStepMap,
} from '../formatter/helpers/gherkin_document_parser'
import type { IFilterablePickle } from './types'

export async function changedScenarioFilter(patch: string) {
  const { patchCoordinates } = await import('@mattbusel/throng-review/coordinates')
  if (patch.trim() && !patch.startsWith('diff --git ')) {
    throw new Error('Expected a Git patch for changedScenarios')
  }
  const additions = new Map<string, Set<number>>()
  for (const section of patch.split(/\n(?=diff --git )/)) {
    const hunk = section.indexOf('\n@@ ')
    if (hunk < 0) {
      continue
    }
    const name = /^\+\+\+ (.+)$/m.exec(section.slice(0, hunk))?.[1].replace(/\t$/, '')
    if (name === '/dev/null') {
      continue
    }
    if (!name?.startsWith('b/')) {
      throw new Error('Use git -c core.quotePath=false diff --default-prefix for changedScenarios')
    }
    const uri = path.normalize(name.slice(2))
    if (!uri.endsWith('.feature') && !uri.endsWith('.feature.md')) {
      continue
    }
    const lines = additions.get(uri) ?? new Set<number>()
    for (const row of patchCoordinates(section)) {
      if (row.type === 'added') {
        lines.add(row.newLine)
      }
    }
    additions.set(uri, lines)
  }

  // Outline examples and background steps share AST nodes. Index each source once.
  const matched = new WeakMap<GherkinDocument, Set<string>>()
  return ({ pickle, gherkinDocument }: IFilterablePickle): boolean => {
    const lines = additions.get(path.normalize(pickle.uri))
    if (!lines) {
      return false
    }
    if (!matched.has(gherkinDocument)) {
      matched.set(gherkinDocument, changedNodeIds(gherkinDocument, lines))
    }
    const ids = matched.get(gherkinDocument)
    return (
      pickle.astNodeIds.some((id) => ids.has(id)) ||
      pickle.steps.some((step) => step.astNodeIds.some((id) => ids.has(id)))
    )
  }
}

function changedNodeIds(document: GherkinDocument, lines: Set<number>): Set<string> {
  const ids = new Set<string>()
  for (const scenario of Object.values(getGherkinScenarioMap(document))) {
    if (
      lines.has(scenario.location.line) ||
      scenario.tags.some((tag) => lines.has(tag.location.line))
    ) {
      ids.add(scenario.id)
    }
    for (const examples of scenario.examples) {
      const all =
        lines.has(examples.location.line) ||
        lines.has(examples.tableHeader?.location.line) ||
        examples.tags.some((tag) => lines.has(tag.location.line))
      for (const row of examples.tableBody) {
        if (all || lines.has(row.location.line)) {
          ids.add(row.id)
        }
      }
    }
  }
  for (const step of Object.values(getGherkinStepMap(document))) {
    const doc = step.docString
    if (doc) {
      const start = doc.location.line
      const end = start + (doc.content ? doc.content.split('\n').length : 0) + 1
      for (let line = start; line <= end; line++) {
        if (lines.has(line)) {
          ids.add(step.id)
        }
      }
    }
    if (
      lines.has(step.location.line) ||
      step.dataTable?.rows.some((row) => lines.has(row.location.line))
    ) {
      ids.add(step.id)
    }
  }
  return ids
}
