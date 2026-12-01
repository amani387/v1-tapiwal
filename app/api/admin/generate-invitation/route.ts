import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { isPlatformAdmin } from "@/lib/auth-helpers"
import { nanoid } from "nanoid"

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

    const adminClient = createAdminClient()

    const { data: profile } = await adminClient
      .from("users")
      .select("role, account_type")
      .eq("id", user.id)
      .single()

    if (!isPlatformAdmin(profile)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { orderId, email, accountType, regenerate } = await request.json()

    if (!orderId) {
      return NextResponse.json({ error: "Order ID is required" }, { status: 400 })
    }

    const { data: order } = await adminClient
      .from("orders")
      .select("*")
      .eq("id", orderId)
      .single()

    const resolvedEmail = email || order?.email
    const resolvedAccountType = accountType || order?.order_type || "individual"
    const numberOfCards = order?.number_of_cards || 1

    if (!resolvedEmail) {
      return NextResponse.json({ error: "Customer email is required" }, { status: 400 })
    }

    // Return existing active unused invitation if not explicitly regenerating
    if (!regenerate) {
      const { data: existingInvite } = await adminClient
        .from("invitations")
        .select("*")
        .eq("order_id", orderId)
        .eq("used", false)
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle()

      if (existingInvite) {
        // Ensure order status reflects that an invitation exists
        if (order?.status === "pending") {
          const { error: syncError } = await adminClient
            .from("orders")
            .update({ status: "invitation_sent" })
            .eq("id", orderId)
          if (syncError) {
            await adminClient.from("orders").update({ status: "contacted" }).eq("id", orderId)
          }
        }

        return NextResponse.json({
          success: true,
          invitationCode: existingInvite.code,
          reused: true,
        })
      }
    }

    // Generate unique invitation code (alphanumeric only)
    const invitationCode = `INV-${nanoid(12).replace(/[^A-Za-z0-9]/g, "X").toUpperCase()}`

    const { error: inviteError } = await adminClient.from("invitations").insert({
      code: invitationCode,
      email: resolvedEmail,
      account_type: resolvedAccountType,
      order_id: orderId,
      number_of_cards: numberOfCards,
      created_by: user.id,
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    })

    if (inviteError) {
      console.error("Error creating invitation:", inviteError)
      return NextResponse.json({ error: inviteError.message || "Failed to create invitation" }, { status: 500 })
    }

    // Update order status — try 'invitation_sent', fallback to 'contacted' if older CHECK constraint exists
    const { error: orderUpdateError } = await adminClient
      .from("orders")
      .update({ status: "invitation_sent" })
      .eq("id", orderId)

    if (orderUpdateError) {
      console.warn("orders.status='invitation_sent' failed (run 015 migration):", orderUpdateError.message)
      await adminClient.from("orders").update({ status: "contacted" }).eq("id", orderId)
    }

    return NextResponse.json({
      success: true,
      invitationCode,
    })
  } catch (error) {
    console.error("Error generating invitation:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
