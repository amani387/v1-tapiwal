"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import {
  Heart,
  MapPin,
  Phone,
  Mail,
  Search,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  UtensilsCrossed,
  Globe,
} from "lucide-react"
import type { User } from "@/lib/types"

interface HotelProfileViewProps {
  user: User
  hotelMenu: any
  categories: any[]
  menuItems: any[]
  viewerRole?: string | null
  isOwner?: boolean
}

export function HotelProfileView({
  user,
  hotelMenu,
  categories,
  menuItems,
  viewerRole,
  isOwner,
}: HotelProfileViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("all")
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(
    () => new Set((categories || []).map((c) => c.id)),
  )
  const [favorites, setFavorites] = useState<Set<string>>(new Set())
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")

  useEffect(() => {
    if (user?.id) {
      fetch("/api/analytics/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id }),
      }).catch(() => {})
    }
  }, [user?.id])

  const categoryNameMap = new Map<string, string>((categories || []).map((c) => [c.id, c.name]))

  const matchesSearchAndFav = (item: any) => {
    const matchesSearch =
      !searchQuery.trim() ||
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.description && item.description.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (categoryNameMap.get(item.category_id)?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false)

    const matchesFav = !showFavoritesOnly || favorites.has(item.id)
    return matchesSearch && matchesFav
  }

  const toggleFavorite = (itemId: string) => {
    setFavorites((prev) => {
      const next = new Set(prev)
      if (next.has(itemId)) next.delete(itemId)
      else next.add(itemId)
      return next
    })
  }

  const toggleCategorySection = (categoryId: string) => {
    setExpandedCategories((prev) => {
      const next = new Set(prev)
      if (next.has(categoryId)) next.delete(categoryId)
      else next.add(categoryId)
      return next
    })
  }

  const visibleCategories =
    selectedCategory === "all"
      ? categories
      : categories.filter((c) => c.id === selectedCategory)

  const groupedSections = visibleCategories
    .map((cat) => ({
      category: cat,
      items: menuItems.filter((item) => item.category_id === cat.id && matchesSearchAndFav(item)),
    }))
    .filter((section) => section.items.length > 0 || (selectedCategory !== "all" && !searchQuery && !showFavoritesOnly))

  const totalMatchingItems = groupedSections.reduce((sum, s) => sum + s.items.length, 0)

  const renderMenuItemCard = (item: any) => (
    <div
      key={item.id}
      className="group flex flex-col overflow-hidden rounded-2xl backdrop-blur-xl bg-gradient-to-br from-white/8 to-white/3 border border-amber-600/20 hover:border-amber-500/50 transition-all duration-300 hover:shadow-xl hover:shadow-amber-600/15 min-w-0"
    >
      {/* Image Container */}
      <div className="relative h-52 overflow-hidden bg-gradient-to-br from-white/5 to-white/10">
        {item.image_url ? (
          <img
            src={item.image_url}
            alt={item.name}
            className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-amber-900/25 to-amber-700/10 flex items-center justify-center">
            <UtensilsCrossed className="w-10 h-10 text-amber-500/40" />
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

        <div className="absolute top-3 left-3">
          <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-black/55 backdrop-blur-md text-amber-200 border border-amber-500/25">
            {categoryNameMap.get(item.category_id) || "Menu"}
          </span>
        </div>

        {/* Favorite Button */}
        <button
          type="button"
          onClick={() => toggleFavorite(item.id)}
          aria-label={`Favorite ${item.name}`}
          className="absolute top-3 right-3 p-2 rounded-full bg-black/45 backdrop-blur-sm hover:bg-amber-600 border border-white/20 hover:border-amber-600 transition-all duration-200"
        >
          <Heart
            className={`w-4 h-4 ${
              favorites.has(item.id)
                ? "fill-amber-400 text-amber-400"
                : "text-white/80"
            }`}
          />
        </button>
      </div>

      {/* Content Container */}
      <div className="p-5 flex flex-col flex-grow justify-between gap-3 min-w-0">
        <div className="min-w-0">
          <div className="flex items-start justify-between gap-2 mb-2">
            <h3 className="text-lg font-serif font-semibold text-white leading-snug group-hover:text-amber-100 transition-colors">
              {item.name}
            </h3>
            <span className="text-xl font-serif font-medium text-amber-400 shrink-0">
              ${Number(item.price).toFixed(2)}
            </span>
          </div>

          {item.description && (
            <p className="text-sm text-amber-100/65 leading-relaxed font-light">
              {item.description}
            </p>
          )}
        </div>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Fixed Background */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        <div className="absolute inset-0 bg-gradient-to-br from-slate-950 via-slate-900 to-black" />
        <div className="absolute top-20 left-1/4 w-96 h-96 bg-amber-600/5 rounded-full blur-3xl" />
        <div className="absolute bottom-32 right-1/3 w-80 h-80 bg-amber-500/5 rounded-full blur-3xl" />
      </div>

      <div className="relative z-10">
        {/* Top Navigation Bar */}
        {(viewerRole || isOwner) && (
          <div className="border-b border-amber-900/30 bg-slate-950/80 backdrop-blur-md px-4 py-3 sticky top-0 z-50">
            <div className="container mx-auto flex items-center justify-between">
              <Link
                href={
                  viewerRole === "super_admin"
                    ? "/admin/super"
                    : viewerRole === "admin"
                      ? "/admin"
                      : isOwner
                        ? "/dashboard/hotel"
                        : "/"
                }
                className="inline-flex items-center gap-2 text-xs font-medium text-amber-200/80 hover:text-amber-100 transition-colors"
              >
                <ArrowLeft className="h-4 w-4" />
                {viewerRole === "super_admin"
                  ? "Back to Super Admin"
                  : viewerRole === "admin"
                    ? "Back to Admin"
                    : isOwner
                      ? "Back to Menu Studio"
                      : "Back to Tapiwal"}
              </Link>
              <span className="text-[11px] text-amber-200/50">Guest Digital Menu</span>
            </div>
          </div>
        )}

        {/* Compact Luxury Hero Section */}
        <div className="pt-14 pb-10 px-4 text-center border-b border-amber-600/15">
          <div className="container mx-auto max-w-4xl">
            {hotelMenu?.logo_url && (
              <div className="mb-6 flex justify-center">
                <img
                  src={hotelMenu.logo_url}
                  alt={hotelMenu.hotel_name}
                  className="h-28 w-28 sm:h-32 sm:w-32 rounded-3xl object-cover shadow-2xl border border-amber-500/30"
                />
              </div>
            )}

            <h1 className="text-4xl sm:text-6xl font-serif font-light text-white mb-4 tracking-tight leading-tight">
              {hotelMenu?.hotel_name || user.full_name}
            </h1>

            {hotelMenu?.description && (
              <p className="text-base sm:text-lg text-amber-100/65 max-w-2xl mx-auto font-light leading-relaxed mb-6">
                {hotelMenu.description}
              </p>
            )}

            <div className="flex flex-wrap justify-center gap-4 sm:gap-6 text-xs sm:text-sm text-amber-100/70">
              {user.phone && (
                <a href={`tel:${user.phone}`} className="flex items-center gap-2 hover:text-amber-300 transition-colors">
                  <Phone className="w-4 h-4 text-amber-500" />
                  <span>{user.phone}</span>
                </a>
              )}
              {user.location && (
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-amber-500" />
                  <span>{user.location}</span>
                </div>
              )}
              {user.email && (
                <a href={`mailto:${user.email}`} className="flex items-center gap-2 hover:text-amber-300 transition-colors">
                  <Mail className="w-4 h-4 text-amber-500" />
                  <span>{user.email}</span>
                </a>
              )}
              {user.website && (
                <a
                  href={user.website.startsWith("http") ? user.website : `https://${user.website}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 hover:text-amber-300 transition-colors"
                >
                  <Globe className="w-4 h-4 text-amber-500" />
                  <span>Website</span>
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Menu Controls & Category Dropdown Section */}
        <div className="py-10 px-4">
          <div className="container mx-auto max-w-7xl space-y-8">
            <div className="rounded-2xl border border-amber-600/20 bg-white/5 backdrop-blur-md p-4 sm:p-5 space-y-4">
              <div className="grid gap-3 md:grid-cols-12 items-center">
                {/* Search Input */}
                <div className="relative md:col-span-6">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-amber-400/70" />
                  <input
                    type="text"
                    placeholder="Search dishes, drinks, or ingredients..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full h-11 pl-10 pr-4 bg-black/40 border border-amber-600/30 rounded-xl text-sm text-white placeholder-amber-100/40 focus:outline-none focus:border-amber-500"
                  />
                </div>

                {/* Category Dropdown Selector */}
                <div className="relative md:col-span-4">
                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    aria-label="Select menu category"
                    className="w-full h-11 appearance-none pl-4 pr-10 bg-black/40 border border-amber-600/30 rounded-xl text-sm text-white focus:outline-none focus:border-amber-500 cursor-pointer"
                  >
                    <option value="all" className="bg-slate-900 text-white">
                      All Categories ({categories.length})
                    </option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id} className="bg-slate-900 text-white">
                        {cat.name} ({menuItems.filter((i) => i.category_id === cat.id).length})
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-amber-400" />
                </div>

                {/* Saved Favorites Toggle */}
                <div className="md:col-span-2">
                  <button
                    type="button"
                    onClick={() => setShowFavoritesOnly((prev) => !prev)}
                    className={`w-full h-11 px-3 rounded-xl border text-xs sm:text-sm font-medium flex items-center justify-center gap-2 transition-all ${
                      showFavoritesOnly
                        ? "bg-amber-600 text-white border-amber-500"
                        : "bg-black/40 text-amber-100/80 border-amber-600/30 hover:bg-white/10"
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${showFavoritesOnly ? "fill-white" : "text-amber-400"}`} />
                    Saved ({favorites.size})
                  </button>
                </div>
              </div>

              {/* Quick Category Pills */}
              {categories.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setSelectedCategory("all")}
                    className={`px-4 py-1.5 rounded-full text-xs transition-all ${
                      selectedCategory === "all"
                        ? "bg-amber-600 text-white font-medium shadow-md shadow-amber-600/30"
                        : "bg-white/5 text-amber-100/75 border border-amber-600/20 hover:bg-white/10"
                    }`}
                  >
                    All Categories
                  </button>
                  {categories.map((category) => (
                    <button
                      key={category.id}
                      type="button"
                      onClick={() => setSelectedCategory(category.id)}
                      className={`px-4 py-1.5 rounded-full text-xs transition-all ${
                        selectedCategory === category.id
                          ? "bg-amber-600 text-white font-medium shadow-md shadow-amber-600/30"
                          : "bg-white/5 text-amber-100/75 border border-amber-600/20 hover:bg-white/10"
                      }`}
                    >
                      {category.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Category Dropdown Accordions & Menu Item Lists */}
            {totalMatchingItems > 0 ? (
              <div className="space-y-6">
                {groupedSections.map(({ category, items }) => {
                  const isExpanded =
                    selectedCategory !== "all" ||
                    Boolean(searchQuery.trim()) ||
                    expandedCategories.has(category.id)

                  return (
                    <section
                      key={category.id}
                      className="rounded-2xl border border-amber-600/20 bg-white/[0.02] overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => toggleCategorySection(category.id)}
                        className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left bg-white/[0.03] hover:bg-white/[0.06] transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <h2 className="text-xl sm:text-2xl font-serif font-medium text-amber-200">
                              {category.name}
                            </h2>
                            <span className="px-2.5 py-0.5 rounded-full text-xs bg-amber-600/20 text-amber-300 border border-amber-500/25">
                              {items.length} item{items.length === 1 ? "" : "s"}
                            </span>
                          </div>
                          {category.description && (
                            <p className="text-xs sm:text-sm text-amber-100/55 mt-1 font-light">
                              {category.description}
                            </p>
                          )}
                        </div>
                        {selectedCategory === "all" && !searchQuery.trim() && (
                          <span className="shrink-0 p-1.5 rounded-full bg-white/5 text-amber-300">
                            {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                          </span>
                        )}
                      </button>

                      {isExpanded && (
                        <div className="p-5">
                          {items.length > 0 ? (
                            <div className="grid gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                              {items.map(renderMenuItemCard)}
                            </div>
                          ) : (
                            <p className="text-sm text-amber-100/50 text-center py-4">
                              No items in this category yet.
                            </p>
                          )}
                        </div>
                      )}
                    </section>
                  )
                })}
              </div>
            ) : (
              <div className="text-center py-20 rounded-2xl border border-amber-600/15 bg-white/[0.02]">
                <UtensilsCrossed className="w-10 h-10 text-amber-500/40 mx-auto mb-3" />
                <p className="text-lg text-amber-100/60 font-light">
                  {categories.length === 0
                    ? "Menu is currently being prepared."
                    : "No menu items match your selection."}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <footer className="border-t border-amber-600/15 py-10 px-4 text-center">
          <p className="text-xs text-amber-100/40 font-light">
            Powered by Tapiwal Digital Menu • {hotelMenu?.hotel_name || user.full_name}
          </p>
        </footer>
      </div>
    </div>
  )
}
