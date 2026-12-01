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
      .select("account_type, full_name")
      .eq("id", user.id)
      .single()

    if (profile?.account_type !== "hotel") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { name, description, displayOrder } = await request.json()

    if (!name || !String(name).trim()) {
      return NextResponse.json({ error: "Category name is required" }, { status: 400 })
    }

    // Ensure hotel_menu exists
    let { data: hotelMenu } = await adminClient
      .from("hotel_menus")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle()

    if (!hotelMenu) {
      const { data: createdMenu, error: menuErr } = await adminClient
        .from("hotel_menus")
        .insert({
          user_id: user.id,
          hotel_name: `${profile.full_name || "Hotel"} Menu`,
          description: "Digital hospitality menu",
          is_active: true,
        })
        .select("id")
        .single()

      if (menuErr || !createdMenu) {
        return NextResponse.json({ error: menuErr?.message || "Failed to create hotel menu" }, { status: 500 })
      }
      hotelMenu = createdMenu
    }

    const { data: category, error: insertErr } = await adminClient
      .from("menu_categories")
      .insert({
        menu_id: hotelMenu.id,
        name: String(name).trim(),
        description: description ? String(description).trim() : null,
        display_order: Number(displayOrder) || 0,
        is_active: true,
      })
      .select("*")
      .single()

    if (insertErr) {
      return NextResponse.json({ error: insertErr.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, category })
  } catch (error) {
    console.error("Error creating category:", error)
    return NextResponse.json({ error: "Failed to create category" }, { status: 500 })
  }
}
