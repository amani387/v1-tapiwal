import type { User } from "./types"

type RoleProfile = Pick<User, "role" | "account_type"> | null | undefined

/**
 * Returns true only for root platform Super Admins.
 */
export function isPlatformSuperAdmin(profile: RoleProfile): boolean {
  return profile?.role === "super_admin"
}

/**
 * Returns true only for Tapiwal platform staff (Super Admin or Staff Admin).
 * Customer business accounts (company / hotel) are intentionally excluded even
 * if legacy database defaults assigned them role = "admin".
 */
export function isPlatformAdmin(profile: RoleProfile): boolean {
  if (!profile) return false
  if (profile.role === "super_admin") return true
  if (profile.role === "admin") {
    return profile.account_type !== "company" && profile.account_type !== "hotel"
  }
  return false
}

/**
 * Returns true for standard platform Staff Admins (not Super Admin, not customers).
 */
export function isPlatformStaffAdmin(profile: RoleProfile): boolean {
  return Boolean(
    profile?.role === "admin" &&
      profile?.account_type !== "company" &&
      profile?.account_type !== "hotel",
  )
}

/**
 * Resolves the canonical home dashboard route for an authenticated user.
 */
export function getDefaultHomeRoute(profile: RoleProfile): string {
  if (isPlatformSuperAdmin(profile)) return "/admin/super"
  if (isPlatformStaffAdmin(profile)) return "/admin"
  if (profile?.account_type === "hotel") return "/dashboard/hotel"
  return "/dashboard"
}
