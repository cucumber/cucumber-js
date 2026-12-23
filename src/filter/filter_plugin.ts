import { readFile } from 'node:fs/promises'
import path from 'node:path'
import PickleFilter from '../pickle_filter'
import type { InternalPlugin } from '../plugin'
import { changedScenarioFilter } from './changed_scenarios'
import { orderPickles } from './order_pickles'

export const filterPlugin: InternalPlugin = {
  type: 'plugin',
  coordinator: async ({ on, transform, options, logger, environment }) => {
    let unexpandedSourcePaths: string[] = []
    on('paths:resolve', (paths) => {
      unexpandedSourcePaths = paths.unexpandedSourcePaths
    })

    transform('pickles:filter', async (allPickles) => {
      const pickleFilter = new PickleFilter({
        cwd: environment.cwd,
        featurePaths: unexpandedSourcePaths,
        names: options.names,
        tagExpression: options.tagExpression,
      })

      const selected = allPickles.filter((pickle) => pickleFilter.matches(pickle))
      if (options.changedScenarios === undefined) {
        return selected
      }
      const patch = await readFile(path.resolve(environment.cwd, options.changedScenarios), 'utf8')
      return selected.filter(await changedScenarioFilter(patch))
    })

    transform('pickles:order', async (unorderedPickles) => {
      const orderedPickles = [...unorderedPickles]
      orderPickles(orderedPickles, options.order, logger)
      return orderedPickles
    })
  },
}
