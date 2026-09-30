import { describe, expect, it } from 'vitest'
import { toDockerCliHost, toDockerNamespace } from './dockerRegistry'

describe('toDockerNamespace (KA-04 - email usernames are not valid Docker image namespaces)', () => {
  it('replaces @ with a dash', () => {
    expect(toDockerNamespace('devuser@dev.test')).toBe('devuser-dev.test')
  })

  it('lowercases uppercase characters', () => {
    expect(toDockerNamespace('Alice@Example.com')).toBe('alice-example.com')
  })

  it('collapses a run of invalid characters into a single dash', () => {
    expect(toDockerNamespace('a!!!b')).toBe('a-b')
  })

  it('strips leading and trailing separators produced by the substitution', () => {
    expect(toDockerNamespace('@leading-and-trailing@')).toBe('leading-and-trailing')
  })

  it('falls back to a fixed placeholder if nothing valid remains', () => {
    expect(toDockerNamespace('@@@')).toBe('user')
  })

  it('leaves an already-valid namespace unchanged', () => {
    expect(toDockerNamespace('team-alpha')).toBe('team-alpha')
  })
})

describe('toDockerCliHost (KA-04 - docker tag/push reject a URL scheme prefix)', () => {
  it('strips an http:// prefix', () => {
    expect(toDockerCliHost('http://localhost:5000')).toBe('localhost:5000')
  })

  it('strips an https:// prefix', () => {
    expect(toDockerCliHost('https://registry.example.com')).toBe('registry.example.com')
  })

  it('leaves a bare host:port unchanged', () => {
    expect(toDockerCliHost('localhost:5000')).toBe('localhost:5000')
  })
})
