import { NextResponse } from "next/server"

export async function POST() {
  return NextResponse.json(
    { error: "Deprecated endpoint. Use /api/admin/generate-invitation." },
    { status: 410 },
  )
}
