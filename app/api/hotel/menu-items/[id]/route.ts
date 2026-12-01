import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const adminClient = createAdminClient()

    const { data: item } = await adminClient
      .from("menu_items")
      .select("*, menu_categories!inner(menu_id, hotel_menus!inner(user_id))")
      .eq("id", id)
      .single()

    const ownerUserId = (item?.menu_categories as any)?.hotel_menus?.user_id
    if (!item || ownerUserId !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const updates: Record<string, any> = {
      updated_at: new Date().toISOString(),
    }

    if (body.name !== undefined) updates.name = String(body.name).trim()
    if (body.description !== undefined) updates.description = body.description ? String(body.description).trim() : null
    if (body.imageUrl !== undefined) updates.image_url = body.imageUrl ? String(body.imageUrl).trim() : null
    if (body.isAvailable !== undefined) updates.is_available = Boolean(body.isAvailable)
    if (body.price !== undefined) {
      const parsedPrice = Number(body.price)
      if (isNaN(parsedPrice) || parsedPrice < 0) {
        return NextResponse.json({ error: "Price must be a valid non-negative number" }, { status: 400 })
      }
      updates.price = parsedPrice
    }
    if (body.categoryId !== undefined && body.categoryId !== item.category_id) {
      const { data: targetCat } = await adminClient
        .from("menu_categories")
        .select("id, hotel_menus!inner(user_id)")
        .eq("id", body.categoryId)
        .single()
      if (!targetCat || (targetCat.hotel_menus as any)?.user_id !== user.id) {
        return NextResponse.json({ error: "Invalid target category" }, { status: 403 })
      }
      updates.category_id = body.categoryId
    }

    const { data: updated, error: updateErr } = await adminClient
      .from("menu_items")
      .update(updates)
      .eq("id", id)
      .select("*")
      .single()

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, item: updated })
  } catch (error) {
    console.error("Error updating menu item:", error)
    return NextResponse.json({ error: "Failed to update menu item" }, { status: 500 })
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const adminClient = createAdminClient()

    const { data: item } = await adminClient
      .from("menu_items")
      .select("id, menu_categories!inner(hotel_menus!inner(user_id))")
      .eq("id", id)
      .single()

    const ownerUserId = (item?.menu_categories as any)?.hotel_menus?.user_id
    if (!item || ownerUserId !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { error: deleteErr } = await adminClient.from("menu_items").delete().eq("id", id)

    if (deleteErr) {
      return NextResponse.json({ error: deleteErr.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting menu item:", error)
    return NextResponse.json({ error: "Failed to delete menu item" }, { status: 500 })
  }
}
