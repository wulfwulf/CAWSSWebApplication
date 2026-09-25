/** Matches contracts.md's RegistryImageDto (GET /api/registry/images). */
export interface RegistryImageDto {
  repository: string
  tags: string[]
}

/**
 * Matches contracts.md's RegistryCredentialDto (POST /api/registry/credentials, KA-04). `password`
 * is only ever present in this one response - Backend API never stores or re-serves it.
 */
export interface RegistryCredentialDto {
  registryUrl: string
  username: string
  password: string
}
