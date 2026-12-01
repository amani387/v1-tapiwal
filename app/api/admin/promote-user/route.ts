import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { isPlatformSuperAdmin } from "@/lib/auth-helpers"

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const adminClient = createAdminClient()

    // Check if user is super admin
    const { data: profile } = await adminClient
      .from("users")
      .select("role, account_type")
      .eq("id", user.id)
      .single()

    if (!isPlatformSuperAdmin(profile)) {
      return NextResponse.json({ error: "Forbidden - Super admin access required" }, { status: 403 })
    }

    const { userId, role } = await request.json()

    if (!userId || !role) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    if (!["admin", "user"].includes(role)) {
      return NextResponse.json({ error: "Invalid role" }, { status: 400 })
    }

    // Check target user — do not promote business/customer accounts into platform staff admins
    const { data: targetUser, error: targetError } = await adminClient
      .from("users")
      .select("id, role, account_type")
      .eq("id", userId)
      .single()

    if (targetError || !targetUser) {
      return NextResponse.json({ error: "Target user not found" }, { status: 404 })
    }

    if (targetUser.role === "super_admin") {
      return NextResponse.json({ error: "Cannot change role of a Super Admin" }, { status: 400 })
    }

    if (role === "admin" && (targetUser.account_type === "company" || targetUser.account_type === "hotel")) {
      return NextResponse.json(
        { error: "Company and Hotel customer accounts cannot be promoted to platform Staff Admin" },
        { status: 400 },
      )
    }

    // Update user role
    const { error: updateError } = await adminClient
      .from("users")
      .update({
        role,
        is_admin: role === "admin",
      })
      .eq("id", userId)

    if (updateError) throw updateError

    // Log the activity (ignore log failure if table isn't created)
    await adminClient.from("admin_activity_log").insert({
      admin_id: user.id,
      action: role === "admin" ? "promote_to_admin" : "demote_to_user",
      target_user_id: userId,
      details: { role },
    })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Error updating user role:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
