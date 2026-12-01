"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Plus,
  UtensilsCrossed,
  FolderOpen,
  ExternalLink,
  Copy,
  Check,
  Pencil,
  Trash2,
  Search,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Building2,
  Eye,
  EyeOff,
  Save,
} from "lucide-react"
import type { HotelMenu, MenuCategory, MenuItem, Order, User } from "@/lib/types"
import { ImageInputField } from "./image-input-field"
import { OrderShipmentTracker } from "./order-shipment-tracker"

interface HotelDashboardManagerProps {
  profile: User
  hotelMenu: HotelMenu | null
  categories: MenuCategory[]
  menuItems: MenuItem[]
  latestOrder: Order | null
  initialTab?: "items" | "categories" | "branding"
}

export function HotelDashboardManager({
  profile,
  hotelMenu,
  categories,
  menuItems,
  latestOrder,
  initialTab = "items",
}: HotelDashboardManagerProps) {
  const router = useRouter()
  const [copiedLink, setCopiedLink] = useState(false)

  // Branding state
  const [hotelName, setHotelName] = useState(hotelMenu?.hotel_name || profile.company || `${profile.full_name}'s Hotel`)
  const [hotelDesc, setHotelDesc] = useState(hotelMenu?.description || "")
  const [hotelLogo, setHotelLogo] = useState(hotelMenu?.logo_url || "")
  const [hotelPhone, setHotelPhone] = useState(profile.phone || "")
  const [hotelLocation, setHotelLocation] = useState(profile.location || "")
  const [hotelWebsite, setHotelWebsite] = useState(profile.website || "")
  const [savingBranding, setSavingBranding] = useState(false)
  const [brandingFeedback, setBrandingFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null)

  // Category filter / search / pagination for Menu Items
  const [itemSearch, setItemSearch] = useState("")
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>("all")
  const [itemPage, setItemPage] = useState(1)
  const [itemPageSize, setItemPageSize] = useState(10)

  // Search / pagination for Categories
  const [catSearch, setCatSearch] = useState("")
  const [catPage, setCatPage] = useState(1)

  // Category Modal
  const [isCatDialogOpen, setIsCatDialogOpen] = useState(false)
  const [editingCat, setEditingCat] = useState<MenuCategory | null>(null)
  const [catForm, setCatForm] = useState({ name: "", description: "", displayOrder: 0 })
  const [savingCat, setSavingCat] = useState(false)

  // Item Modal
  const [isItemDialogOpen, setIsItemDialogOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null)
  const [itemForm, setItemForm] = useState({
    categoryId: categories[0]?.id || "",
    name: "",
    description: "",
    price: "",
    imageUrl: "",
    isAvailable: true,
  })
  const [savingItem, setSavingItem] = useState(false)

  const categoryNameMap = new Map<string, string>(categories.map((c) => [c.id, c.name]))

  const filteredItems = menuItems.filter((item) => {
    const matchesCat = selectedCategoryFilter === "all" || item.category_id === selectedCategoryFilter
    const matchesSearch =
      item.name.toLowerCase().includes(itemSearch.toLowerCase()) ||
      (item.description && item.description.toLowerCase().includes(itemSearch.toLowerCase())) ||
      (categoryNameMap.get(item.category_id)?.toLowerCase().includes(itemSearch.toLowerCase()) ?? false)
    return matchesCat && matchesSearch
  })

  const itemTotalPages = Math.ceil(filteredItems.length / itemPageSize) || 1
  const validItemPage = Math.min(itemPage, itemTotalPages)
  const itemStartIdx = (validItemPage - 1) * itemPageSize
  const paginatedItems = filteredItems.slice(itemStartIdx, itemStartIdx + itemPageSize)

  const filteredCategories = categories.filter(
    (c) =>
      c.name.toLowerCase().includes(catSearch.toLowerCase()) ||
      (c.description && c.description.toLowerCase().includes(catSearch.toLowerCase())),
  )
  const catPageSize = 10
  const catTotalPages = Math.ceil(filteredCategories.length / catPageSize) || 1
  const validCatPage = Math.min(catPage, catTotalPages)
  const catStartIdx = (validCatPage - 1) * catPageSize
  const paginatedCategories = filteredCategories.slice(catStartIdx, catStartIdx + catPageSize)

  const handleCopyPublicLink = () => {
    if (typeof window !== "undefined" && profile.unique_id) {
      navigator.clipboard.writeText(`${window.location.origin}/u/${profile.unique_id}`)
      setCopiedLink(true)
      setTimeout(() => setCopiedLink(false), 2000)
    }
  }

  const handleSaveBranding = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingBranding(true)
    setBrandingFeedback(null)

    try {
      const response = await fetch("/api/hotel/branding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hotelName,
          description: hotelDesc,
          logoUrl: hotelLogo,
          phone: hotelPhone,
          location: hotelLocation,
          website: hotelWebsite,
        }),
      })
      const data = await response.json()
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Failed to save hotel branding")
      }
      setBrandingFeedback({ type: "success", text: "Hotel branding & contact details saved!" })
      router.refresh()
    } catch (err) {
      setBrandingFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save hotel branding",
      })
    } finally {
      setSavingBranding(false)
    }
  }

  const openAddCategory = () => {
    setEditingCat(null)
    setCatForm({ name: "", description: "", displayOrder: categories.length })
    setIsCatDialogOpen(true)
  }

  const openEditCategory = (cat: MenuCategory) => {
    setEditingCat(cat)
    setCatForm({
      name: cat.name,
      description: cat.description || "",
      displayOrder: cat.display_order || 0,
    })
    setIsCatDialogOpen(true)
  }

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingCat(true)
    try {
      const url = editingCat ? `/api/hotel/categories/${editingCat.id}` : "/api/hotel/categories"
      const method = editingCat ? "PATCH" : "POST"
      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(catForm),
      })
      const data = await response.json()
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Failed to save category")
      }
      setIsCatDialogOpen(false)
      setEditingCat(null)
      router.refresh()
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to save category")
    } finally {
      setSavingCat(false)
    }
  }

  const handleDeleteCategory = async (cat: MenuCategory) => {
    if (!confirm(`Delete "${cat.name}" and all menu items inside it?`)) return
    try {
      const response = await fetch(`/api/hotel/categories/${cat.id}`, { method: "DELETE" })
      if (!response.ok) {
        const err = await response.json().catch(() => ({}))
        throw new Error(err.error || "Failed to delete category")
      }
      router.refresh()
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to delete category")
    }
  }

  const openAddItem = () => {
    if (categories.length === 0) {
      alert("Please create at least one menu category first (e.g., Breakfast, Main Courses, Drinks).")
      openAddCategory()
      return
    }
    setEditingItem(null)
    setItemForm({
      categoryId: selectedCategoryFilter !== "all" ? selectedCategoryFilter : categories[0].id,
      name: "",
      description: "",
      price: "",
      imageUrl: "",
      isAvailable: true,
    })
    setIsItemDialogOpen(true)
  }

  const openEditItem = (item: MenuItem) => {
    setEditingItem(item)
    setItemForm({
      categoryId: item.category_id,
      name: item.name,
      description: item.description || "",
      price: String(item.price),
      imageUrl: item.image_url || "",
      isAvailable: item.is_available,
    })
    setIsItemDialogOpen(true)
  }

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingItem(true)
    try {
      const url = editingItem ? `/api/hotel/menu-items/${editingItem.id}` : "/api/hotel/menu-items"
      const method = editingItem ? "PATCH" : "POST"
      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(itemForm),
      })
      const data = await response.json()
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Failed to save menu item")
      }
      setIsItemDialogOpen(false)
      setEditingItem(null)
      router.refresh()
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to save menu item")
    } finally {
      setSavingItem(false)
    }
  }

  const handleToggleItemAvailability = async (item: MenuItem) => {
    try {
      const response = await fetch(`/api/hotel/menu-items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isAvailable: !item.is_available }),
      })
      if (!response.ok) throw new Error("Failed to toggle availability")
      router.refresh()
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to update item")
    }
  }

  const handleDeleteItem = async (item: MenuItem) => {
    if (!confirm(`Delete "${item.name}" from your menu?`)) return
    try {
      const response = await fetch(`/api/hotel/menu-items/${item.id}`, { method: "DELETE" })
      if (!response.ok) {
        const err = await response.json().catch(() => ({}))
        throw new Error(err.error || "Failed to delete item")
      }
      router.refresh()
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to delete menu item")
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-border/60">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Hotel Menu Studio
            </h1>
            <Badge variant="secondary" className="text-xs gap-1">
              <UtensilsCrossed className="h-3 w-3" /> Hospitality Tier
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Manage unlimited menu categories, dishes, photos, prices, and your NFC/QR guest menu.
          </p>
        </div>

        {profile.unique_id && (
          <div className="flex items-center gap-2 shrink-0">
            <Button variant="outline" size="sm" onClick={handleCopyPublicLink} className="gap-1.5">
              {copiedLink ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
              Copy Menu Link
            </Button>
            <Link href={`/u/${profile.unique_id}`} target="_blank">
              <Button size="sm" className="gap-1.5 font-semibold">
                <ExternalLink className="h-4 w-4" />
                Preview Guest Menu
              </Button>
            </Link>
          </div>
        )}
      </div>

      {/* Summary Metrics */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="border-border/60 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Hotel / Venue
            </CardTitle>
            <Building2 className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold truncate">{hotelMenu?.hotel_name || "Not configured"}</div>
            <p className="text-xs text-muted-foreground mt-0.5 truncate">
              Tap ID: <code className="font-mono">{profile.unique_id}</code>
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Menu Categories
            </CardTitle>
            <FolderOpen className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{categories.length}</div>
            <p className="text-xs text-muted-foreground mt-0.5">Sections shown in guest dropdown</p>
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Menu Items
            </CardTitle>
            <UtensilsCrossed className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{menuItems.length}</div>
            <p className="text-xs text-muted-foreground mt-0.5">
              {menuItems.filter((i) => i.is_available).length} currently available
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Order & Shipment Status (with editable physical card count) */}
      {latestOrder && <OrderShipmentTracker order={latestOrder} editable />}

      {/* Management Tabs */}
      <Tabs defaultValue={initialTab} className="space-y-6">
        <TabsList className="bg-background border border-border/60 p-1 rounded-xl shadow-xs flex-wrap h-auto">
          <TabsTrigger value="items" className="gap-2 rounded-lg data-[state=active]:bg-muted data-[state=active]:font-semibold">
            <UtensilsCrossed className="h-4 w-4" />
            Menu Items ({menuItems.length})
          </TabsTrigger>
          <TabsTrigger value="categories" className="gap-2 rounded-lg data-[state=active]:bg-muted data-[state=active]:font-semibold">
            <FolderOpen className="h-4 w-4" />
            Categories ({categories.length})
          </TabsTrigger>
          <TabsTrigger value="branding" className="gap-2 rounded-lg data-[state=active]:bg-muted data-[state=active]:font-semibold">
            <Building2 className="h-4 w-4" />
            Hotel Branding &amp; Contact
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Menu Items */}
        <TabsContent value="items" className="space-y-4 focus-visible:outline-none">
          <Card className="border-border/60 shadow-xs">
            <CardHeader className="pb-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <CardTitle className="text-xl font-bold">Menu Items</CardTitle>
                  <CardDescription>
                    Add dishes, drinks, or services with photos, prices, and descriptions under each category.
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button variant="outline" onClick={openAddCategory} className="gap-1.5">
                    <FolderOpen className="h-4 w-4" />
                    New Category
                  </Button>
                  <Button onClick={openAddItem} className="gap-1.5 font-semibold">
                    <Plus className="h-4 w-4" />
                    Add Menu Item
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              {/* Filter bar */}
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Search items by name, description, or category..."
                    value={itemSearch}
                    onChange={(e) => {
                      setItemSearch(e.target.value)
                      setItemPage(1)
                    }}
                    className="pl-9 h-9 text-sm"
                  />
                </div>
                <select
                  value={selectedCategoryFilter}
                  onChange={(e) => {
                    setSelectedCategoryFilter(e.target.value)
                    setItemPage(1)
                  }}
                  aria-label="Filter by category"
                  className="h-9 rounded-md border border-input bg-background px-3 py-1 text-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <option value="all">All Categories ({categories.length})</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
                <select
                  value={itemPageSize}
                  onChange={(e) => {
                    setItemPageSize(Number(e.target.value))
                    setItemPage(1)
                  }}
                  aria-label="Items per page"
                  className="h-9 rounded-md border border-input bg-background px-2.5 py-1 text-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <option value={5}>5 / page</option>
                  <option value={10}>10 / page</option>
                  <option value={25}>25 / page</option>
                </select>
              </div>

              {/* Items List */}
              {paginatedItems.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border p-10 text-center space-y-3">
                  <p className="text-sm text-muted-foreground">
                    {menuItems.length === 0
                      ? "No menu items yet. Create a category and add your first menu item."
                      : "No menu items match your filter."}
                  </p>
                  {categories.length === 0 ? (
                    <Button onClick={openAddCategory} className="gap-1.5">
                      <Plus className="h-4 w-4" /> Create First Category
                    </Button>
                  ) : (
                    <Button onClick={openAddItem} className="gap-1.5">
                      <Plus className="h-4 w-4" /> Add First Menu Item
                    </Button>
                  )}
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {paginatedItems.map((item) => (
                    <Card key={item.id} className="overflow-hidden flex flex-col border-border/60 shadow-xs">
                      <div className="relative h-40 bg-muted/40 overflow-hidden">
                        {item.image_url ? (
                          <img
                            src={item.image_url}
                            alt={item.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="h-full w-full flex items-center justify-center text-muted-foreground/40">
                            <UtensilsCrossed className="h-10 w-10" />
                          </div>
                        )}
                        <div className="absolute top-2.5 left-2.5">
                          <Badge variant="secondary" className="bg-background/90 backdrop-blur text-xs">
                            {categoryNameMap.get(item.category_id) || "Uncategorized"}
                          </Badge>
                        </div>
                        <div className="absolute top-2.5 right-2.5">
                          <Badge
                            variant="outline"
                            className={
                              item.is_available
                                ? "bg-emerald-500/90 text-white border-emerald-600 text-[11px]"
                                : "bg-background/90 text-muted-foreground text-[11px]"
                            }
                          >
                            {item.is_available ? "Available" : "Hidden"}
                          </Badge>
                        </div>
                      </div>

                      <CardContent className="p-4 flex-1 flex flex-col justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-semibold text-base leading-snug truncate">{item.name}</h3>
                            <span className="font-bold text-primary shrink-0">${Number(item.price).toFixed(2)}</span>
                          </div>
                          {item.description && (
                            <p className="text-xs text-muted-foreground line-clamp-2">{item.description}</p>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/50">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleToggleItemAvailability(item)}
                            className="h-8 text-xs gap-1 px-2"
                          >
                            {item.is_available ? (
                              <>
                                <EyeOff className="h-3.5 w-3.5" /> Hide
                              </>
                            ) : (
                              <>
                                <Eye className="h-3.5 w-3.5" /> Show
                              </>
                            )}
                          </Button>
                          <div className="flex items-center gap-1">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openEditItem(item)}
                              className="h-8 text-xs gap-1"
                            >
                              <Pencil className="h-3.5 w-3.5" /> Edit
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => handleDeleteItem(item)}
                              className="h-8 w-8 text-muted-foreground hover:text-destructive"
                              title="Delete item"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}

              {/* Items Pagination */}
              {itemTotalPages > 1 && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 text-xs text-muted-foreground">
                  <div>
                    Showing <strong>{itemStartIdx + 1}</strong> to{" "}
                    <strong>{Math.min(itemStartIdx + itemPageSize, filteredItems.length)}</strong> of{" "}
                    <strong>{filteredItems.length}</strong> items
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setItemPage(1)} disabled={validItemPage === 1}>
                      <ChevronsLeft className="h-4 w-4" />
                    </Button>
                    <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setItemPage((p) => Math.max(1, p - 1))} disabled={validItemPage === 1}>
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <span className="px-2 font-medium text-foreground">
                      Page {validItemPage} of {itemTotalPages}
                    </span>
                    <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setItemPage((p) => Math.min(itemTotalPages, p + 1))} disabled={validItemPage === itemTotalPages}>
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                    <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setItemPage(itemTotalPages)} disabled={validItemPage === itemTotalPages}>
                      <ChevronsRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 2: Categories */}
        <TabsContent value="categories" className="space-y-4 focus-visible:outline-none">
          <Card className="border-border/60 shadow-xs">
            <CardHeader className="pb-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <CardTitle className="text-xl font-bold">Menu Categories</CardTitle>
                  <CardDescription>
                    Organize your menu into clear sections (e.g., Starters, Chef Specials, Beverages, Room Service).
                  </CardDescription>
                </div>
                <Button onClick={openAddCategory} className="gap-1.5 font-semibold shrink-0">
                  <Plus className="h-4 w-4" />
                  Add Category
                </Button>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              <div className="relative max-w-sm">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search categories..."
                  value={catSearch}
                  onChange={(e) => {
                    setCatSearch(e.target.value)
                    setCatPage(1)
                  }}
                  className="pl-9 h-9 text-sm"
                />
              </div>

              {paginatedCategories.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border p-10 text-center space-y-3">
                  <p className="text-sm text-muted-foreground">
                    {categories.length === 0
                      ? "No categories created yet. Add your first category to start organizing your menu."
                      : "No categories match your search."}
                  </p>
                  <Button onClick={openAddCategory} className="gap-1.5">
                    <Plus className="h-4 w-4" /> Add First Category
                  </Button>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {paginatedCategories.map((cat) => {
                    const count = menuItems.filter((m) => m.category_id === cat.id).length
                    return (
                      <Card key={cat.id} className="border-border/60 shadow-xs">
                        <CardContent className="p-4 flex items-start justify-between gap-3">
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2">
                              <h3 className="font-semibold text-base truncate">{cat.name}</h3>
                              <Badge variant="secondary" className="text-[11px] shrink-0">
                                {count} item{count === 1 ? "" : "s"}
                              </Badge>
                            </div>
                            {cat.description && (
                              <p className="text-xs text-muted-foreground line-clamp-2">{cat.description}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <Button
                              size="icon"
                              variant="outline"
                              onClick={() => openEditCategory(cat)}
                              className="h-8 w-8"
                              title="Edit category"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => handleDeleteCategory(cat)}
                              className="h-8 w-8 text-muted-foreground hover:text-destructive"
                              title="Delete category"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    )
                  })}
                </div>
              )}

              {catTotalPages > 1 && (
                <div className="flex items-center justify-between pt-2 text-xs text-muted-foreground">
                  <span>
                    Page <strong>{validCatPage}</strong> of <strong>{catTotalPages}</strong>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setCatPage((p) => Math.max(1, p - 1))} disabled={validCatPage === 1}>
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setCatPage((p) => Math.min(catTotalPages, p + 1))} disabled={validCatPage === catTotalPages}>
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 3: Hotel Branding & Contact */}
        <TabsContent value="branding" className="focus-visible:outline-none">
          <Card className="border-border/60 shadow-xs">
            <CardHeader>
              <CardTitle className="text-xl font-bold">Hotel Branding &amp; Contact Info</CardTitle>
              <CardDescription>
                Customize the header, logo, description, and contact information displayed when guests tap your card.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveBranding} className="space-y-5 max-w-2xl">
                <div className="grid gap-2">
                  <Label htmlFor="hotelName">Hotel / Restaurant Name *</Label>
                  <Input
                    id="hotelName"
                    required
                    value={hotelName}
                    onChange={(e) => setHotelName(e.target.value)}
                    placeholder="Grand Palace Hotel & Lounge"
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="hotelDesc">Welcome Description</Label>
                  <Textarea
                    id="hotelDesc"
                    rows={3}
                    value={hotelDesc}
                    onChange={(e) => setHotelDesc(e.target.value)}
                    placeholder="Discover our curated seasonal dining, handcrafted cocktails, and 24-hour room service."
                  />
                </div>

                <ImageInputField
                  id="hotelLogo"
                  label="Hotel Logo / Cover Photo"
                  value={hotelLogo}
                  onChange={setHotelLogo}
                  placeholder="https://example.com/hotel-logo.jpg"
                />

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="grid gap-2">
                    <Label htmlFor="hotelPhone">Phone</Label>
                    <Input
                      id="hotelPhone"
                      value={hotelPhone}
                      onChange={(e) => setHotelPhone(e.target.value)}
                      placeholder="+251 9..."
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="hotelLocation">Location</Label>
                    <Input
                      id="hotelLocation"
                      value={hotelLocation}
                      onChange={(e) => setHotelLocation(e.target.value)}
                      placeholder="Bole, Addis Ababa"
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="hotelWebsite">Website</Label>
                    <Input
                      id="hotelWebsite"
                      value={hotelWebsite}
                      onChange={(e) => setHotelWebsite(e.target.value)}
                      placeholder="https://grandhotel.com"
                    />
                  </div>
                </div>

                {brandingFeedback && (
                  <div
                    className={`rounded-lg p-3 text-xs font-medium ${
                      brandingFeedback.type === "success"
                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20"
                        : "bg-destructive/10 text-destructive border border-destructive/20"
                    }`}
                  >
                    {brandingFeedback.text}
                  </div>
                )}

                <Button type="submit" disabled={savingBranding} className="gap-2 font-semibold">
                  {savingBranding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Save Hotel Profile
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Add / Edit Category Dialog */}
      <Dialog open={isCatDialogOpen} onOpenChange={setIsCatDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingCat ? "Edit Category" : "Add Menu Category"}</DialogTitle>
            <DialogDescription>
              Categories appear in the guest menu dropdown filter and section list.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveCategory} className="space-y-4 py-2">
            <div className="grid gap-2">
              <Label htmlFor="catName">Category Name *</Label>
              <Input
                id="catName"
                required
                placeholder="e.g., Main Courses, Beverages, Breakfast"
                value={catForm.name}
                onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="catDesc">Description (Optional)</Label>
              <Textarea
                id="catDesc"
                rows={2}
                placeholder="Served fresh daily from 11:00 AM to 10:00 PM"
                value={catForm.description}
                onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="catOrder">Display Order</Label>
              <Input
                id="catOrder"
                type="number"
                min={0}
                value={catForm.displayOrder}
                onChange={(e) => setCatForm({ ...catForm, displayOrder: Number(e.target.value) || 0 })}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsCatDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingCat} className="gap-2">
                {savingCat && <Loader2 className="h-4 w-4 animate-spin" />}
                {editingCat ? "Save Category" : "Create Category"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add / Edit Menu Item Dialog */}
      <Dialog open={isItemDialogOpen} onOpenChange={setIsItemDialogOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingItem ? "Edit Menu Item" : "Add Menu Item"}</DialogTitle>
            <DialogDescription>
              Include a photo, price, and description so guests can browse easily.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveItem} className="space-y-4 py-2">
            <div className="grid gap-2">
              <Label htmlFor="itemCat">Category *</Label>
              <select
                id="itemCat"
                required
                value={itemForm.categoryId}
                onChange={(e) => setItemForm({ ...itemForm, categoryId: e.target.value })}
                className="h-10 rounded-md border border-input bg-background px-3 py-1.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="grid gap-2 sm:col-span-2">
                <Label htmlFor="itemName">Item Name *</Label>
                <Input
                  id="itemName"
                  required
                  placeholder="Grilled Salmon Fillet"
                  value={itemForm.name}
                  onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="itemPrice">Price ($) *</Label>
                <Input
                  id="itemPrice"
                  type="number"
                  step="0.01"
                  min={0}
                  required
                  placeholder="18.50"
                  value={itemForm.price}
                  onChange={(e) => setItemForm({ ...itemForm, price: e.target.value })}
                />
              </div>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="itemDesc">Description (Optional)</Label>
              <Textarea
                id="itemDesc"
                rows={3}
                placeholder="Fresh Atlantic salmon served with lemon herb butter and seasonal vegetables..."
                value={itemForm.description}
                onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })}
              />
            </div>

            <ImageInputField
              id="itemImageUrl"
              label="Dish / Item Photo (Optional)"
              value={itemForm.imageUrl}
              onChange={(val) => setItemForm({ ...itemForm, imageUrl: val })}
              placeholder="https://example.com/dish.jpg"
            />

            <div className="flex items-center gap-2 pt-1">
              <input
                id="itemAvailable"
                type="checkbox"
                checked={itemForm.isAvailable}
                onChange={(e) => setItemForm({ ...itemForm, isAvailable: e.target.checked })}
                className="h-4 w-4 rounded border-border"
              />
              <Label htmlFor="itemAvailable" className="text-sm font-normal cursor-pointer">
                Visible &amp; available to guests on public menu
              </Label>
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setIsItemDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingItem} className="gap-2">
                {savingItem && <Loader2 className="h-4 w-4 animate-spin" />}
                {editingItem ? "Save Changes" : "Add Item"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
