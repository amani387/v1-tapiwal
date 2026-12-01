import { type NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"

export async function GET(request: NextRequest) {
  try {
    const code = request.nextUrl.searchParams.get("code")?.trim()
    if (!code) {
      return NextResponse.json({ valid: false, error: "Invitation code is required." }, { status: 400 })
    }

    const adminClient = createAdminClient()

    const { data: invite, error } = await adminClient
      .from("invitations")
      .select("*")
      .eq("code", code)
      .maybeSingle()

    if (error || !invite) {
      return NextResponse.json({ valid: false, error: "Invitation code is invalid." }, { status: 404 })
    }

    if (invite.used) {
      return NextResponse.json(
        { valid: false, error: "This invitation code has already been redeemed." },
        { status: 400 },
      )
    }

    if (new Date(invite.expires_at) < new Date()) {
      return NextResponse.json({ valid: false, error: "This invitation code has expired." }, { status: 400 })
    }

    let orderInfo: any = null
    if (invite.order_id) {
      const { data: order } = await adminClient
        .from("orders")
        .select("id, full_name, email, phone, company_name, number_of_cards, order_type")
        .eq("id", invite.order_id)
        .maybeSingle()
      orderInfo = order
    }

    return NextResponse.json({
      valid: true,
      invitation: {
        id: invite.id,
        code: invite.code,
        email: invite.email || orderInfo?.email || "",
        account_type: invite.account_type || orderInfo?.order_type || "individual",
        number_of_cards: orderInfo?.number_of_cards || invite.number_of_cards || 1,
        full_name: orderInfo?.full_name || "",
        company_name: orderInfo?.company_name || "",
        phone: orderInfo?.phone || "",
        order_id: invite.order_id || null,
      },
    })
  } catch (error) {
    console.error("Error validating invitation:", error)
    return NextResponse.json({ valid: false, error: "Unable to validate invitation." }, { status: 500 })
  }
}
