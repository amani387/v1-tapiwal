import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"

function generateTapId(): string {
  const chars = "0123456789ABCDEF"
  let result = "tap_"
  for (let i = 0; i < 8; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return result
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { companyId, fullName, email, phone, title, bio } = await request.json()

    if (!companyId || !fullName || !email) {
      return NextResponse.json({ error: "Company ID, full name, and email are required" }, { status: 400 })
    }

    const adminClient = createAdminClient()

    const { data: company, error: companyError } = await adminClient
      .from("companies")
      .select("*")
      .eq("id", companyId)
      .single()

    if (companyError || !company || company.admin_user_id !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Check card quota if card_limit is configured
    const { count: currentCount } = await adminClient
      .from("employees")
      .select("*", { count: "exact", head: true })
      .eq("company_id", companyId)

    const limit = company.card_limit
    if (typeof limit === "number" && limit > 0 && (currentCount || 0) >= limit) {
      return NextResponse.json(
        {
          error: `Card limit reached (${limit} cards). Increase your card quantity or edit an existing team member.`,
        },
        { status: 400 },
      )
    }

    const uniqueId = generateTapId()

    const { data: created, error: insertError } = await adminClient
      .from("employees")
      .insert({
        company_id: companyId,
        full_name: String(fullName).trim(),
        email: String(email).trim(),
        phone: phone ? String(phone).trim() : null,
        title: title ? String(title).trim() : null,
        bio: bio ? String(bio).trim() : null,
        unique_id: uniqueId,
        is_active: true,
      })
      .select("*")
      .single()

    if (insertError) {
      return NextResponse.json({ error: insertError.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, employee: created })
  } catch (error) {
    console.error("Error adding employee:", error)
    return NextResponse.json({ error: "Failed to add team member" }, { status: 500 })
  }
}
