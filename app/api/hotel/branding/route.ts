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

    const adminClient = createAdminClient()
    const { data: profile } = await adminClient
      .from("users")
      .select("account_type")
      .eq("id", user.id)
      .single()

    if (profile?.account_type !== "hotel") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { hotelName, description, logoUrl, phone, location, website } = await request.json()

    if (!hotelName || !String(hotelName).trim()) {
      return NextResponse.json({ error: "Hotel name is required" }, { status: 400 })
    }

    const { data: existingMenu } = await adminClient
      .from("hotel_menus")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle()

    if (existingMenu) {
      const { error: updateErr } = await adminClient
        .from("hotel_menus")
        .update({
          hotel_name: String(hotelName).trim(),
          description: description ? String(description).trim() : null,
          logo_url: logoUrl ? String(logoUrl).trim() : null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existingMenu.id)

      if (updateErr) {
        return NextResponse.json({ error: updateErr.message }, { status: 500 })
      }
    } else {
      const { error: insertErr } = await adminClient.from("hotel_menus").insert({
        user_id: user.id,
        hotel_name: String(hotelName).trim(),
        description: description ? String(description).trim() : null,
        logo_url: logoUrl ? String(logoUrl).trim() : null,
        is_active: true,
      })

      if (insertErr) {
        return NextResponse.json({ error: insertErr.message }, { status: 500 })
      }
    }

    // Sync contact details onto users table for the public hotel hero
    const userUpdates: Record<string, any> = {
      updated_at: new Date().toISOString(),
    }
    if (phone !== undefined) userUpdates.phone = phone ? String(phone).trim() : null
    if (location !== undefined) userUpdates.location = location ? String(location).trim() : null
    if (website !== undefined) userUpdates.website = website ? String(website).trim() : null

    await adminClient.from("users").update(userUpdates).eq("id", user.id)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error updating hotel branding:", error)
    return NextResponse.json({ error: "Failed to save hotel branding" }, { status: 500 })
  }
}
