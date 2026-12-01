"use client"

import type React from "react"
import { useState, useEffect, Suspense } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { PasswordInput } from "@/components/ui/password-input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Zap, Building2, User, UtensilsCrossed, CheckCircle2, Ticket, AlertCircle, Lock, LogOut } from "lucide-react"

const ACCOUNT_LEVEL_OPTIONS = [
  {
    value: "individual" as const,
    label: "Individual",
    description: "Personal digital NFC business card",
    icon: User,
  },
  {
    value: "company" as const,
    label: "Company",
    description: "Corporate organization & team cards",
    icon: Building2,
  },
  {
    value: "hotel" as const,
    label: "Hotel / Menu",
    description: "Hospitality & digital QR/NFC menu",
    icon: UtensilsCrossed,
  },
]

function SignUpForm() {
  const [fullName, setFullName] = useState("")
  const [companyName, setCompanyName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [repeatPassword, setRepeatPassword] = useState("")
  const [accountType, setAccountType] = useState<"individual" | "company" | "hotel">("individual")
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [inviteValid, setInviteValid] = useState<boolean | null>(null)
  const [inviteData, setInviteData] = useState<any>(null)
  const [activeSessionEmail, setActiveSessionEmail] = useState<string | null>(null)
  const router = useRouter()
  const searchParams = useSearchParams()
  const inviteCode = searchParams.get("invite")

  // Detect if another user is currently signed in when opening an invitation link
  useEffect(() => {
    const checkSession = async () => {
      const supabase = createClient()
      const { data } = await supabase.auth.getUser()
      if (data?.user?.email) {
        setActiveSessionEmail(data.user.email)
      }
    }
    checkSession()
  }, [])

  const handleSignOutCurrent = async () => {
    const supabase = createClient()
    await supabase.auth.signOut()
    setActiveSessionEmail(null)
    router.refresh()
  }

  // Check invitation validity if code is present via server API (reads linked order pre-fill too)
  useEffect(() => {
    if (inviteCode) {
      const validateInvite = async () => {
        try {
          const response = await fetch(`/api/invitations/validate?code=${encodeURIComponent(inviteCode.trim())}`)
          const result = await response.json()

          if (!result.valid || !result.invitation) {
            setInviteValid(false)
            setError(result.error || "Invitation code is invalid.")
            return
          }

          const data = result.invitation
          setInviteValid(true)
          setInviteData(data)
          if (data.email) setEmail(data.email)
          if (data.full_name) setFullName((prev) => prev || data.full_name)
          if (data.company_name) setCompanyName((prev) => prev || data.company_name)
          const invitedType = typeof data.account_type === "string" ? data.account_type.trim().toLowerCase() : ""
          if (["individual", "company", "hotel"].includes(invitedType)) {
            setAccountType(invitedType as "individual" | "company" | "hotel")
          }
        } catch (err) {
          console.error("Error validating invite:", err)
          setInviteValid(false)
          setError("Unable to validate invitation link.")
        }
      }

      validateInvite()
    }
  }, [inviteCode])

  const invitedAccountType =
    inviteValid === true && typeof inviteData?.account_type === "string"
      ? (inviteData.account_type.trim().toLowerCase() as "individual" | "company" | "hotel")
      : null
  const isAccountTypeLocked = Boolean(
    invitedAccountType && ["individual", "company", "hotel"].includes(invitedAccountType)
  )
  const effectiveAccountType = isAccountTypeLocked && invitedAccountType ? invitedAccountType : accountType
  const selectedAccountOption =
    ACCOUNT_LEVEL_OPTIONS.find((opt) => opt.value === effectiveAccountType) || ACCOUNT_LEVEL_OPTIONS[0]

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)

    if (password !== repeatPassword) {
      setError("Passwords do not match")
      setIsLoading(false)
      return
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters")
      setIsLoading(false)
      return
    }

    if (effectiveAccountType === "company" && !companyName.trim()) {
      setError("Please provide a Company Name")
      setIsLoading(false)
      return
    }

    try {
      const supabase = createClient()

      const { data: authData, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo:
            process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL || `${window.location.origin}/dashboard`,
          data: {
            full_name: fullName,
            account_type: effectiveAccountType,
            company: effectiveAccountType === "company" ? companyName : undefined,
            role: "user",
          },
        },
      })

      if (signUpError) throw signUpError

      const userId = authData.user?.id
      if (userId) {
        const setupResponse = await fetch("/api/auth/complete-signup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId,
            email,
            fullName,
            accountType: effectiveAccountType,
            companyName: effectiveAccountType === "company" ? companyName : undefined,
            inviteCode: inviteData?.code || inviteCode || undefined,
          }),
        })

        if (!setupResponse.ok) {
          const setupErr = await setupResponse.json().catch(() => ({}))
          throw new Error(setupErr.error || "Failed to initialize account setup")
        }
      }

      router.push("/auth/sign-up-success")
    } catch (error: unknown) {
      setError(error instanceof Error ? error.message : "An error occurred during registration")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen w-full items-center justify-center p-6 md:p-10">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center gap-2">
          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary">
              <Zap className="h-6 w-6 text-primary-foreground" />
            </div>
            <span className="text-2xl font-bold">Tapiwal</span>
          </Link>
        </div>

        <Card className="border-border/60 shadow-lg">
          <CardHeader>
            <CardTitle className="text-2xl">Create Your Account</CardTitle>
            <CardDescription>Get started with your digital NFC business card</CardDescription>

            {/* Invitation Code Banner */}
            {activeSessionEmail && (
              <div className="pt-2">
                <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-800 dark:text-amber-200">
                  <span className="min-w-0 truncate">
                    Signed in as <strong>{activeSessionEmail}</strong>
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleSignOutCurrent}
                    className="h-7 shrink-0 gap-1 text-xs border-amber-500/40"
                  >
                    <LogOut className="h-3 w-3" />
                    Sign out
                  </Button>
                </div>
              </div>
            )}
            {inviteCode && (
              <div className="pt-2">
                {inviteValid === true ? (
                  <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-xs text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span>Verified invitation code applied: <strong>{inviteCode}</strong></span>
                  </div>
                ) : inviteValid === false ? (
                  <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-2.5 text-xs text-destructive">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{error || "Invalid invitation code."}</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/50 p-2.5 text-xs text-muted-foreground">
                    <Ticket className="h-4 w-4 shrink-0" />
                    <span>Validating invitation code {inviteCode}...</span>
                  </div>
                )}
              </div>
            )}
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSignUp}>
              <div className="flex flex-col gap-5">
                {/* Account Type Selector */}
                <div className="grid gap-2">
                  <Label className="text-sm font-semibold">Account Level</Label>
                  {inviteCode && inviteValid === null ? (
                    <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/40 p-3.5 text-sm text-muted-foreground">
                      <Ticket className="h-5 w-5 shrink-0 animate-pulse" />
                      <span>Loading your invited account level...</span>
                    </div>
                  ) : isAccountTypeLocked ? (
                    <div className="flex items-center justify-between gap-3 rounded-xl border-2 border-primary bg-primary/10 p-3.5 text-primary">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/15">
                          <selectedAccountOption.icon className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold leading-tight">{selectedAccountOption.label}</p>
                          <p className="text-xs text-muted-foreground truncate">{selectedAccountOption.description}</p>
                        </div>
                      </div>
                      <Badge variant="secondary" className="shrink-0 gap-1 text-[11px] font-medium">
                        <Lock className="h-3 w-3" />
                        Invited
                      </Badge>
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2">
                      {ACCOUNT_LEVEL_OPTIONS.map((option) => {
                        const Icon = option.icon
                        const isSelected = accountType === option.value
                        return (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() => setAccountType(option.value)}
                            className={`flex flex-col items-center gap-1.5 rounded-xl border-2 p-3 transition-all ${
                              isSelected
                                ? "border-primary bg-primary/10 text-primary font-semibold"
                                : "border-border hover:border-primary/40 text-muted-foreground"
                            }`}
                          >
                            <Icon className="h-5 w-5" />
                            <span className="text-xs">{option.label}</span>
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>

                {/* Company Name if Company Type */}
                {effectiveAccountType === "company" && (
                  <div className="grid gap-2 animate-in fade-in duration-300">
                    <Label htmlFor="companyName">Company / Organization Name</Label>
                    <Input
                      id="companyName"
                      type="text"
                      placeholder="Acme Corporation"
                      required
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                    />
                  </div>
                )}

                <div className="grid gap-2">
                  <Label htmlFor="fullName">Full Name</Label>
                  <Input
                    id="fullName"
                    type="text"
                    placeholder="John Doe"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="you@example.com"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="password">Password</Label>
                  <PasswordInput
                    id="password"
                    placeholder="Create a strong password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="repeat-password">Confirm Password</Label>
                  <PasswordInput
                    id="repeat-password"
                    placeholder="Confirm your password"
                    required
                    value={repeatPassword}
                    onChange={(e) => setRepeatPassword(e.target.value)}
                  />
                </div>

                {error && <div className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}

                <Button type="submit" className="w-full mt-2 font-semibold" disabled={isLoading}>
                  {isLoading ? "Creating account..." : "Complete Registration"}
                </Button>
              </div>

              <div className="mt-5 text-center text-sm">
                Already have an account?{" "}
                <Link href="/auth/login" className="font-semibold text-primary underline underline-offset-4">
                  Login
                </Link>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default function SignUpPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center">Loading registration...</div>}>
      <SignUpForm />
    </Suspense>
  )
}
