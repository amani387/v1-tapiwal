"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Loader2 } from "lucide-react"

export function DeactivateAccountButton() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  const handleDeactivate = async () => {
    const confirmed = confirm(
      "Are you sure you want to deactivate your account? Your public card will be hidden until an administrator reactivates it.",
    )
    if (!confirmed) return

    setLoading(true)
    try {
      const response = await fetch("/api/account/deactivate", { method: "POST" })
      const data = await response.json()
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Failed to deactivate account")
      }
      router.push("/auth/login")
      router.refresh()
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to deactivate account")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Button variant="destructive" size="sm" onClick={handleDeactivate} disabled={loading} className="gap-2">
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {loading ? "Deactivating..." : "Deactivate Account"}
    </Button>
  )
}
