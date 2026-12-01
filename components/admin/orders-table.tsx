"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Search,
  Send,
  Copy,
  Check,
  Mail,
  Phone,
  Building2,
  User,
  UtensilsCrossed,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Truck,
  RefreshCw,
  Loader2,
} from "lucide-react"
import type { Order, OrderStatus } from "@/lib/types"
import { useRouter } from "next/navigation"

interface OrdersTableProps {
  orders: Order[]
}

const ORDER_STATUS_OPTIONS: { value: OrderStatus; label: string }[] = [
  { value: "pending", label: "Pending" },
  { value: "invitation_sent", label: "Invitation Sent" },
  { value: "configuring", label: "Configuring Cards" },
  { value: "ready_to_print", label: "Ready to Print" },
  { value: "printing", label: "Printing / Encoding" },
  { value: "shipped", label: "Shipped" },
  { value: "delivered", label: "Delivered" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
]

export function OrdersTable({ orders }: OrdersTableProps) {
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null)
  const [invitationLink, setInvitationLink] = useState("")
  const [copied, setCopied] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  // Fulfillment / shipment modal state
  const [editingOrder, setEditingOrder] = useState<Order | null>(null)
  const [fulfillmentStatus, setFulfillmentStatus] = useState<OrderStatus>("pending")
  const [carrier, setCarrier] = useState("")
  const [trackingNumber, setTrackingNumber] = useState("")
  const [isSavingFulfillment, setIsSavingFulfillment] = useState(false)

  const router = useRouter()

  const handleSearchChange = (val: string) => {
    setSearchQuery(val)
    setCurrentPage(1)
  }

  const handleStatusChange = (status: string) => {
    setStatusFilter(status)
    setCurrentPage(1)
  }

  const isInProduction = (status: string) =>
    ["contacted", "paid", "configuring", "ready_to_print", "printing"].includes(status)

  const isCompletedOrDelivered = (status: string) =>
    ["delivered", "completed"].includes(status)

  const filteredOrders = orders.filter((order) => {
    const matchesSearch =
      order.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      order.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      order.company_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      order.tracking_number?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      order.id?.toLowerCase().includes(searchQuery.toLowerCase())

    const matchesStatus =
      statusFilter === "all" ||
      order.status === statusFilter ||
      (statusFilter === "in_production" && isInProduction(order.status)) ||
      (statusFilter === "completed" && isCompletedOrDelivered(order.status))

    return matchesSearch && matchesStatus
  })

  const totalPages = Math.ceil(filteredOrders.length / pageSize) || 1
  const validCurrentPage = Math.min(currentPage, totalPages)
  const startIndex = (validCurrentPage - 1) * pageSize
  const paginatedOrders = filteredOrders.slice(startIndex, startIndex + pageSize)

  const handleGenerateInvitation = async (order: Order, regenerate = false) => {
    if (!regenerate && order.latest_invitation && !order.latest_invitation.used) {
      const isExpired = new Date(order.latest_invitation.expires_at) < new Date()
      if (!isExpired) {
        setSelectedOrder(order)
        setInvitationLink(`${window.location.origin}/auth/sign-up?invite=${order.latest_invitation.code}`)
        return
      }
    }

    setIsGenerating(true)
    setSelectedOrder(order)

    try {
      const response = await fetch("/api/admin/generate-invitation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: order.id,
          email: order.email,
          accountType: order.order_type,
          regenerate,
        }),
      })

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Failed to generate invitation")
      }

      const link = `${window.location.origin}/auth/sign-up?invite=${data.invitationCode}`
      setInvitationLink(link)
      router.refresh()
    } catch (error) {
      console.error("Error generating invitation:", error)
      alert(error instanceof Error ? error.message : "Failed to generate invitation")
      setSelectedOrder(null)
    } finally {
      setIsGenerating(false)
    }
  }

  const openFulfillmentModal = (order: Order) => {
    setEditingOrder(order)
    setFulfillmentStatus(order.status)
    setCarrier(order.carrier || "")
    setTrackingNumber(order.tracking_number || "")
  }

  const handleSaveFulfillment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingOrder) return
    setIsSavingFulfillment(true)

    try {
      const response = await fetch("/api/admin/update-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: editingOrder.id,
          status: fulfillmentStatus,
          carrier,
          trackingNumber,
        }),
      })

      const data = await response.json()
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Failed to update order fulfillment")
      }

      if (data.warning) {
        alert(data.warning)
      }

      setEditingOrder(null)
      router.refresh()
    } catch (error) {
      alert(error instanceof Error ? error.message : "Failed to update order")
    } finally {
      setIsSavingFulfillment(false)
    }
  }

  const handleCopyLink = () => {
    if (typeof navigator !== "undefined" && invitationLink) {
      navigator.clipboard.writeText(invitationLink)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const handleCloseDialog = () => {
    setSelectedOrder(null)
    setInvitationLink("")
    setCopied(false)
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return (
          <Badge variant="outline" className="border-amber-500/30 bg-amber-500/10 text-amber-600">
            Pending
          </Badge>
        )
      case "invitation_sent":
        return (
          <Badge variant="outline" className="border-blue-500/30 bg-blue-500/10 text-blue-600">
            Invitation Sent
          </Badge>
        )
      case "configuring":
      case "contacted":
      case "paid":
        return (
          <Badge variant="outline" className="border-indigo-500/30 bg-indigo-500/10 text-indigo-600">
            Configuring
          </Badge>
        )
      case "ready_to_print":
        return (
          <Badge variant="outline" className="border-purple-500/30 bg-purple-500/10 text-purple-600">
            Ready to Print
          </Badge>
        )
      case "printing":
        return (
          <Badge variant="outline" className="border-cyan-500/30 bg-cyan-500/10 text-cyan-600">
            Printing
          </Badge>
        )
      case "shipped":
        return (
          <Badge variant="outline" className="border-sky-500/30 bg-sky-500/10 text-sky-600">
            Shipped
          </Badge>
        )
      case "delivered":
      case "completed":
        return (
          <Badge variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-emerald-600">
            {status === "delivered" ? "Delivered" : "Completed"}
          </Badge>
        )
      case "cancelled":
        return <Badge variant="destructive">Cancelled</Badge>
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  const pendingCount = orders.filter((o) => o.status === "pending").length
  const invitedCount = orders.filter((o) => o.status === "invitation_sent").length
  const productionCount = orders.filter((o) => isInProduction(o.status)).length
  const shippedCount = orders.filter((o) => o.status === "shipped").length
  const completedCount = orders.filter((o) => isCompletedOrDelivered(o.status)).length

  return (
    <div className="space-y-4">
      {/* Search and Filters Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex items-center gap-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search customer, email, company, tracking..."
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="pl-9 h-9 text-sm bg-background"
            />
          </div>
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value))
              setCurrentPage(1)
            }}
            aria-label="Orders per page"
            className="h-9 rounded-md border border-input bg-background px-2.5 py-1 text-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value={5}>5 / page</option>
            <option value={10}>10 / page</option>
            <option value={25}>25 / page</option>
            <option value={50}>50 / page</option>
          </select>
        </div>

        {/* Status Filter Buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
          <Button
            variant={statusFilter === "all" ? "default" : "outline"}
            size="sm"
            onClick={() => handleStatusChange("all")}
            className="h-8 text-xs font-medium shrink-0"
          >
            All ({orders.length})
          </Button>
          <Button
            variant={statusFilter === "pending" ? "default" : "outline"}
            size="sm"
            onClick={() => handleStatusChange("pending")}
            className="h-8 text-xs font-medium shrink-0"
          >
            Pending ({pendingCount})
          </Button>
          <Button
            variant={statusFilter === "invitation_sent" ? "default" : "outline"}
            size="sm"
            onClick={() => handleStatusChange("invitation_sent")}
            className="h-8 text-xs font-medium shrink-0"
          >
            Invited ({invitedCount})
          </Button>
          <Button
            variant={statusFilter === "in_production" ? "default" : "outline"}
            size="sm"
            onClick={() => handleStatusChange("in_production")}
            className="h-8 text-xs font-medium shrink-0"
          >
            In Production ({productionCount})
          </Button>
          <Button
            variant={statusFilter === "shipped" ? "default" : "outline"}
            size="sm"
            onClick={() => handleStatusChange("shipped")}
            className="h-8 text-xs font-medium shrink-0"
          >
            Shipped ({shippedCount})
          </Button>
          <Button
            variant={statusFilter === "completed" ? "default" : "outline"}
            size="sm"
            onClick={() => handleStatusChange("completed")}
            className="h-8 text-xs font-medium shrink-0"
          >
            Completed ({completedCount})
          </Button>
        </div>
      </div>

      {/* Scrollable Container with horizontal table wrapper */}
      <div className="rounded-xl border border-border/60 bg-card overflow-x-auto shadow-xs">
        <div className="min-w-[880px]">
          <Table>
            <TableHeader className="bg-muted/40">
              <TableRow>
                <TableHead className="font-semibold">Customer</TableHead>
                <TableHead className="font-semibold">Contact</TableHead>
                <TableHead className="font-semibold">Type &amp; Mode</TableHead>
                <TableHead className="font-semibold">Quantity</TableHead>
                <TableHead className="font-semibold">Status</TableHead>
                <TableHead className="font-semibold">Date</TableHead>
                <TableHead className="text-right font-semibold">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedOrders.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-28 text-center text-muted-foreground">
                    No orders match your filter criteria.
                  </TableCell>
                </TableRow>
              ) : (
                paginatedOrders.map((order) => {
                  const hasActiveInvite =
                    order.latest_invitation &&
                    !order.latest_invitation.used &&
                    new Date(order.latest_invitation.expires_at) > new Date()

                  return (
                    <TableRow key={order.id} className="hover:bg-muted/30 transition-colors">
                      <TableCell>
                        <div>
                          <div className="font-medium text-foreground">{order.full_name}</div>
                          {order.company_name && (
                            <div className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                              <Building2 className="h-3 w-3" />
                              {order.company_name}
                            </div>
                          )}
                          {order.tracking_number && (
                            <div className="text-[11px] text-sky-600 font-mono mt-0.5">
                              {order.carrier ? `${order.carrier}: ` : "Track: "}
                              {order.tracking_number}
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1 text-xs text-muted-foreground">
                          <div className="flex items-center gap-1.5">
                            <Mail className="h-3 w-3" />
                            <span>{order.email}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Phone className="h-3 w-3" />
                            <span>{order.phone}</span>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground capitalize">
                            {order.order_type === "company" ? (
                              <Building2 className="h-3 w-3" />
                            ) : order.order_type === "hotel" ? (
                              <UtensilsCrossed className="h-3 w-3" />
                            ) : (
                              <User className="h-3 w-3" />
                            )}
                            {order.order_type}
                          </span>
                          {order.order_type === "company" && order.card_mode && (
                            <div>
                              <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                                {order.card_mode === "shared" ? "Shared Card" : "Individual Cards"}
                              </Badge>
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {(order.number_of_cards || order.quantity || 1)} card
                        {(order.number_of_cards || order.quantity || 1) > 1 ? "s" : ""}
                      </TableCell>
                      <TableCell>{getStatusBadge(order.status)}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {new Date(order.created_at).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {order.status === "pending" && !hasActiveInvite && (
                            <Button
                              size="sm"
                              onClick={() => handleGenerateInvitation(order)}
                              disabled={isGenerating}
                              className="h-8 text-xs font-semibold gap-1.5"
                            >
                              <Send className="h-3.5 w-3.5" />
                              Generate Invite
                            </Button>
                          )}
                          {(order.status === "invitation_sent" || hasActiveInvite) && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleGenerateInvitation(order, false)}
                              disabled={isGenerating}
                              className="h-8 text-xs gap-1.5"
                            >
                              <Copy className="h-3.5 w-3.5" />
                              Copy Invite Link
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openFulfillmentModal(order)}
                            className="h-8 text-xs gap-1.5"
                          >
                            <Truck className="h-3.5 w-3.5" />
                            Fulfillment
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Pagination & Summary Footer */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 text-xs text-muted-foreground">
        <div>
          Showing{" "}
          <strong className="text-foreground">
            {filteredOrders.length === 0 ? 0 : startIndex + 1}
          </strong>{" "}
          to{" "}
          <strong className="text-foreground">
            {Math.min(startIndex + pageSize, filteredOrders.length)}
          </strong>{" "}
          of <strong className="text-foreground">{filteredOrders.length}</strong> orders
        </div>

        {totalPages > 1 && (
          <div className="flex items-center gap-1.5">
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => setCurrentPage(1)}
              disabled={validCurrentPage === 1}
              aria-label="First page"
            >
              <ChevronsLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={validCurrentPage === 1}
              aria-label="Previous page"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>

            <span className="px-2 font-medium text-foreground">
              Page {validCurrentPage} of {totalPages}
            </span>

            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={validCurrentPage === totalPages}
              aria-label="Next page"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => setCurrentPage(totalPages)}
              disabled={validCurrentPage === totalPages}
              aria-label="Last page"
            >
              <ChevronsRight className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>

      {/* Invitation Generation Modal */}
      <Dialog open={!!selectedOrder} onOpenChange={handleCloseDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Onboarding Invitation Link</DialogTitle>
            <DialogDescription>
              Share this unique onboarding link with{" "}
              <span className="font-semibold text-foreground">{selectedOrder?.full_name}</span> ({selectedOrder?.email}).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Direct Sign-Up &amp; Activation Link
              </label>
              <div className="flex items-center gap-2">
                <Input
                  value={isGenerating ? "Generating..." : invitationLink}
                  readOnly
                  className="font-mono text-xs bg-muted"
                />
                <Button size="icon" onClick={handleCopyLink} disabled={!invitationLink || isGenerating} className="shrink-0">
                  {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
            </div>
            <div className="rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground space-y-1">
              <p>
                • Account type: <strong className="text-foreground capitalize">{selectedOrder?.order_type}</strong>
              </p>
              <p>
                • Ordered cards: <strong className="text-foreground">{selectedOrder?.number_of_cards || 1}</strong>
              </p>
              <p>• Account level is locked automatically so the customer only sees their ordered tier.</p>
            </div>
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            {selectedOrder && (
              <Button
                type="button"
                variant="outline"
                onClick={() => handleGenerateInvitation(selectedOrder, true)}
                disabled={isGenerating}
                className="gap-1.5"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Regenerate Code
              </Button>
            )}
            <Button variant="default" onClick={handleCloseDialog} className="sm:ml-auto">
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Fulfillment & Shipment Tracking Modal */}
      <Dialog open={!!editingOrder} onOpenChange={(open) => !open && setEditingOrder(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Update Fulfillment &amp; Shipment</DialogTitle>
            <DialogDescription>
              Update printing or delivery tracking for{" "}
              <strong className="text-foreground">{editingOrder?.company_name || editingOrder?.full_name}</strong>.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveFulfillment} className="space-y-4 py-2">
            <div className="grid gap-2">
              <Label htmlFor="fulfillmentStatus">Order / Shipment Status</Label>
              <select
                id="fulfillmentStatus"
                value={fulfillmentStatus}
                onChange={(e) => setFulfillmentStatus(e.target.value as OrderStatus)}
                className="h-10 rounded-md border border-input bg-background px-3 py-1.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {ORDER_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="carrier">Shipping Carrier (Optional)</Label>
              <Input
                id="carrier"
                placeholder="DHL, FedEx, Local Courier..."
                value={carrier}
                onChange={(e) => setCarrier(e.target.value)}
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="trackingNumber">Tracking Number (Optional)</Label>
              <Input
                id="trackingNumber"
                placeholder="TRK-123456789"
                value={trackingNumber}
                onChange={(e) => setTrackingNumber(e.target.value)}
              />
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setEditingOrder(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSavingFulfillment} className="gap-2">
                {isSavingFulfillment && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Status
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
