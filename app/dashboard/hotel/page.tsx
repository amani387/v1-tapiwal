import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { DashboardHeader } from "@/components/dashboard/dashboard-header"
import { HotelDashboardManager } from "@/components/dashboard/hotel-dashboard-manager"

export default async function HotelDashboardPage() {
  const supabase = await createClient()

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    redirect("/auth/login")
  }

  const { data: profile } = await supabase.from("users").select("*").eq("id", user.id).single()

  if (profile?.account_type !== "hotel") {
    redirect("/dashboard")
  }

  const adminClient = createAdminClient()

  let { data: hotelMenu } = await adminClient
    .from("hotel_menus")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle()

  if (!hotelMenu) {
    const { data: createdMenu } = await adminClient
      .from("hotel_menus")
      .insert({
        user_id: user.id,
        hotel_name: profile.company || `${profile.full_name || "Hotel"}'s Menu`,
        description: "Welcome to our digital hospitality menu.",
        is_active: true,
      })
      .select("*")
      .maybeSingle()
    hotelMenu = createdMenu
  }

  const { data: categories } = await adminClient
    .from("menu_categories")
    .select("*")
    .eq("menu_id", hotelMenu?.id || "")
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: true })

  const categoryIds = (categories || []).map((c) => c.id)
  const { data: menuItems } =
    categoryIds.length > 0
      ? await adminClient
          .from("menu_items")
          .select("*")
          .in("category_id", categoryIds)
          .order("display_order", { ascending: true })
          .order("created_at", { ascending: false })
      : { data: [] }

  const { data: matchedOrders } = await adminClient
    .from("orders")
    .select("*")
    .ilike("email", user.email || profile?.email || "")
    .order("created_at", { ascending: false })
    .limit(1)
  const latestOrder = matchedOrders && matchedOrders.length > 0 ? matchedOrders[0] : null

  return (
    <div className="flex min-h-screen flex-col bg-muted/20">
      <DashboardHeader user={profile} />

      <main className="flex-1 pb-16">
        <div className="container py-8 sm:py-10">
          <HotelDashboardManager
            profile={profile}
            hotelMenu={hotelMenu}
            categories={categories || []}
            menuItems={menuItems || []}
            latestOrder={latestOrder}
            initialTab="items"
          />
        </div>
      </main>
    </div>
  )
}
