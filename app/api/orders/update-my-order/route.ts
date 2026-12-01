import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"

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

    const { orderId, numberOfCards, shippingAddress, submitForPrinting } = await request.json()

    if (!orderId) {
      return NextResponse.json({ error: "Order ID is required" }, { status: 400 })
    }

    const parsedCards = Math.max(1, Math.min(1000, Number(numberOfCards) || 1))
    const adminClient = createAdminClient()

    const { data: order, error: orderError } = await adminClient
      .from("orders")
      .select("*")
      .eq("id", orderId)
      .single()

    if (orderError || !order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 })
    }

    const ownsByUser = order.user_id && order.user_id === user.id
    const ownsByEmail = order.email && user.email && order.email.toLowerCase() === user.email.toLowerCase()

    if (!ownsByUser && !ownsByEmail) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    if (["shipped", "delivered", "completed"].includes(order.status)) {
      return NextResponse.json(
        { error: "This order has already been shipped or completed. Please place a new order for additional cards." },
        { status: 400 },
      )
    }

    const payload: Record<string, any> = {
      number_of_cards: parsedCards,
      updated_at: new Date().toISOString(),
    }

    if (shippingAddress !== undefined) payload.shipping_address = shippingAddress || null
    if (submitForPrinting) payload.status = "ready_to_print"

    const { error: updateErr } = await adminClient.from("orders").update(payload).eq("id", orderId)
    if (updateErr) {
      // Pre-migration fallback
      const fallback: Record<string, any> = {
        number_of_cards: parsedCards,
        updated_at: new Date().toISOString(),
      }
      if (submitForPrinting) fallback.status = "paid"
      const { error: fallbackErr } = await adminClient.from("orders").update(fallback).eq("id", orderId)
      if (fallbackErr) {
        return NextResponse.json({ error: fallbackErr.message }, { status: 500 })
      }
    }

    // If this user also has a company record, keep card_limit in sync
    if (order.order_type === "company") {
      await adminClient
        .from("companies")
        .update({ card_limit: parsedCards, updated_at: new Date().toISOString() })
        .eq("admin_user_id", user.id)
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error updating customer order:", error)
    return NextResponse.json({ error: "Failed to update order" }, { status: 500 })
  }
}
