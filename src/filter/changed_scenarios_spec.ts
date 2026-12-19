import { expect } from 'chai'
import { describe, it } from 'mocha'
import { parse } from '../../test/gherkin_helpers'
import { changedScenarioFilter } from './changed_scenarios'

describe('changedScenarioFilter', () => {
  const uri = 'features/a.feature'
  const data = [
    'Feature: a',
    'Background:',
    'Given shared state',
    'Scenario Outline: test <id>',
    'Given example <id>',
    'Examples:',
    '| id |',
    '| one |',
    '| two |',
    'Scenario: other',
    'Given details',
    '  """',
    '  hello',
    '  """',
  ]
  const header = [
    'diff --git a/old.feature b/features/a.feature',
    '--- a/old.feature',
    '+++ b/features/a.feature',
  ]

  async function names(line: number) {
    const { gherkinDocument, pickles } = await parse({ data: data.join('\n'), uri })
    const patch = [...header, `@@ -${line} +${line} @@`, '-old', `+${data[line - 1]}`].join('\r\n')
    const filter = await changedScenarioFilter(patch)
    return pickles
      .filter((pickle) => filter({ pickle, gherkinDocument, location: pickle.location }))
      .map((pickle) => pickle.name)
  }

  it('targets one edited example row and all rows for an edited outline step', async () => {
    expect(await names(9)).to.eql(['test two'])
    expect(await names(5)).to.eql(['test one', 'test two'])
  })

  it('selects all scenarios using a changed background step', async () => {
    expect(await names(3)).to.eql(['test one', 'test two', 'other'])
  })

  it('selects the scenario containing a changed doc string', async () => {
    expect(await names(13)).to.eql(['other'])
  })

  it('does not treat removed rows or empty input as additions', async () => {
    const {
      gherkinDocument,
      pickles: [pickle],
    } = await parse({ data: data.join('\n'), uri })
    for (const patch of ['', [...header, '@@ -5 +4,0 @@', '-removed'].join('\n')]) {
      const filter = await changedScenarioFilter(patch)
      expect(filter({ pickle, gherkinDocument, location: pickle.location })).to.eq(false)
    }
  })
})
