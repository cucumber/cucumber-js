import { expect } from 'chai'
import ArgvParser from './argv_parser'

const baseArgv = ['/path/to/node', '/path/to/cucumber-js']

describe('ArgvParser', () => {
  describe('parse', () => {
    it('should produce an empty object when no arguments', () => {
      const { configuration } = ArgvParser.parse(baseArgv)
      expect(configuration).to.deep.eq({})
    })

    it('should handle repeatable arguments', () => {
      const { configuration } = ArgvParser.parse([
        ...baseArgv,
        'features/hello.feature',
        'features/world.feature',
        '--require',
        'hooks/**/*.js',
        '--require',
        'steps/**/*.js',
      ])
      expect(configuration).to.deep.eq({
        paths: ['features/hello.feature', 'features/world.feature'],
        require: ['hooks/**/*.js', 'steps/**/*.js'],
      })
    })

    it('should handle mergeable tag strings', () => {
      const { configuration } = ArgvParser.parse([...baseArgv, '--tags', '@foo', '--tags', '@bar'])
      expect(configuration).to.deep.eq({
        tags: '(@foo) and (@bar)',
      })
    })

    it('should handle mergeable json objects', () => {
      const params1 = { foo: 1, bar: { stuff: 3 } }
      const params2 = { foo: 2, bar: { things: 4 } }
      const { configuration } = ArgvParser.parse([
        ...baseArgv,
        '--world-parameters',
        JSON.stringify(params1),
        '--world-parameters',
        JSON.stringify(params2),
      ])
      expect(configuration).to.deep.eq({
        worldParameters: { foo: 2, bar: { stuff: 3, things: 4 } },
      })
    })

    it('should handle fail fast without a count', () => {
      const { configuration } = ArgvParser.parse([...baseArgv, '--fail-fast'])
      expect(configuration).to.deep.eq({
        failFast: true,
      })
    })

    it('should handle fail fast with a count', () => {
      const { configuration } = ArgvParser.parse([...baseArgv, '--fail-fast', '10'])
      expect(configuration).to.deep.eq({
        failFast: 10,
      })
    })

    it('should handle fail fast with a count using =', () => {
      const { configuration } = ArgvParser.parse([...baseArgv, '--fail-fast=10'])
      expect(configuration).to.deep.eq({
        failFast: 10,
      })
    })

    it('should not read a path after fail fast as a count', () => {
      const { configuration } = ArgvParser.parse([
        ...baseArgv,
        '--fail-fast',
        'features/hello.feature',
      ])
      expect(configuration).to.deep.eq({
        failFast: true,
        paths: ['features/hello.feature'],
      })
    })

    it('should handle fail fast with a count followed by a path', () => {
      const { configuration } = ArgvParser.parse([
        ...baseArgv,
        '--fail-fast',
        '3',
        'features/hello.feature',
      ])
      expect(configuration).to.deep.eq({
        failFast: 3,
        paths: ['features/hello.feature'],
      })
    })

    it('should handle fail fast followed by another option', () => {
      const { configuration } = ArgvParser.parse([...baseArgv, '--fail-fast', '--parallel', '2'])
      expect(configuration).to.deep.eq({
        failFast: true,
        parallel: 2,
      })
    })

    it('should not treat fail fast after -- as an option', () => {
      const { configuration } = ArgvParser.parse([...baseArgv, '--', '--fail-fast'])
      expect(configuration).to.deep.eq({
        paths: ['--fail-fast'],
      })
    })

    it('should reject an invalid fail fast count', () => {
      expect(() => ArgvParser.parse([...baseArgv, '--fail-fast', '-1'])).to.throw(
        '--fail-fast must be a non negative integer'
      )
    })
  })
})
