/** Matches contracts.md's RegistryImageDto (GET /api/registry/images). */
export interface RegistryImageDto {
  repository: string
  tags: string[]
}

/**
 * Matches contracts.md's RegistryCredentialDto (KA-04). `password` is only returned here.
 */
export interface RegistryCredentialDto {
  registryUrl: string
  username: string
  password: string
}
