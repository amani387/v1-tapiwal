"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { CheckCircle2, Clock, Package, Printer, Truck, Sparkles, Info } from "lucide-react"
import type { Order } from "@/lib/types"

interface OrderShipmentTrackerProps {
  order: Order | null
}

const STAGES = [
  { key: "ordered", label: "Order Placed", icon: Clock },
  { key: "configuring", label: "Setup & Config", icon: Sparkles },
  { key: "ready_to_print", label: "Ready to Print", icon: Package },
  { key: "printing", label: "Printing", icon: Printer },
  { key: "shipped", label: "Shipped", icon: Truck },
  { key: "delivered", label: "Delivered", icon: CheckCircle2 },
] as const

function getStageIndex(status?: string): number {
  switch (status) {
    case "pending":
    case "invitation_sent":
      return 0
    case "configuring":
    case "contacted":
      return 1
    case "ready_to_print":
    case "paid":
      return 2
    case "printing":
      return 3
    case "shipped":
      return 4
    case "delivered":
    case "completed":
      return 5
    default:
      return 1
  }
}

function getStatusDisplay(status?: string) {
  switch (status) {
    case "pending":
      return { label: "Pending Review", className: "border-amber-500/30 bg-amber-500/10 text-amber-600" }
    case "invitation_sent":
      return { label: "Onboarding Started", className: "border-blue-500/30 bg-blue-500/10 text-blue-600" }
    case "configuring":
    case "contacted":
      return { label: "Configuring Cards", className: "border-indigo-500/30 bg-indigo-500/10 text-indigo-600" }
    case "ready_to_print":
    case "paid":
      return { label: "Submitted for Printing", className: "border-purple-500/30 bg-purple-500/10 text-purple-600" }
    case "printing":
      return { label: "Encoding & Printing", className: "border-cyan-500/30 bg-cyan-500/10 text-cyan-600" }
    case "shipped":
      return { label: "Shipped", className: "border-sky-500/30 bg-sky-500/10 text-sky-600" }
    case "delivered":
    case "completed":
      return { label: "Delivered", className: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600" }
    case "cancelled":
      return { label: "Cancelled", className: "border-destructive/30 bg-destructive/10 text-destructive" }
    default:
      return { label: "Active", className: "border-border bg-muted text-muted-foreground" }
  }
}

export function OrderShipmentTracker({ order }: OrderShipmentTrackerProps) {
  if (!order) return null

  const activeStageIndex = getStageIndex(order.status)
  const badgeInfo = getStatusDisplay(order.status)
  const qty = order.number_of_cards || order.quantity || 1

  return (
    <Card className="border-border/60 shadow-xs">
      <CardHeader className="pb-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <CardTitle className="text-lg font-bold flex items-center gap-2">
              <Truck className="h-5 w-5 text-primary" />
              Physical Card Order &amp; Shipment Status
            </CardTitle>
            <CardDescription className="mt-1">
              Track your NFC card production and delivery. You can update digital profile details anytime.
            </CardDescription>
          </div>
          <Badge variant="outline" className={`${badgeInfo.className} w-fit font-semibold`}>
            {badgeInfo.label}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {/* Progress Stepper */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {STAGES.map((stage, idx) => {
            const Icon = stage.icon
            const isCompleted = idx <= activeStageIndex
            const isCurrent = idx === activeStageIndex
            return (
              <div
                key={stage.key}
                className={`flex items-center gap-2 rounded-xl border p-2.5 text-xs transition-colors ${
                  isCurrent
                    ? "border-primary bg-primary/10 text-primary font-semibold"
                    : isCompleted
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      : "border-border/60 bg-muted/30 text-muted-foreground"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{stage.label}</span>
              </div>
            )
          })}
        </div>

        {/* Order Metadata Grid */}
        <div className="grid gap-3 sm:grid-cols-3 rounded-xl border border-border/60 bg-muted/20 p-3.5 text-xs">
          <div>
            <p className="text-muted-foreground uppercase tracking-wider font-semibold text-[10px]">Quantity &amp; Mode</p>
            <p className="font-semibold text-foreground mt-1">
              {qty} physical card{qty > 1 ? "s" : ""}
              {order.order_type === "company" && order.card_mode && (
                <span className="text-muted-foreground font-normal">
                  {" "}
                  ({order.card_mode === "shared" ? "Same Shared Card" : "Individual Cards"})
                </span>
              )}
            </p>
          </div>

          <div>
            <p className="text-muted-foreground uppercase tracking-wider font-semibold text-[10px]">Shipping Address</p>
            <p className="font-medium text-foreground mt-1 truncate" title={order.shipping_address || "Not specified yet"}>
              {order.shipping_address || "Set in configuration below"}
            </p>
          </div>

          <div>
            <p className="text-muted-foreground uppercase tracking-wider font-semibold text-[10px]">Carrier &amp; Tracking</p>
            <p className="font-mono font-medium text-foreground mt-1 truncate">
              {order.tracking_number
                ? `${order.carrier ? order.carrier + " • " : ""}${order.tracking_number}`
                : "Assigned once shipped"}
            </p>
          </div>
        </div>

        {/* Always Editable Notice */}
        <div className="flex items-start gap-2.5 rounded-lg bg-primary/5 border border-primary/15 px-3.5 py-2.5 text-xs text-muted-foreground">
          <Info className="h-4 w-4 shrink-0 text-primary mt-0.5" />
          <span>
            Every NFC card points to your live Tapiwal link — even after your cards are printed and shipped, you can log in anytime to edit names, phone numbers, job titles, or social links.
          </span>
        </div>
      </CardContent>
    </Card>
  )
}
