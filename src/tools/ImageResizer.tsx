import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRight,
  Download,
  Image as ImageIcon,
  Lock,
  RotateCcw,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react'
import type { ToolComponentProps } from '../types/tool'

type OutputFormat = 'image/png' | 'image/jpeg' | 'image/webp'

interface FormatOption {
  mime: OutputFormat
  label: string
  ext: string
  supportsQuality: boolean
}

const FORMAT_OPTIONS: FormatOption[] = [
  { mime: 'image/png', label: 'PNG', ext: 'png', supportsQuality: false },
  { mime: 'image/jpeg', label: 'JPEG', ext: 'jpg', supportsQuality: true },
  { mime: 'image/webp', label: 'WebP', ext: 'webp', supportsQuality: true },
]

const SCALE_PRESETS = [0.25, 0.5, 0.75, 1] as const
const MAX_DIMENSION = 10000

const CHECKERBOARD_DATA_URI =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='20' height='20' viewBox='0 0 20 20'%3E%3Crect width='10' height='10' fill='%231A1515'/%3E%3Crect x='10' y='10' width='10' height='10' fill='%231A1515'/%3E%3C/svg%3E\")"

interface SourceImage {
  name: string
  mime: string
  size: number
  width: number
  height: number
  objectUrl: string
  element: HTMLImageElement
}

interface RenderedOutput {
  blob: Blob
  url: string
  size: number
  width: number
  height: number
  format: OutputFormat
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  const value = bytes / 1024 ** exponent
  return `${value >= 100 || exponent === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[exponent]}`
}

function clampDimension(value: number): number {
  if (!Number.isFinite(value)) return 1
  return Math.min(MAX_DIMENSION, Math.max(1, Math.round(value)))
}

function getBaseFilename(filename: string): string {
  const dotIndex = filename.lastIndexOf('.')
  return dotIndex > 0 ? filename.slice(0, dotIndex) : filename
}

function getDefaultFormat(mime: string): OutputFormat {
  if (mime === 'image/jpeg') return 'image/jpeg'
  if (mime === 'image/webp') return 'image/webp'
  return 'image/png'
}

function isSupportedImageFile(file: File): boolean {
  if (file.type.startsWith('image/')) return true
  return /\.(png|jpe?g|webp|gif|svg|bmp|avif)$/i.test(file.name)
}

export function ImageResizer({ initialFile, onConsumeInitialFile }: ToolComponentProps) {
  const [source, setSource] = useState<SourceImage | null>(null)
  const [width, setWidth] = useState<number>(0)
  const [height, setHeight] = useState<number>(0)
  const [widthInput, setWidthInput] = useState<string>('')
  const [heightInput, setHeightInput] = useState<string>('')
  const [aspectLocked, setAspectLocked] = useState<boolean>(true)
  const [format, setFormat] = useState<OutputFormat>('image/png')
  const [quality, setQuality] = useState<number>(85)
  const [output, setOutput] = useState<RenderedOutput | null>(null)
  const [isDragging, setIsDragging] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const sourceUrlRef = useRef<string | null>(null)
  const outputUrlRef = useRef<string | null>(null)
  const renderSeqRef = useRef<number>(0)
  const consumedInitialRef = useRef<File | null>(null)

  const selectedFormat = useMemo(
    () => FORMAT_OPTIONS.find((option) => option.mime === format) ?? FORMAT_OPTIONS[0],
    [format],
  )

  const revokeSourceUrl = useCallback(() => {
    if (sourceUrlRef.current) {
      URL.revokeObjectURL(sourceUrlRef.current)
      sourceUrlRef.current = null
    }
  }, [])

  const revokeOutputUrl = useCallback(() => {
    if (outputUrlRef.current) {
      URL.revokeObjectURL(outputUrlRef.current)
      outputUrlRef.current = null
    }
  }, [])

  useEffect(() => {
    return () => {
      revokeSourceUrl()
      revokeOutputUrl()
    }
  }, [revokeSourceUrl, revokeOutputUrl])

  const loadImageFile = useCallback(
    (file: File) => {
      if (!isSupportedImageFile(file)) {
        setError('Please select a valid image file (PNG, JPEG, WebP, GIF, SVG, etc.).')
        return
      }

      const objectUrl = URL.createObjectURL(file)
      const img = new window.Image()

      img.onload = () => {
        revokeSourceUrl()
        sourceUrlRef.current = objectUrl

        const nextWidth = clampDimension(img.naturalWidth)
        const nextHeight = clampDimension(img.naturalHeight)

        setError(null)
        setSource({
          name: file.name,
          mime: file.type || 'image/png',
          size: file.size,
          width: nextWidth,
          height: nextHeight,
          objectUrl,
          element: img,
        })
        setWidth(nextWidth)
        setHeight(nextHeight)
        setWidthInput(String(nextWidth))
        setHeightInput(String(nextHeight))
        setFormat(getDefaultFormat(file.type))
      }

      img.onerror = () => {
        URL.revokeObjectURL(objectUrl)
        setError('Could not decode this image file. Try a different PNG, JPEG, or WebP file.')
      }

      img.src = objectUrl
    },
    [revokeSourceUrl],
  )

  useEffect(() => {
    if (!initialFile || consumedInitialRef.current === initialFile) return
    const timer = window.setTimeout(() => {
      if (consumedInitialRef.current === initialFile) return
      consumedInitialRef.current = initialFile
      loadImageFile(initialFile)
      onConsumeInitialFile?.()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [initialFile, loadImageFile, onConsumeInitialFile])

  useEffect(() => {
    if (!source || width < 1 || height < 1) return

    const requestId = ++renderSeqRef.current

    const timerId = window.setTimeout(() => {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height

      const ctx = canvas.getContext('2d')
      if (!ctx) {
        setError('Canvas 2D context is unavailable in this browser.')
        return
      }

      if (format === 'image/jpeg') {
        ctx.fillStyle = '#FFFFFF'
        ctx.fillRect(0, 0, width, height)
      }

      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(source.element, 0, 0, width, height)

      const qualityParam = selectedFormat.supportsQuality ? quality / 100 : undefined

      canvas.toBlob(
        (blob) => {
          if (requestId !== renderSeqRef.current) return
          if (!blob) {
            setError('Failed to encode the resized image.')
            return
          }

          const url = URL.createObjectURL(blob)
          revokeOutputUrl()
          outputUrlRef.current = url

          setOutput({
            blob,
            url,
            size: blob.size,
            width,
            height,
            format,
          })
        },
        format,
        qualityParam,
      )
    }, 60)

    return () => {
      window.clearTimeout(timerId)
    }
  }, [source, width, height, format, quality, selectedFormat.supportsQuality, revokeOutputUrl])

  const handleWidthChange = (raw: string) => {
    setWidthInput(raw)
    const parsed = Number.parseInt(raw, 10)
    if (!Number.isFinite(parsed) || parsed < 1) return

    const clampedWidth = clampDimension(parsed)
    setWidth(clampedWidth)

    if (aspectLocked && source) {
      const ratio = source.width / source.height
      const nextHeight = clampDimension(clampedWidth / ratio)
      setHeight(nextHeight)
      setHeightInput(String(nextHeight))
    }
  }

  const handleHeightChange = (raw: string) => {
    setHeightInput(raw)
    const parsed = Number.parseInt(raw, 10)
    if (!Number.isFinite(parsed) || parsed < 1) return

    const clampedHeight = clampDimension(parsed)
    setHeight(clampedHeight)

    if (aspectLocked && source) {
      const ratio = source.width / source.height
      const nextWidth = clampDimension(clampedHeight * ratio)
      setWidth(nextWidth)
      setWidthInput(String(nextWidth))
    }
  }

  const handleDimensionBlur = () => {
    setWidthInput(String(width))
    setHeightInput(String(height))
  }

  const handleToggleAspectLock = () => {
    const nextLocked = !aspectLocked
    setAspectLocked(nextLocked)

    if (nextLocked && source && width >= 1) {
      const ratio = source.width / source.height
      const syncedHeight = clampDimension(width / ratio)
      setHeight(syncedHeight)
      setHeightInput(String(syncedHeight))
    }
  }

  const handleScalePreset = (factor: number) => {
    if (!source) return
    const nextWidth = clampDimension(source.width * factor)
    const nextHeight = clampDimension(source.height * factor)
    setWidth(nextWidth)
    setHeight(nextHeight)
    setWidthInput(String(nextWidth))
    setHeightInput(String(nextHeight))
  }

  const handleClear = () => {
    renderSeqRef.current += 1
    revokeSourceUrl()
    revokeOutputUrl()
    setSource(null)
    setOutput(null)
    setWidth(0)
    setHeight(0)
    setWidthInput('')
    setHeightInput('')
    setError(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleDownload = () => {
    if (!source || !output) return
    const base = getBaseFilename(source.name)
    const filename = `${base}-${output.width}x${output.height}.${selectedFormat.ext}`

    const link = document.createElement('a')
    link.href = output.url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.stopPropagation()
    setIsDragging(false)
    const file = event.dataTransfer.files?.[0]
    if (file) {
      loadImageFile(file)
    }
  }

  const sizeDeltaPercent = useMemo(() => {
    if (!source || !output || source.size === 0) return null
    return ((output.size - source.size) / source.size) * 100
  }, [source, output])

  const isConvertingPngToJpeg =
    source?.mime === 'image/png' && format === 'image/jpeg'

  return (
    <div className="space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) loadImageFile(file)
          event.target.value = ''
        }}
      />

      {error && (
        <div className="rounded-xl border border-[#E11D48] bg-[#1A1515] px-4 py-3 text-xs font-medium text-[#F5ECEC]">
          {error}
        </div>
      )}

      {!source ? (
        <div
          role="button"
          tabIndex={0}
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault()
              fileInputRef.current?.click()
            }
          }}
          onDragEnter={(event) => {
            event.preventDefault()
            setIsDragging(true)
          }}
          onDragOver={(event) => {
            event.preventDefault()
            setIsDragging(true)
          }}
          onDragLeave={(event) => {
            event.preventDefault()
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
              setIsDragging(false)
            }
          }}
          onDrop={handleDrop}
          className={`flex min-h-[320px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-12 text-center transition-colors ${
            isDragging
              ? 'border-[#E5B94B] bg-[#221C1C]'
              : 'border-[#332727] bg-[#1A1515] hover:border-[#E5B94B]'
          }`}
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E5B94B] text-[#110E0E]">
            <Upload className="h-6 w-6" />
          </span>
          <h2 className="mt-4 text-base font-semibold text-[#FFFFFF]">
            Drop an image here, or click to upload
          </h2>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#A3AAB5]">
            Supports PNG, JPEG, WebP, GIF, and SVG. Processing runs privately in your browser with
            zero uploads.
          </p>
          <span className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#E5B94B] px-4 py-2 text-xs font-semibold text-[#110E0E]">
            <ImageIcon className="h-3.5 w-3.5" />
            Choose Image
          </span>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Controls Column */}
          <div className="space-y-4 lg:col-span-5">
            <section
              onDragEnter={(event) => {
                event.preventDefault()
                setIsDragging(true)
              }}
              onDragOver={(event) => {
                event.preventDefault()
                setIsDragging(true)
              }}
              onDragLeave={(event) => {
                event.preventDefault()
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                  setIsDragging(false)
                }
              }}
              onDrop={handleDrop}
              className={`rounded-xl border bg-[#1A1515] p-4 transition-colors ${
                isDragging ? 'border-[#E5B94B]' : 'border-[#332727]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-[#FFFFFF]">
                    {source.name}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-xs text-[#A3AAB5]">
                    <span>
                      {source.width} × {source.height}
                    </span>
                    <span>•</span>
                    <span>{formatBytes(source.size)}</span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded-lg border border-[#332727] bg-[#110E0E] px-2.5 py-1.5 text-xs font-semibold text-[#F5ECEC] transition-colors hover:border-[#E5B94B] hover:text-[#E5B94B]"
                  >
                    Replace
                  </button>
                  <button
                    type="button"
                    onClick={handleClear}
                    title="Remove image"
                    aria-label="Remove image"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#332727] bg-[#110E0E] text-[#A3AAB5] transition-colors hover:border-[#E11D48] hover:text-[#E11D48]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </section>

            {/* Dimensions & Aspect Lock */}
            <section className="rounded-xl border border-[#332727] bg-[#1A1515] p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A3AAB5]">
                  Dimensions (px)
                </h3>
                <button
                  type="button"
                  onClick={handleToggleAspectLock}
                  aria-pressed={aspectLocked}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                    aspectLocked
                      ? 'border-[#E5B94B] bg-[#E5B94B] text-[#110E0E]'
                      : 'border-[#332727] bg-[#110E0E] text-[#A3AAB5] hover:text-[#FFFFFF]'
                  }`}
                >
                  {aspectLocked ? (
                    <>
                      <Lock className="h-3 w-3" />
                      <span>Aspect Locked</span>
                    </>
                  ) : (
                    <>
                      <Unlock className="h-3 w-3" />
                      <span>Aspect Unlocked</span>
                    </>
                  )}
                </button>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="resizer-width"
                    className="block text-xs font-medium text-[#A3AAB5]"
                  >
                    Width
                  </label>
                  <input
                    id="resizer-width"
                    type="number"
                    min={1}
                    max={MAX_DIMENSION}
                    value={widthInput}
                    onChange={(event) => handleWidthChange(event.target.value)}
                    onBlur={handleDimensionBlur}
                    className="mt-1.5 w-full rounded-lg border border-[#332727] bg-[#110E0E] px-3 py-2 font-mono text-sm text-[#FFFFFF] outline-none transition-colors focus:border-[#E5B94B]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="resizer-height"
                    className="block text-xs font-medium text-[#A3AAB5]"
                  >
                    Height
                  </label>
                  <input
                    id="resizer-height"
                    type="number"
                    min={1}
                    max={MAX_DIMENSION}
                    value={heightInput}
                    onChange={(event) => handleHeightChange(event.target.value)}
                    onBlur={handleDimensionBlur}
                    className="mt-1.5 w-full rounded-lg border border-[#332727] bg-[#110E0E] px-3 py-2 font-mono text-sm text-[#FFFFFF] outline-none transition-colors focus:border-[#E5B94B]"
                  />
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                {SCALE_PRESETS.map((factor) => {
                  const pct = Math.round(factor * 100)
                  const isCurrent =
                    width === clampDimension(source.width * factor) &&
                    height === clampDimension(source.height * factor)
                  return (
                    <button
                      key={factor}
                      type="button"
                      onClick={() => handleScalePreset(factor)}
                      className={`rounded-md border px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors ${
                        isCurrent
                          ? 'border-[#E5B94B] bg-[#E5B94B] text-[#110E0E]'
                          : 'border-[#332727] bg-[#110E0E] text-[#A3AAB5] hover:text-[#FFFFFF]'
                      }`}
                    >
                      {pct === 100 ? (
                        <span className="inline-flex items-center gap-1">
                          <RotateCcw className="h-2.5 w-2.5" />
                          100%
                        </span>
                      ) : (
                        `${pct}%`
                      )}
                    </button>
                  )
                })}
              </div>
            </section>

            {/* Format & Quality */}
            <section className="space-y-4 rounded-xl border border-[#332727] bg-[#1A1515] p-5">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A3AAB5]">
                  Output Format
                </h3>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {FORMAT_OPTIONS.map((option) => {
                    const active = format === option.mime
                    return (
                      <button
                        key={option.mime}
                        type="button"
                        onClick={() => setFormat(option.mime)}
                        className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                          active
                            ? 'border-[#E5B94B] bg-[#E5B94B] text-[#110E0E]'
                            : 'border-[#332727] bg-[#110E0E] text-[#A3AAB5] hover:border-[#4A3939] hover:text-[#FFFFFF]'
                        }`}
                      >
                        {option.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              {selectedFormat.supportsQuality ? (
                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="resizer-quality"
                      className="text-xs font-medium text-[#A3AAB5]"
                    >
                      Quality ({selectedFormat.label})
                    </label>
                    <span className="font-mono text-xs font-semibold text-[#E5B94B]">
                      {quality}%
                    </span>
                  </div>
                  <input
                    id="resizer-quality"
                    type="range"
                    min={1}
                    max={100}
                    value={quality}
                    onChange={(event) => setQuality(Number.parseInt(event.target.value, 10))}
                    className="mt-2 h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-[#332727] accent-[#E5B94B]"
                  />
                  <div className="mt-1 flex justify-between font-mono text-[10px] text-[#A3AAB5]">
                    <span>Smallest</span>
                    <span>Best quality</span>
                  </div>
                </div>
              ) : (
                <p className="rounded-lg border border-[#332727] bg-[#110E0E] px-3 py-2 text-xs text-[#A3AAB5]">
                  PNG uses lossless compression — quality slider applies to JPEG and WebP.
                </p>
              )}

              {format === 'image/jpeg' && (
                <p className="rounded-lg border border-[#E5B94B]/35 bg-[#E5B94B]/10 px-3 py-2 text-xs font-medium text-[#F5ECEC]">
                  {isConvertingPngToJpeg
                    ? 'PNG → JPEG: transparent pixels are filled with solid white (#FFFFFF).'
                    : 'JPEG does not support alpha transparency; transparent areas fill with white.'}
                </p>
              )}
            </section>

            {/* File size comparison & Download */}
            <section className="space-y-4 rounded-xl border border-[#332727] bg-[#1A1515] p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A3AAB5]">
                  File Size Comparison
                </h3>
                {sizeDeltaPercent !== null && (
                  <span
                    className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                      sizeDeltaPercent <= 0
                        ? 'border-[#E5B94B]/45 bg-[#E5B94B]/15 text-[#E5B94B]'
                        : 'border-[#332727] bg-[#110E0E] text-[#F5ECEC]'
                    }`}
                  >
                    {sizeDeltaPercent > 0 ? '+' : ''}
                    {sizeDeltaPercent.toFixed(1)}%
                  </span>
                )}
              </div>

              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-xl border border-[#332727] bg-[#110E0E] p-3.5">
                <div>
                  <div className="text-[11px] text-[#A3AAB5]">Original</div>
                  <div className="mt-0.5 font-mono text-sm font-semibold text-[#FFFFFF]">
                    {formatBytes(source.size)}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-[#A3AAB5]">
                    {source.width}×{source.height}
                  </div>
                </div>

                <ArrowRight className="h-4 w-4 text-[#A3AAB5]" />

                <div className="text-right">
                  <div className="text-[11px] text-[#A3AAB5]">
                    Resized ({selectedFormat.label})
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-semibold text-[#E5B94B]">
                    {output ? formatBytes(output.size) : 'Calculating...'}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-[#A3AAB5]">
                    {width}×{height}
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={!output}
                onClick={handleDownload}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#E5B94B] px-4 py-2.5 text-sm font-semibold text-[#110E0E] transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Download className="h-4 w-4" />
                <span>
                  Download {selectedFormat.label} ({width}×{height})
                </span>
              </button>
            </section>
          </div>

          {/* Live Preview Column */}
          <div className="lg:col-span-7">
            <section className="flex h-full flex-col rounded-xl border border-[#332727] bg-[#1A1515] p-5">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[#FFFFFF]">Live Output Preview</h3>
                  <p className="text-xs text-[#A3AAB5]">
                    Rendered directly from the exported {selectedFormat.label} buffer
                  </p>
                </div>
                <span className="rounded-md border border-[#332727] bg-[#110E0E] px-2.5 py-1 font-mono text-xs font-medium text-[#F5ECEC]">
                  {width} × {height} px
                </span>
              </div>

              <div
                className="flex min-h-[360px] flex-1 items-center justify-center overflow-hidden rounded-xl border border-[#332727] bg-[#110E0E] p-4"
                style={{ backgroundImage: CHECKERBOARD_DATA_URI }}
              >
                {output ? (
                  <img
                    src={output.url}
                    alt={`Resized preview (${output.width} by ${output.height})`}
                    className="max-h-[520px] max-w-full rounded border border-[#332727] object-contain"
                  />
                ) : (
                  <span className="text-xs text-[#A3AAB5]">Rendering preview...</span>
                )}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  )
}
