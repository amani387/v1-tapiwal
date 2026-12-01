import { type NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"

function generateTapId(): string {
  const chars = "0123456789ABCDEF"
  let result = "tap_"
  for (let i = 0; i < 8; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return result
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { userId, email, fullName, accountType, companyName, inviteCode } = body

    if (!userId || !email) {
      return NextResponse.json({ error: "Missing required user details" }, { status: 400 })
    }

    const adminClient = createAdminClient()

    // Verify user actually exists in Supabase Auth and email matches
    const { data: authUserResult, error: authUserError } = await adminClient.auth.admin.getUserById(userId)
    if (authUserError || !authUserResult?.user) {
      return NextResponse.json({ error: "Auth user not found" }, { status: 404 })
    }

    if (authUserResult.user.email?.toLowerCase() !== String(email).toLowerCase()) {
      return NextResponse.json({ error: "User verification failed" }, { status: 403 })
    }

    // Resolve invitation if supplied
    let invite: any = null
    let resolvedAccountType = ["individual", "company", "hotel"].includes(accountType)
      ? accountType
      : "individual"
    let numberOfCards = 1

    if (inviteCode) {
      const { data: inv } = await adminClient
        .from("invitations")
        .select("*")
        .eq("code", String(inviteCode).trim())
        .maybeSingle()

      if (inv && !inv.used) {
        invite = inv
        if (["individual", "company", "hotel"].includes(inv.account_type)) {
          resolvedAccountType = inv.account_type
        }
        numberOfCards = inv.number_of_cards || 1
      }
    }

    // Fetch linked order if available
    let linkedOrder: any = null
    if (invite?.order_id) {
      const { data: ord } = await adminClient
        .from("orders")
        .select("*")
        .eq("id", invite.order_id)
        .maybeSingle()
      linkedOrder = ord
      if (ord?.number_of_cards) {
        numberOfCards = ord.number_of_cards
      }
    }

    // 1. Ensure public.users profile is properly configured with customer role = 'user' and is_admin = false
    const { data: existingProfile } = await adminClient
      .from("users")
      .select("id, unique_id, role")
      .eq("id", userId)
      .maybeSingle()

    const safeTapId =
      existingProfile?.unique_id && existingProfile.unique_id.startsWith("tap_")
        ? existingProfile.unique_id
        : generateTapId()

    const resolvedCompanyName =
      resolvedAccountType === "company"
        ? (companyName || linkedOrder?.company_name || `${fullName} Organization`).trim()
        : null

    if (existingProfile) {
      await adminClient
        .from("users")
        .update({
          full_name: fullName || authUserResult.user.user_metadata?.full_name || "User",
          account_type: resolvedAccountType,
          company: resolvedCompanyName,
          phone: linkedOrder?.phone || undefined,
          role: existingProfile.role === "super_admin" ? "super_admin" : "user",
          is_admin: existingProfile.role === "super_admin",
          is_active: true,
        })
        .eq("id", userId)
    } else {
      await adminClient.from("users").insert({
        id: userId,
        unique_id: safeTapId,
        full_name: fullName || "User",
        email,
        phone: linkedOrder?.phone || null,
        account_type: resolvedAccountType,
        company: resolvedCompanyName,
        role: "user",
        is_admin: false,
        is_active: true,
      })
    }

    // 2. Redeem invitation & advance order status to configuring (not completed before shipping!)
    if (invite?.id) {
      await adminClient
        .from("invitations")
        .update({
          used: true,
          used_by: userId,
          used_at: new Date().toISOString(),
        })
        .eq("id", invite.id)

      if (invite.order_id) {
        const { error: orderErr } = await adminClient
          .from("orders")
          .update({
            status: "configuring",
            user_id: userId,
            updated_at: new Date().toISOString(),
          })
          .eq("id", invite.order_id)

        if (orderErr) {
          await adminClient
            .from("orders")
            .update({
              status: "contacted",
              updated_at: new Date().toISOString(),
            })
            .eq("id", invite.order_id)
        }
      }
    }

    // 3. Provision company record cleanly using admin client (bypasses missing INSERT RLS)
    if (resolvedAccountType === "company") {
      const { data: existingCompany } = await adminClient
        .from("companies")
        .select("id")
        .eq("admin_user_id", userId)
        .maybeSingle()

      if (!existingCompany) {
        const { error: compErr, data: createdCompany } = await adminClient
          .from("companies")
          .insert({
            name: resolvedCompanyName || "My Company",
            admin_user_id: userId,
            email,
            phone: linkedOrder?.phone || null,
            is_active: true,
            card_mode: "individual",
            card_limit: numberOfCards,
            order_id: invite?.order_id || null,
          })
          .select("id")
          .single()

        if (compErr) {
          // Fallback if 015 migration columns haven't been added yet
          const { data: fallbackCompany } = await adminClient
            .from("companies")
            .insert({
              name: resolvedCompanyName || "My Company",
              admin_user_id: userId,
              email,
              phone: linkedOrder?.phone || null,
              is_active: true,
            })
            .select("id")
            .single()

          if (fallbackCompany?.id) {
            await adminClient.from("users").update({ company_id: fallbackCompany.id }).eq("id", userId)
          }
        } else if (createdCompany?.id) {
          await adminClient.from("users").update({ company_id: createdCompany.id }).eq("id", userId)
        }
      }
    }

    // 4. Provision initial hotel menu for hotel tier
    if (resolvedAccountType === "hotel") {
      const { data: existingMenu } = await adminClient
        .from("hotel_menus")
        .select("id")
        .eq("user_id", userId)
        .maybeSingle()

      if (!existingMenu) {
        await adminClient.from("hotel_menus").insert({
          user_id: userId,
          hotel_name: linkedOrder?.company_name || `${fullName}'s Hotel Menu`,
          description: "This is your default menu. Add categories and items to get started.",
        })
      }
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error completing signup:", error)
    return NextResponse.json({ error: "Failed to complete account setup" }, { status: 500 })
  }
}
