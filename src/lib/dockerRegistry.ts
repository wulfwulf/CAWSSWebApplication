/**
 * Docker repository name components must match `[a-z0-9]+(?:(?:[._]|__|[-]+)[a-z0-9]+)*` - no `@`,
 * no uppercase. KA-04's registry username is the user's email (RegistryController), which is a
 * valid `docker login` username but not a valid image namespace as-is - confirmed by actually
 * running `docker tag localhost:5000/devuser@dev.test/img:v1` (22/09/2026): "invalid reference
 * format". Only used for the docker tag/push examples in ContainerRegistryPage - `docker login`
 * keeps using the real, unmodified email.
 */
export function toDockerNamespace(username: string): string {
  const slug = username
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^[-._]+|[-._]+$/g, '')

  return slug || 'user'
}

/**
 * `docker tag`/`docker push` take a bare `host[:port]` image reference - confirmed by actually
 * running `docker tag alpine http://localhost:5000/ns/img:v1` (22/09/2026): "invalid reference
 * format". RegistryCredentialDto.registryUrl includes the scheme (e.g. `http://localhost:5000`,
 * needed for `docker login`, which does tolerate it) - this strips it for the tag/push examples.
 */
export function toDockerCliHost(registryUrl: string): string {
  return registryUrl.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '')
}
