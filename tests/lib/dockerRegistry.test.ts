import { describe, expect, it } from 'vitest'
import { toDockerCliHost, toDockerNamespace } from '@/lib/dockerRegistry'

describe('toDockerNamespace (KA-04 - email usernames are not valid Docker image namespaces)', () => {
  it.each([
    { name: 'replaces @ with a dash', email: 'devuser@dev.test', expected: 'devuser-dev.test' },
    { name: 'lowercases uppercase characters', email: 'Alice@Example.com', expected: 'alice-example.com' },
    { name: 'collapses a run of invalid characters into one dash', email: 'a!!!b', expected: 'a-b' },
    { name: 'strips leading and trailing separators', email: '@leading-and-trailing@', expected: 'leading-and-trailing' },
    { name: 'falls back to a placeholder if nothing valid remains', email: '@@@', expected: 'user' },
    { name: 'leaves an already-valid namespace unchanged', email: 'team-alpha', expected: 'team-alpha' },
  ])('$name', ({ email, expected }) => {
    // Arrange
    const input = email

    // Act
    const namespace = toDockerNamespace(input)

    // Assert
    expect(namespace).toBe(expected)
  })
})

describe('toDockerCliHost (KA-04 - docker tag/push reject a URL scheme prefix)', () => {
  it.each([
    { url: 'http://localhost:5000', expected: 'localhost:5000' },
    { url: 'https://registry.example.com', expected: 'registry.example.com' },
    { url: 'localhost:5000', expected: 'localhost:5000' },
  ])('turns $url into $expected', ({ url, expected }) => {
    // Arrange
    const registryUrl = url

    // Act
    const host = toDockerCliHost(registryUrl)

    // Assert
    expect(host).toBe(expected)
  })
})
