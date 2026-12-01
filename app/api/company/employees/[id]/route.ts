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
      .select("*, companies!inner(id, admin_user_id, card_limit, order_id)")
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
    if (body.cardQuantity !== undefined) {
      updates.card_quantity = Math.max(1, Math.min(500, Number(body.cardQuantity) || 1))
    }

    let updated: any = null
    const { data: resData, error: updateError } = await adminClient
      .from("employees")
      .update(updates)
      .eq("id", id)
      .select("*")
      .single()

    if (updateError) {
      if (updates.card_quantity !== undefined) {
        const { card_quantity: _ignored, ...baseUpdates } = updates
        const { data: fallbackData, error: fallbackErr } = await adminClient
          .from("employees")
          .update(baseUpdates)
          .eq("id", id)
          .select("*")
          .single()
        if (fallbackErr) {
          return NextResponse.json({ error: fallbackErr.message }, { status: 500 })
        }
        updated = fallbackData
      } else {
        return NextResponse.json({ error: updateError.message }, { status: 500 })
      }
    } else {
      updated = resData
    }

    // Automatically expand company card limit & pending order count if allocated cards exceed current limit
    const company = employee.companies as any
    if (company?.id && updates.card_quantity !== undefined) {
      const { data: allEmployees } = await adminClient
        .from("employees")
        .select("card_quantity")
        .eq("company_id", company.id)

      const totalAllocated = (allEmployees || []).reduce(
        (sum: number, emp: any) => sum + (Number(emp.card_quantity) || 1),
        0,
      )

      if (totalAllocated > (Number(company.card_limit) || 0)) {
        await adminClient
          .from("companies")
          .update({ card_limit: totalAllocated, updated_at: new Date().toISOString() })
          .eq("id", company.id)

        if (company.order_id) {
          await adminClient
            .from("orders")
            .update({ number_of_cards: totalAllocated, updated_at: new Date().toISOString() })
            .eq("id", company.order_id)
        }
      }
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
