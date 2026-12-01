"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { CheckCircle2, Clock, Package, Printer, Truck, Sparkles, Info, Save, Send, Loader2 } from "lucide-react"
import type { Order } from "@/lib/types"

interface OrderShipmentTrackerProps {
  order: Order | null
  editable?: boolean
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

export function OrderShipmentTracker({ order, editable = false }: OrderShipmentTrackerProps) {
  const router = useRouter()
  const [cardsCount, setCardsCount] = useState<number>(order?.number_of_cards || order?.quantity || 1)
  const [shippingAddr, setShippingAddr] = useState<string>(order?.shipping_address || "")
  const [isSaving, setIsSaving] = useState(false)
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null)

  if (!order) return null

  const activeStageIndex = getStageIndex(order.status)
  const badgeInfo = getStatusDisplay(order.status)
  const qty = order.number_of_cards || order.quantity || 1
  const isLockedForShipment = ["shipped", "delivered", "completed", "cancelled"].includes(order.status)

  const handleSaveOrder = async (submitForPrinting: boolean) => {
    setIsSaving(true)
    setFeedback(null)
    try {
      const response = await fetch("/api/orders/update-my-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: order.id,
          numberOfCards: cardsCount,
          shippingAddress: shippingAddr,
          submitForPrinting,
        }),
      })
      const data = await response.json()
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Failed to update order")
      }
      setFeedback({
        type: "success",
        text: submitForPrinting
          ? "Saved and submitted for NFC printing & shipment!"
          : "Order card count & shipping details updated.",
      })
      router.refresh()
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to update order",
      })
    } finally {
      setIsSaving(false)
    }
  }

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
              {order.shipping_address || "Not specified yet"}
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

        {/* Editable Card Count & Shipping Address for Individual / Hotel */}
        {editable && !isLockedForShipment && (
          <div className="rounded-xl border border-border/60 bg-background p-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="grid gap-1.5">
                <Label htmlFor="orderCardsCount" className="text-xs font-semibold">
                  Physical Cards Needed
                </Label>
                <Input
                  id="orderCardsCount"
                  type="number"
                  min={1}
                  max={1000}
                  value={cardsCount}
                  onChange={(e) => setCardsCount(Math.max(1, Number(e.target.value) || 1))}
                  className="h-9"
                />
                <p className="text-[11px] text-muted-foreground">
                  Need 6 copies of this card? Just set 6.
                </p>
              </div>
              <div className="grid gap-1.5 sm:col-span-2">
                <Label htmlFor="orderShippingAddress" className="text-xs font-semibold">
                  Delivery / Shipping Address
                </Label>
                <Input
                  id="orderShippingAddress"
                  placeholder="Street, Building, City, Country"
                  value={shippingAddr}
                  onChange={(e) => setShippingAddr(e.target.value)}
                  className="h-9"
                />
              </div>
            </div>

            {feedback && (
              <div
                className={`rounded-lg p-2.5 text-xs font-medium ${
                  feedback.type === "success"
                    ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20"
                    : "bg-destructive/10 text-destructive border border-destructive/20"
                }`}
              >
                {feedback.text}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleSaveOrder(false)}
                disabled={isSaving}
                className="gap-1.5"
              >
                {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                Save Quantity &amp; Address
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => handleSaveOrder(true)}
                disabled={isSaving}
                className="gap-1.5"
              >
                {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                Submit for Printing &amp; Shipment
              </Button>
            </div>
          </div>
        )}

        {/* Always Editable Notice */}
        <div className="flex items-start gap-2.5 rounded-lg bg-primary/5 border border-primary/15 px-3.5 py-2.5 text-xs text-muted-foreground">
          <Info className="h-4 w-4 shrink-0 text-primary mt-0.5" />
          <span>
            Every NFC card points to your live Tapiwal link — even after your cards are printed and shipped, you can log in anytime to edit your details.
          </span>
        </div>
      </CardContent>
    </Card>
  )
}
