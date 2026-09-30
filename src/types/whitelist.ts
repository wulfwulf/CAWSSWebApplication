/** Matches contracts.md's WhitelistedEmailDto (User component, admin-only). */
export interface WhitelistedEmailDto {
  email: string
  addedByAdminUserId: string
  createdAt: string
}
