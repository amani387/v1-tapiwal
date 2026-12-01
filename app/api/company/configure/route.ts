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

    const body = await request.json()
    const { companyId, cardMode, cardLimit, shippingAddress, submitForPrinting, companyName, website, phone } = body

    if (!companyId) {
      return NextResponse.json({ error: "Company ID is required" }, { status: 400 })
    }

    if (cardMode && !["shared", "individual"].includes(cardMode)) {
      return NextResponse.json({ error: "Invalid card mode" }, { status: 400 })
    }

    const parsedLimit = Math.max(1, Math.min(1000, Number(cardLimit) || 1))
    const adminClient = createAdminClient()

    const { data: company, error: companyError } = await adminClient
      .from("companies")
      .select("*")
      .eq("id", companyId)
      .single()

    if (companyError || !company || company.admin_user_id !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Update company record (gracefully handle pre-migration schema)
    const companyUpdate: Record<string, any> = {
      updated_at: new Date().toISOString(),
    }
    if (companyName) companyUpdate.name = String(companyName).trim()
    if (website !== undefined) companyUpdate.website = website || null
    if (phone !== undefined) companyUpdate.phone = phone || null
    if (shippingAddress !== undefined) companyUpdate.address = shippingAddress || null
    if (cardMode) companyUpdate.card_mode = cardMode
    if (cardLimit !== undefined) companyUpdate.card_limit = parsedLimit
    if (submitForPrinting) companyUpdate.configuration_submitted = true

    const { error: updateErr } = await adminClient
      .from("companies")
      .update(companyUpdate)
      .eq("id", companyId)

    if (updateErr) {
      // Fallback if 015 migration columns (card_mode, card_limit, configuration_submitted) aren't added yet
      const baseUpdate: Record<string, any> = {
        updated_at: new Date().toISOString(),
      }
      if (companyName) baseUpdate.name = String(companyName).trim()
      if (website !== undefined) baseUpdate.website = website || null
      if (phone !== undefined) baseUpdate.phone = phone || null
      if (shippingAddress !== undefined) baseUpdate.address = shippingAddress || null

      const { error: baseErr } = await adminClient.from("companies").update(baseUpdate).eq("id", companyId)
      if (baseErr) {
        return NextResponse.json({ error: baseErr.message }, { status: 500 })
      }
    }

    // Sync user's company display name if updated
    if (companyName) {
      await adminClient.from("users").update({ company: String(companyName).trim() }).eq("id", user.id)
    }

    // Find and update linked order
    let linkedOrderId = company.order_id
    if (!linkedOrderId) {
      const { data: matchedOrder } = await adminClient
        .from("orders")
        .select("id")
        .eq("order_type", "company")
        .ilike("email", user.email || "")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle()
      linkedOrderId = matchedOrder?.id || null
    }

    if (linkedOrderId) {
      const orderPayload: Record<string, any> = {
        number_of_cards: parsedLimit,
        updated_at: new Date().toISOString(),
      }
      if (cardMode) orderPayload.card_mode = cardMode
      if (shippingAddress !== undefined) orderPayload.shipping_address = shippingAddress || null
      if (submitForPrinting) orderPayload.status = "ready_to_print"

      const { error: ordErr } = await adminClient.from("orders").update(orderPayload).eq("id", linkedOrderId)
      if (ordErr) {
        // Pre-migration fallback
        const fallbackOrderPayload: Record<string, any> = {
          number_of_cards: parsedLimit,
          updated_at: new Date().toISOString(),
        }
        if (submitForPrinting) fallbackOrderPayload.status = "paid"
        await adminClient.from("orders").update(fallbackOrderPayload).eq("id", linkedOrderId)
      }
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error configuring company:", error)
    return NextResponse.json({ error: "Failed to save company configuration" }, { status: 500 })
  }
}
