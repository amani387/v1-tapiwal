import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { isPlatformAdmin, getDefaultHomeRoute } from "@/lib/auth-helpers"
import { DashboardHeader } from "@/components/dashboard/dashboard-header"
import { OrdersTable } from "@/components/admin/orders-table"
import type { Order } from "@/lib/types"

export default async function AdminOrdersPage() {
  const supabase = await createClient()

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    redirect("/auth/login")
  }

  const { data: profile } = await supabase.from("users").select("*").eq("id", user.id).single()

  // Only allow platform staff (admin / super_admin), never business customers
  if (!isPlatformAdmin(profile)) {
    redirect(getDefaultHomeRoute(profile))
  }

  const adminClient = createAdminClient()

  // Fetch all orders and linked invitations
  const [{ data: orders }, { data: invitations }] = await Promise.all([
    adminClient.from("orders").select("*").order("created_at", { ascending: false }),
    adminClient.from("invitations").select("id, code, order_id, used, expires_at, created_at").order("created_at", { ascending: false }),
  ])

  const inviteByOrderId = new Map<string, any>()
  for (const inv of invitations || []) {
    if (inv.order_id && !inviteByOrderId.has(inv.order_id)) {
      inviteByOrderId.set(inv.order_id, inv)
    }
  }

  const enrichedOrders: Order[] = (orders || []).map((order: any) => {
    const latestInvite = inviteByOrderId.get(order.id) || null
    let effectiveStatus = order.status
    if (order.status === "pending" && latestInvite) {
      effectiveStatus = latestInvite.used ? "configuring" : "invitation_sent"
    }
    return {
      ...order,
      status: effectiveStatus,
      latest_invitation: latestInvite
        ? {
            id: latestInvite.id,
            code: latestInvite.code,
            used: latestInvite.used,
            expires_at: latestInvite.expires_at,
          }
        : null,
    }
  })

  return (
    <div className="flex min-h-screen flex-col bg-muted/20">
      <DashboardHeader user={profile} />

      <main className="flex-1 pb-16">
        <div className="container py-8 sm:py-10">
          <div className="mb-8">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Order & Shipment Management</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Generate onboarding invitations, monitor card configurations, and update printing &amp; shipment tracking.
            </p>
          </div>

          <OrdersTable orders={enrichedOrders} />
        </div>
      </main>
    </div>
  )
}
