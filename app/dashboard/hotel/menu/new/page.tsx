"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { DashboardHeader } from "@/components/dashboard/dashboard-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"
import { ImageInputField } from "@/components/dashboard/image-input-field"
import { ArrowLeft } from "lucide-react"
import Link from "next/link"

export default function NewMenuItemPage() {
  const router = useRouter()

  const [user, setUser] = useState<any>(null)
  const [categories, setCategories] = useState<any[]>([])
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [price, setPrice] = useState("")
  const [imageUrl, setImageUrl] = useState("")
  const [categoryId, setCategoryId] = useState<string>("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const supabase = createClient()
    async function fetchData() {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser()
      if (authError || !user) {
        router.push("/auth/login")
        return
      }
      setUser(user)

      const { data: profile } = await supabase.from("users").select("*").eq("id", user.id).single()
      if (profile?.account_type !== "hotel") {
        router.push("/dashboard")
        return
      }

      const { data: menu } = await supabase.from("hotel_menus").select("*").eq("user_id", user.id).single()
      const { data: cats } = await supabase
        .from("menu_categories")
        .select("*")
        .eq("menu_id", menu?.id || "")
        .order("display_order", { ascending: true })
      setCategories(cats || [])
      if (cats && cats.length > 0) setCategoryId(cats[0].id)
    }

    fetchData()
  }, [router])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      const response = await fetch("/api/hotel/menu-items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categoryId,
          name,
          description,
          price,
          imageUrl,
          isAvailable: true,
        }),
      })

      const data = await response.json()
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Failed to create menu item")
      }

      router.push("/dashboard/hotel/menu")
    } catch (err: any) {
      setError(err.message || "Failed to create menu item")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <DashboardHeader user={user} />

      <main className="flex-1 bg-muted/30">
        <div className="mx-auto container py-8">
          <Link
            href="/dashboard/hotel"
            className="mb-4 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Hotel Menu Studio
          </Link>

          <Card className="max-w-lg mx-auto">
            <CardHeader>
              <CardTitle>Add New Menu Item</CardTitle>
            </CardHeader>
            <CardContent>
              <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
                <div className="grid gap-2">
                  <Label htmlFor="category">Category</Label>
                  <select
                    id="category"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    required
                    className="h-10 rounded-md border border-input bg-background px-3 py-1.5 text-sm"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="name">Item Name</Label>
                  <Input
                    id="name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="price">Price ($)</Label>
                  <Input
                    id="price"
                    type="number"
                    step="0.01"
                    min={0}
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    required
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>

                <ImageInputField
                  id="imageUrl"
                  label="Dish / Item Photo (Optional)"
                  value={imageUrl}
                  onChange={setImageUrl}
                />

                {error && <p className="text-destructive text-sm">{error}</p>}

                <Button type="submit" disabled={loading || categories.length === 0}>
                  {loading ? "Adding..." : "Add Menu Item"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  )
}
