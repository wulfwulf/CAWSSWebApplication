import { describe, expect, it } from 'vitest'
import { toDockerCliHost, toDockerNamespace } from '@/lib/dockerRegistry'

describe('toDockerNamespace (KA-04 - email usernames are not valid Docker image namespaces)', () => {
  it.each([
    { name: 'replaces @ with a dash when the email has one', email: 'devuser@dev.test', expected: 'devuser-dev.test' },
    { name: 'lowercases the characters when some are uppercase', email: 'Alice@Example.com', expected: 'alice-example.com' },
    { name: 'collapses them into one dash when there is a run of invalid characters', email: 'a!!!b', expected: 'a-b' },
    { name: 'strips the separators when they lead or trail', email: '@leading-and-trailing@', expected: 'leading-and-trailing' },
    { name: 'falls back to a placeholder when nothing valid remains', email: '@@@', expected: 'user' },
    { name: 'leaves the namespace unchanged when it is already valid', email: 'team-alpha', expected: 'team-alpha' },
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
  ])('turns it into $expected when given $url', ({ url, expected }) => {
    // Arrange
    const registryUrl = url

    // Act
    const host = toDockerCliHost(registryUrl)

    // Assert
    expect(host).toBe(expected)
  })
})
