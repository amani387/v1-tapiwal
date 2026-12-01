"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Plus,
  Search,
  MoreVertical,
  ExternalLink,
  Copy,
  Check,
  UserX,
  UserCheck,
  Trash2,
  Building2,
  Users,
  CreditCard,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Loader2,
  Pencil,
  Layers,
  Send,
  Save,
} from "lucide-react"
import Link from "next/link"
import type { Company, CompanyCardMode, Employee, Order, User } from "@/lib/types"
import { useRouter } from "next/navigation"
import { OrderShipmentTracker } from "./order-shipment-tracker"

interface CompanyTeamManagerProps {
  company: Company
  employees: Employee[]
  companyProfile?: User | null
  latestOrder?: Order | null
}

export function CompanyTeamManager({
  company,
  employees,
  companyProfile,
  latestOrder,
}: CompanyTeamManagerProps) {
  const router = useRouter()
  const [searchQuery, setSearchQuery] = useState("")
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  // Company Card Configuration State
  const initialLimit = company.card_limit || latestOrder?.number_of_cards || Math.max(employees.length, 5)
  const initialMode: CompanyCardMode = company.card_mode || latestOrder?.card_mode || "individual"
  const [cardMode, setCardMode] = useState<CompanyCardMode>(initialMode)
  const [cardLimit, setCardLimit] = useState<number>(initialLimit)
  const [shippingAddress, setShippingAddress] = useState<string>(
    latestOrder?.shipping_address || company.address || "",
  )
  const [isSavingConfig, setIsSavingConfig] = useState(false)
  const [configFeedback, setConfigFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null)

  // Add / Edit Employee Dialog State
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    phone: "",
    title: "",
    bio: "",
    cardQuantity: 1,
  })

  const filteredEmployees = employees.filter(
    (emp) =>
      emp.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      emp.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      emp.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      emp.unique_id?.toLowerCase().includes(searchQuery.toLowerCase()),
  )

  const totalPages = Math.ceil(filteredEmployees.length / pageSize) || 1
  const validCurrentPage = Math.min(currentPage, totalPages)
  const startIndex = (validCurrentPage - 1) * pageSize
  const paginatedEmployees = filteredEmployees.slice(startIndex, startIndex + pageSize)

  const handleSaveCompanyConfig = async (submitForPrinting: boolean) => {
    setIsSavingConfig(true)
    setConfigFeedback(null)

    try {
      const response = await fetch("/api/company/configure", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId: company.id,
          cardMode,
          cardLimit,
          shippingAddress,
          submitForPrinting,
        }),
      })

      const data = await response.json()
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Failed to save card configuration")
      }

      setConfigFeedback({
        type: "success",
        text: submitForPrinting
          ? "Configuration saved and submitted for NFC printing & shipment! You can still edit any profile details anytime."
          : "Card configuration saved.",
      })
      router.refresh()
    } catch (err) {
      setConfigFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save configuration",
      })
    } finally {
      setIsSavingConfig(false)
    }
  }

  const openAddDialog = () => {
    setEditingEmployee(null)
    setFormData({
      fullName: "",
      email: "",
      phone: "",
      title: "",
      bio: "",
      cardQuantity: 1,
    })
    setIsDialogOpen(true)
  }

  const openEditDialog = (emp: Employee) => {
    setEditingEmployee(emp)
    setFormData({
      fullName: emp.full_name || "",
      email: emp.email || "",
      phone: emp.phone || "",
      title: emp.title || "",
      bio: emp.bio || "",
      cardQuantity: emp.card_quantity || 1,
    })
    setIsDialogOpen(true)
  }

  const handleSaveEmployee = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)

    try {
      if (editingEmployee) {
        const response = await fetch(`/api/company/employees/${editingEmployee.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(formData),
        })
        const data = await response.json()
        if (!response.ok || !data.success) {
          throw new Error(data.error || "Failed to update team member")
        }
      } else {
        const response = await fetch("/api/company/employees", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            companyId: company.id,
            ...formData,
          }),
        })
        const data = await response.json()
        if (!response.ok || !data.success) {
          throw new Error(data.error || "Failed to add team member")
        }
      }

      setIsDialogOpen(false)
      setEditingEmployee(null)
      router.refresh()
    } catch (err: unknown) {
      console.error("Error saving employee card:", err)
      alert(err instanceof Error ? err.message : "Failed to save team member")
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleToggleActive = async (employeeId: string, currentStatus: boolean) => {
    try {
      const response = await fetch(`/api/company/employees/${employeeId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !currentStatus }),
      })
      if (!response.ok) {
        const err = await response.json().catch(() => ({}))
        throw new Error(err.error || "Failed to update status")
      }
      router.refresh()
    } catch (err) {
      console.error("Error toggling employee status:", err)
    }
  }

  const handleDeleteEmployee = async (employeeId: string) => {
    if (!confirm("Are you sure you want to remove this team member's digital card?")) return

    try {
      const response = await fetch(`/api/company/employees/${employeeId}`, {
        method: "DELETE",
      })
      if (!response.ok) {
        const err = await response.json().catch(() => ({}))
        throw new Error(err.error || "Failed to remove team member")
      }
      router.refresh()
    } catch (err) {
      console.error("Error deleting employee:", err)
    }
  }

  const copyCardLink = (uniqueId: string) => {
    if (typeof window !== "undefined") {
      const url = `${window.location.origin}/u/${uniqueId}`
      navigator.clipboard.writeText(url)
      setCopiedId(uniqueId)
      setTimeout(() => setCopiedId(null), 2000)
    }
  }

  const activeCount = employees.filter((e) => e.is_active).length
  const totalAllocatedCards = employees.reduce((sum, emp) => sum + (emp.card_quantity || 1), 0)
  const effectiveCardCount = cardMode === "shared" ? cardLimit : Math.max(cardLimit, totalAllocatedCards)

  return (
    <div className="space-y-6">
      {/* Order & Shipment Status Tracker */}
      {latestOrder && <OrderShipmentTracker order={latestOrder} />}

      {/* Company Header & Stats */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-3">
        <Card className="border-border/60 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Organization
            </CardTitle>
            <Building2 className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold tracking-tight text-foreground truncate">{company.name}</div>
            <p className="text-xs text-muted-foreground mt-0.5">
              {cardMode === "shared" ? `Shared Card × ${cardLimit}` : `Team Package (${effectiveCardCount} cards)`}
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              {cardMode === "shared" ? "Physical Cards" : "Cards Allocated"}
            </CardTitle>
            <CreditCard className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-foreground">
              {cardMode === "shared" ? cardLimit : `${totalAllocatedCards} / ${effectiveCardCount}`}
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              {cardMode === "shared"
                ? "All linked to one company profile"
                : `${employees.length} unique profile${employees.length === 1 ? "" : "s"}`}
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Active Cards
            </CardTitle>
            <Users className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-emerald-600">
              {cardMode === "shared" ? (company.is_active ? cardLimit : 0) : activeCount}
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              {cardMode === "shared"
                ? "Live & editable anytime"
                : employees.length > 0
                  ? `${Math.round((activeCount / employees.length) * 100)}% operational`
                  : "Ready to assign"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Card Distribution Mode & Shipping Setup */}
      <Card className="border-border/60 shadow-xs">
        <CardHeader className="pb-4">
          <CardTitle className="text-lg font-bold flex items-center gap-2">
            <Layers className="h-5 w-5 text-primary" />
            Card Setup &amp; Distribution Mode
          </CardTitle>
          <CardDescription>
            Choose whether your team shares one unified company card or each employee has their own individual digital profile.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setCardMode("shared")}
              className={`flex flex-col items-start gap-1.5 rounded-xl border-2 p-4 text-left transition-all ${
                cardMode === "shared"
                  ? "border-primary bg-primary/10"
                  : "border-border hover:border-primary/40"
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <span className="font-semibold text-sm text-foreground flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-primary" />
                  Same Card for X Employees
                </span>
                {cardMode === "shared" && <Badge className="text-[10px]">Selected</Badge>}
              </div>
              <p className="text-xs text-muted-foreground">
                Order {cardLimit} physical NFC cards that all link to a single shared company profile. Update it anytime.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setCardMode("individual")}
              className={`flex flex-col items-start gap-1.5 rounded-xl border-2 p-4 text-left transition-all ${
                cardMode === "individual"
                  ? "border-primary bg-primary/10"
                  : "border-border hover:border-primary/40"
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <span className="font-semibold text-sm text-foreground flex items-center gap-2">
                  <Users className="h-4 w-4 text-primary" />
                  Individual Card per Employee
                </span>
                {cardMode === "individual" && <Badge className="text-[10px]">Selected</Badge>}
              </div>
              <p className="text-xs text-muted-foreground">
                Create and customize separate profiles and Tap IDs for each employee (up to {cardLimit} cards).
              </p>
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="grid gap-2">
              <Label htmlFor="cardLimit">Number of Physical Cards (X)</Label>
              <Input
                id="cardLimit"
                type="number"
                min={1}
                max={1000}
                value={cardLimit}
                onChange={(e) => setCardLimit(Math.max(1, Number(e.target.value) || 1))}
              />
            </div>

            <div className="grid gap-2 sm:col-span-2">
              <Label htmlFor="shippingAddress">Card Delivery / Shipping Address</Label>
              <Input
                id="shippingAddress"
                placeholder="Street, Building, City, Country & Contact Note"
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
              />
            </div>
          </div>

          {configFeedback && (
            <div
              className={`rounded-lg p-3 text-xs font-medium ${
                configFeedback.type === "success"
                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20"
                  : "bg-destructive/10 text-destructive border border-destructive/20"
              }`}
            >
              {configFeedback.text}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleSaveCompanyConfig(false)}
              disabled={isSavingConfig}
              className="gap-2"
            >
              {isSavingConfig ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Configuration
            </Button>

            <Button
              type="button"
              onClick={() => handleSaveCompanyConfig(true)}
              disabled={isSavingConfig}
              className="gap-2 font-semibold"
            >
              {isSavingConfig ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Save &amp; Request Card Shipment
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Conditional View: Shared Card Info vs Individual Team Member Directory */}
      {cardMode === "shared" ? (
        <Card className="border-border/60 shadow-xs">
          <CardHeader>
            <CardTitle className="text-xl font-bold">Shared Company Card Profile</CardTitle>
            <CardDescription>
              All <strong>{cardLimit}</strong> physical cards for {company.name} will open this shared digital profile. Switch to the{" "}
              <strong>Corporate Admin Card</strong> tab above to edit contact details, bio, and social links anytime.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-border/60 bg-muted/20 p-4">
              <div className="space-y-1 min-w-0">
                <p className="text-sm font-semibold text-foreground">{companyProfile?.full_name || company.name}</p>
                <p className="text-xs text-muted-foreground font-mono truncate">
                  Tap ID: {companyProfile?.unique_id || "Assigned"}
                </p>
              </div>
              {companyProfile?.unique_id && (
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => copyCardLink(companyProfile.unique_id)}
                    className="gap-1.5"
                  >
                    {copiedId === companyProfile.unique_id ? (
                      <Check className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                    Copy Shared Link
                  </Button>
                  <Link href={`/u/${companyProfile.unique_id}`} target="_blank">
                    <Button size="sm" className="gap-1.5">
                      <ExternalLink className="h-4 w-4" />
                      Preview Shared Card
                    </Button>
                  </Link>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="border-border/60 shadow-xs">
          <CardHeader className="pb-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <CardTitle className="text-xl font-bold">Team Member Cards</CardTitle>
                <CardDescription>
                  Create, edit, and assign how many physical NFC cards each team member needs ({totalAllocatedCards} total physical cards across {employees.length} profiles)
                </CardDescription>
              </div>

              <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogTrigger asChild>
                  <Button
                    onClick={openAddDialog}
                    className="gap-2 font-semibold shadow-xs"
                  >
                    <Plus className="h-4 w-4" /> Add Team Member
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-md">
                  <DialogHeader>
                    <DialogTitle>
                      {editingEmployee ? "Edit Team Digital Card" : "Issue New Team Digital Card"}
                    </DialogTitle>
                    <DialogDescription>
                      {editingEmployee
                        ? "Update employee profile details. Changes take effect immediately on their NFC card."
                        : "Provide employee details. A unique Tap ID will be automatically generated."}
                    </DialogDescription>
                  </DialogHeader>
                  <form onSubmit={handleSaveEmployee} className="space-y-4 py-2">
                    <div className="grid gap-2">
                      <Label htmlFor="empFullName">Full Name *</Label>
                      <Input
                        id="empFullName"
                        placeholder="Jane Smith"
                        required
                        value={formData.fullName}
                        onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                      />
                    </div>

                    <div className="grid gap-2">
                      <Label htmlFor="empEmail">Corporate Email *</Label>
                      <Input
                        id="empEmail"
                        type="email"
                        placeholder="jane@company.com"
                        required
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="grid gap-2">
                        <Label htmlFor="empTitle">Job Title</Label>
                        <Input
                          id="empTitle"
                          placeholder="Sales Director"
                          value={formData.title}
                          onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                        />
                      </div>

                      <div className="grid gap-2">
                        <Label htmlFor="empPhone">Phone Number</Label>
                        <Input
                          id="empPhone"
                          placeholder="+1 234 567 890"
                          value={formData.phone}
                          onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="grid gap-2">
                        <Label htmlFor="empCardQuantity">Physical Cards for This Person *</Label>
                        <Input
                          id="empCardQuantity"
                          type="number"
                          min={1}
                          max={500}
                          required
                          value={formData.cardQuantity}
                          onChange={(e) =>
                            setFormData({ ...formData, cardQuantity: Math.max(1, Number(e.target.value) || 1) })
                          }
                        />
                        <p className="text-[11px] text-muted-foreground">
                          All {formData.cardQuantity} card{formData.cardQuantity > 1 ? "s" : ""} will share this person&apos;s profile.
                        </p>
                      </div>

                      <div className="grid gap-2">
                        <Label htmlFor="empBio">Short Bio (Optional)</Label>
                        <Textarea
                          id="empBio"
                          placeholder="Brief professional introduction..."
                          rows={2}
                          value={formData.bio}
                          onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                        />
                      </div>
                    </div>

                    <DialogFooter className="pt-2">
                      <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                        Cancel
                      </Button>
                      <Button type="submit" disabled={isSubmitting} className="gap-2">
                        {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                        {editingEmployee ? "Save Changes" : "Issue Card"}
                      </Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            {/* Search bar and Rows Filter */}
            <div className="flex items-center gap-2 max-w-sm">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search staff by name, title, or ID..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value)
                    setCurrentPage(1)
                  }}
                  className="pl-9 h-9 text-sm bg-background"
                />
              </div>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value))
                  setCurrentPage(1)
                }}
                aria-label="Rows per page"
                className="h-9 rounded-md border border-input bg-background px-2.5 py-1 text-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                <option value={5}>5 / page</option>
                <option value={10}>10 / page</option>
                <option value={25}>25 / page</option>
              </select>
            </div>

            {/* Scrollable Container with horizontal table wrapper */}
            <div className="rounded-xl border border-border/60 overflow-x-auto shadow-xs">
              <div className="min-w-[720px]">
                <Table>
                  <TableHeader className="bg-muted/40">
                    <TableRow>
                      <TableHead className="font-semibold">Team Member</TableHead>
                      <TableHead className="font-semibold">Job Title</TableHead>
                      <TableHead className="font-semibold">Tap ID</TableHead>
                      <TableHead className="font-semibold">Cards</TableHead>
                      <TableHead className="font-semibold">Status</TableHead>
                      <TableHead className="font-semibold">Issued</TableHead>
                      <TableHead className="text-right font-semibold">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedEmployees.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="h-32 text-center text-muted-foreground">
                          {employees.length === 0
                            ? "No team cards issued yet. Click 'Add Team Member' to create your first employee card."
                            : "No team members found matching your search."}
                        </TableCell>
                      </TableRow>
                    ) : (
                      paginatedEmployees.map((emp) => (
                        <TableRow key={emp.id} className="hover:bg-muted/30 transition-colors">
                          <TableCell>
                            <div>
                              <p className="font-medium text-foreground">{emp.full_name}</p>
                              <p className="text-xs text-muted-foreground">{emp.email}</p>
                            </div>
                          </TableCell>
                          <TableCell className="text-sm text-foreground">
                            {emp.title || <span className="text-muted-foreground text-xs italic">Not set</span>}
                          </TableCell>
                          <TableCell>
                            <code className="rounded-md bg-muted px-2 py-0.5 text-xs font-mono font-medium text-foreground">
                              {emp.unique_id}
                            </code>
                          </TableCell>
                          <TableCell>
                            <Badge variant="secondary" className="font-mono text-xs">
                              {emp.card_quantity || 1} card{(emp.card_quantity || 1) > 1 ? "s" : ""}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {emp.is_active ? (
                              <Badge variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-emerald-600 font-medium">
                                Active
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="border-destructive/30 bg-destructive/10 text-destructive font-medium">
                                Deactivated
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {new Date(emp.created_at).toLocaleDateString()}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 text-muted-foreground hover:text-foreground"
                                onClick={() => openEditDialog(emp)}
                                title="Edit Employee Card"
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>

                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 text-muted-foreground hover:text-foreground"
                                onClick={() => copyCardLink(emp.unique_id)}
                                title="Copy Card Link"
                              >
                                {copiedId === emp.unique_id ? (
                                  <Check className="h-4 w-4 text-emerald-600" />
                                ) : (
                                  <Copy className="h-4 w-4" />
                                )}
                              </Button>

                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="icon" className="h-8 w-8">
                                    <MoreVertical className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-48">
                                  <DropdownMenuLabel>Manage Card</DropdownMenuLabel>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem onClick={() => openEditDialog(emp)} className="cursor-pointer">
                                    <Pencil className="mr-2 h-4 w-4" />
                                    Edit Profile Info
                                  </DropdownMenuItem>
                                  <DropdownMenuItem asChild>
                                    <Link href={`/u/${emp.unique_id}`} target="_blank" className="cursor-pointer">
                                      <ExternalLink className="mr-2 h-4 w-4" />
                                      View Public Card
                                    </Link>
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => handleToggleActive(emp.id, emp.is_active)}
                                    className="cursor-pointer"
                                  >
                                    {emp.is_active ? (
                                      <>
                                        <UserX className="mr-2 h-4 w-4 text-amber-600" />
                                        Deactivate Card
                                      </>
                                    ) : (
                                      <>
                                        <UserCheck className="mr-2 h-4 w-4 text-emerald-600" />
                                        Activate Card
                                      </>
                                    )}
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    onClick={() => handleDeleteEmployee(emp.id)}
                                    className="text-destructive focus:text-destructive cursor-pointer"
                                  >
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    Delete Card
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>

            {/* Pagination Footer */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 text-xs text-muted-foreground">
              <div>
                Showing{" "}
                <strong className="text-foreground">
                  {filteredEmployees.length === 0 ? 0 : startIndex + 1}
                </strong>{" "}
                to{" "}
                <strong className="text-foreground">
                  {Math.min(startIndex + pageSize, filteredEmployees.length)}
                </strong>{" "}
                of <strong className="text-foreground">{filteredEmployees.length}</strong> cards
              </div>

              {totalPages > 1 && (
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => setCurrentPage(1)}
                    disabled={validCurrentPage === 1}
                  >
                    <ChevronsLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={validCurrentPage === 1}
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
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => setCurrentPage(totalPages)}
                    disabled={validCurrentPage === totalPages}
                  >
                    <ChevronsRight className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
