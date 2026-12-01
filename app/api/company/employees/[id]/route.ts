import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const adminClient = createAdminClient()

    const { data: employee } = await adminClient
      .from("employees")
      .select("*, companies!inner(admin_user_id)")
      .eq("id", id)
      .single()

    if (!employee || (employee.companies as any)?.admin_user_id !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const updates: Record<string, any> = {
      updated_at: new Date().toISOString(),
    }

    if (body.fullName !== undefined) updates.full_name = String(body.fullName).trim()
    if (body.email !== undefined) updates.email = String(body.email).trim()
    if (body.phone !== undefined) updates.phone = body.phone ? String(body.phone).trim() : null
    if (body.title !== undefined) updates.title = body.title ? String(body.title).trim() : null
    if (body.bio !== undefined) updates.bio = body.bio ? String(body.bio).trim() : null
    if (body.isActive !== undefined) updates.is_active = Boolean(body.isActive)

    const { data: updated, error: updateError } = await adminClient
      .from("employees")
      .update(updates)
      .eq("id", id)
      .select("*")
      .single()

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, employee: updated })
  } catch (error) {
    console.error("Error updating employee:", error)
    return NextResponse.json({ error: "Failed to update team member" }, { status: 500 })
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const adminClient = createAdminClient()

    const { data: employee } = await adminClient
      .from("employees")
      .select("id, companies!inner(admin_user_id)")
      .eq("id", id)
      .single()

    if (!employee || (employee.companies as any)?.admin_user_id !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { error: deleteError } = await adminClient.from("employees").delete().eq("id", id)

    if (deleteError) {
      return NextResponse.json({ error: deleteError.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting employee:", error)
    return NextResponse.json({ error: "Failed to delete team member" }, { status: 500 })
  }
}
