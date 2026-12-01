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

async function syncCompanyCardTotal(adminClient: any, company: any, userEmail: string | undefined) {
  const { data: allEmployees } = await adminClient
    .from("employees")
    .select("card_quantity")
    .eq("company_id", company.id)

  const totalAllocated = (allEmployees || []).reduce(
    (sum: number, emp: any) => sum + (Number(emp.card_quantity) || 1),
    0,
  )

  const currentLimit = Number(company.card_limit) || 0
  if (totalAllocated > currentLimit) {
    await adminClient
      .from("companies")
      .update({ card_limit: totalAllocated, updated_at: new Date().toISOString() })
      .eq("id", company.id)

    let linkedOrderId = company.order_id
    if (!linkedOrderId && userEmail) {
      const { data: ord } = await adminClient
        .from("orders")
        .select("id, status")
        .eq("order_type", "company")
        .ilike("email", userEmail)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle()
      if (ord && !["shipped", "delivered", "completed"].includes(ord.status)) {
        linkedOrderId = ord.id
      }
    }

    if (linkedOrderId) {
      await adminClient
        .from("orders")
        .update({ number_of_cards: totalAllocated, updated_at: new Date().toISOString() })
        .eq("id", linkedOrderId)
    }
  }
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

    const { companyId, fullName, email, phone, title, bio, cardQuantity } = await request.json()

    if (!companyId || !fullName || !email) {
      return NextResponse.json({ error: "Company ID, full name, and email are required" }, { status: 400 })
    }

    const parsedCardQty = Math.max(1, Math.min(500, Number(cardQuantity) || 1))
    const adminClient = createAdminClient()

    const { data: company, error: companyError } = await adminClient
      .from("companies")
      .select("*")
      .eq("id", companyId)
      .single()

    if (companyError || !company || company.admin_user_id !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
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
        card_quantity: parsedCardQty,
        is_active: true,
      })
      .select("*")
      .single()

    if (insertError) {
      // Fallback if 015 migration hasn't added card_quantity yet
      const { data: fallbackCreated, error: fallbackError } = await adminClient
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

      if (fallbackError) {
        return NextResponse.json({ error: fallbackError.message }, { status: 500 })
      }
      return NextResponse.json({ success: true, employee: fallbackCreated })
    }

    await syncCompanyCardTotal(adminClient, company, user.email)

    return NextResponse.json({ success: true, employee: created })
  } catch (error) {
    console.error("Error adding employee:", error)
    return NextResponse.json({ error: "Failed to add team member" }, { status: 500 })
  }
}
