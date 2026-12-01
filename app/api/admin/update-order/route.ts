import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { isPlatformAdmin } from "@/lib/auth-helpers"

const ALLOWED_STATUSES = [
  "pending",
  "invitation_sent",
  "contacted",
  "paid",
  "configuring",
  "ready_to_print",
  "printing",
  "shipped",
  "delivered",
  "completed",
  "cancelled",
]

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

    const body = await request.json()
    const { orderId, status, carrier, trackingNumber, numberOfCards } = body

    if (!orderId) {
      return NextResponse.json({ error: "Order ID is required" }, { status: 400 })
    }

    if (status && !ALLOWED_STATUSES.includes(status)) {
      return NextResponse.json({ error: "Invalid order status" }, { status: 400 })
    }

    const updatePayload: Record<string, any> = {
      updated_at: new Date().toISOString(),
    }

    if (status) updatePayload.status = status
    if (carrier !== undefined) updatePayload.carrier = carrier || null
    if (trackingNumber !== undefined) updatePayload.tracking_number = trackingNumber || null
    if (numberOfCards !== undefined && Number(numberOfCards) > 0) {
      updatePayload.number_of_cards = Number(numberOfCards)
    }
    if (status === "shipped") {
      updatePayload.shipped_at = new Date().toISOString()
    }
    if (status === "delivered" || status === "completed") {
      updatePayload.delivered_at = new Date().toISOString()
    }

    const { error: updateError } = await adminClient
      .from("orders")
      .update(updatePayload)
      .eq("id", orderId)

    if (updateError) {
      // Fallback if 015 migration hasn't added shipment columns or expanded status check yet
      const fallbackStatus =
        status && ["pending", "contacted", "paid", "completed", "cancelled"].includes(status)
          ? status
          : status === "delivered"
            ? "completed"
            : "paid"

      const { error: fallbackError } = await adminClient
        .from("orders")
        .update({
          status: fallbackStatus,
          ...(numberOfCards ? { number_of_cards: Number(numberOfCards) } : {}),
          updated_at: new Date().toISOString(),
        })
        .eq("id", orderId)

      if (fallbackError) {
        return NextResponse.json({ error: fallbackError.message }, { status: 500 })
      }

      return NextResponse.json({
        success: true,
        warning:
          "Updated core status. Run scripts/015_production_workflow_upgrades.sql in Supabase to enable full shipment tracking columns.",
      })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error updating order:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
