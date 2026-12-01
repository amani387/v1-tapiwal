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

    const { categoryId, name, description, price, imageUrl, isAvailable } = await request.json()

    if (!categoryId || !name || price === undefined || price === "") {
      return NextResponse.json({ error: "Category, item name, and price are required" }, { status: 400 })
    }

    const parsedPrice = Number(price)
    if (isNaN(parsedPrice) || parsedPrice < 0) {
      return NextResponse.json({ error: "Price must be a valid non-negative number" }, { status: 400 })
    }

    const adminClient = createAdminClient()

    const { data: category } = await adminClient
      .from("menu_categories")
      .select("id, hotel_menus!inner(user_id)")
      .eq("id", categoryId)
      .single()

    if (!category || (category.hotel_menus as any)?.user_id !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { data: item, error: insertErr } = await adminClient
      .from("menu_items")
      .insert({
        category_id: categoryId,
        name: String(name).trim(),
        description: description ? String(description).trim() : null,
        price: parsedPrice,
        image_url: imageUrl ? String(imageUrl).trim() : null,
        is_available: isAvailable !== undefined ? Boolean(isAvailable) : true,
      })
      .select("*")
      .single()

    if (insertErr) {
      return NextResponse.json({ error: insertErr.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, item })
  } catch (error) {
    console.error("Error creating menu item:", error)
    return NextResponse.json({ error: "Failed to create menu item" }, { status: 500 })
  }
}
