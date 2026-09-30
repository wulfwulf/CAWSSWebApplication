/**
 * Slugs the registry username (an email) into a valid repository name component, which allows no
 * `@` or uppercase. Used for docker tag/push; `docker login` uses the email as-is. Must match
 * RegistryImageOwnership.NamespaceFor in backend-api.
 */
export function toDockerNamespace(username: string): string {
  const slug = username
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^[-._]+|[-._]+$/g, '')

  return slug || 'user'
}

/**
 * Strips the scheme from the registry URL, since `docker tag`/`docker push` need a bare `host[:port]`.
 */
export function toDockerCliHost(registryUrl: string): string {
  return registryUrl.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '')
}
