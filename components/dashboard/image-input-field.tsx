"use client"

import { useRef, useState } from "react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { ImagePlus, Trash2, Loader2 } from "lucide-react"

interface ImageInputFieldProps {
  id: string
  label: string
  value: string
  onChange: (val: string) => void
  placeholder?: string
  helperText?: string
}

/**
 * Compresses a selected image file into a crisp JPEG data URL so hotel owners
 * can upload photos directly without requiring external object storage setup.
 */
async function compressImageFile(file: File, maxDimension = 900, quality = 0.8): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        let { width, height } = img
        if (width > maxDimension || height > maxDimension) {
          const ratio = Math.min(maxDimension / width, maxDimension / height)
          width = Math.round(width * ratio)
          height = Math.round(height * ratio)
        }
        const canvas = document.createElement("canvas")
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext("2d")
        if (!ctx) {
          reject(new Error("Could not initialize image canvas"))
          return
        }
        ctx.drawImage(img, 0, 0, width, height)
        resolve(canvas.toDataURL("image/jpeg", quality))
      }
      img.onerror = () => reject(new Error("Invalid image file"))
      img.src = String(reader.result)
    }
    reader.onerror = () => reject(new Error("Failed to read file"))
    reader.readAsDataURL(file)
  })
}

export function ImageInputField({
  id,
  label,
  value,
  onChange,
  placeholder = "https://example.com/photo.jpg",
  helperText = "Upload a photo from your device or paste a direct image URL.",
}: ImageInputFieldProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [processing, setProcessing] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploadError(null)
    setProcessing(true)
    try {
      const dataUrl = await compressImageFile(file)
      onChange(dataUrl)
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Failed to load image")
    } finally {
      setProcessing(false)
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>

      <div className="flex flex-col sm:flex-row gap-2">
        <Input
          id={id}
          type="text"
          placeholder={placeholder}
          value={value.startsWith("data:") ? "" : value}
          onChange={(e) => onChange(e.target.value)}
          className="flex-1"
        />

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />

        <Button
          type="button"
          variant="outline"
          onClick={() => fileInputRef.current?.click()}
          disabled={processing}
          className="gap-1.5 shrink-0"
        >
          {processing ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
          {processing ? "Loading..." : "Upload Photo"}
        </Button>

        {value && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => onChange("")}
            title="Remove image"
            className="shrink-0 text-muted-foreground hover:text-destructive"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        )}
      </div>

      {uploadError && <p className="text-xs text-destructive">{uploadError}</p>}

      {value ? (
        <div className="flex items-center gap-3 rounded-lg border border-border/60 bg-muted/30 p-2">
          <img
            src={value}
            alt="Preview"
            className="h-14 w-14 rounded-md object-cover border border-border/50 shrink-0"
          />
          <p className="text-xs text-muted-foreground truncate">
            {value.startsWith("data:") ? "Uploaded image ready" : value}
          </p>
        </div>
      ) : (
        <p className="text-[11px] text-muted-foreground">{helperText}</p>
      )}
    </div>
  )
}
