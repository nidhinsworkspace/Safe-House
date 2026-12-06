import { useCallback, useEffect, useRef, useState } from 'react'
import JSZip from 'jszip'
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Download,
  FileImage,
  FileText,
  GripVertical,
  ImagePlus,
  Loader2,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react'
import { PDFDocument } from 'pdf-lib'
import { GlobalWorkerOptions, getDocument } from 'pdfjs-dist'
import pdfWorker from 'pdfjs-dist/build/pdf.worker.mjs?url'
import type { ToolComponentProps } from '../types/tool'

GlobalWorkerOptions.workerSrc = pdfWorker

type ConverterTab = 'images-to-pdf' | 'pdf-to-images'
type PageSizingMode = 'match-image' | 'a4'
type PdfImageFormat = 'png' | 'jpg'

interface ImageQueueItem {
  id: string
  file: File
  name: string
  size: number
  kind: 'png' | 'jpg'
  previewUrl: string
  width?: number
  height?: number
}

interface RenderedPdfPage {
  pageNumber: number
  width: number
  height: number
  size: number
  blob: Blob
  previewUrl: string
}

const A4_PORTRAIT = { width: 595.28, height: 841.89 }
const A4_LANDSCAPE = { width: 841.89, height: 595.28 }
const RENDER_SCALES = [1, 1.5, 2] as const

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  const value = bytes / 1024 ** exponent
  return `${value >= 100 || exponent === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[exponent]}`
}

function getBaseFilename(filename: string): string {
  const dotIndex = filename.lastIndexOf('.')
  return dotIndex > 0 ? filename.slice(0, dotIndex) : filename
}

function detectImageKind(file: File): 'png' | 'jpg' | null {
  const lower = file.name.toLowerCase()
  if (file.type === 'image/png' || lower.endsWith('.png')) return 'png'
  if (
    file.type === 'image/jpeg' ||
    file.type === 'image/jpg' ||
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg')
  ) {
    return 'jpg'
  }
  return null
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob)
        else reject(new Error('Failed to encode rendered PDF page.'))
      },
      mimeType,
      quality,
    )
  })
}

export function PdfConverter({ initialFile, onConsumeInitialFile }: ToolComponentProps) {
  const [activeTab, setActiveTab] = useState<ConverterTab>(() =>
    initialFile ? 'pdf-to-images' : 'images-to-pdf',
  )

  // --- Images to PDF state ---
  const [imageItems, setImageItems] = useState<ImageQueueItem[]>([])
  const [pageSizing, setPageSizing] = useState<PageSizingMode>('match-image')
  const [imagesDragging, setImagesDragging] = useState(false)
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null)
  const [dragOverItemId, setDragOverItemId] = useState<string | null>(null)
  const [isBuildingPdf, setIsBuildingPdf] = useState(false)
  const [imagesError, setImagesError] = useState<string | null>(null)

  const imageInputRef = useRef<HTMLInputElement>(null)
  const imageItemsRef = useRef<ImageQueueItem[]>([])

  // --- PDF to Images state ---
  const [pdfFile, setPdfFile] = useState<File | null>(() => initialFile ?? null)
  const [pdfFormat, setPdfFormat] = useState<PdfImageFormat>('png')
  const [pdfScale, setPdfScale] = useState<number>(2)
  const [pdfPages, setPdfPages] = useState<RenderedPdfPage[]>([])
  const [pdfPageCount, setPdfPageCount] = useState<number>(0)
  const [renderedCount, setRenderedCount] = useState<number>(0)
  const [isRenderingPdf, setIsRenderingPdf] = useState<boolean>(false)
  const [isZipping, setIsZipping] = useState<boolean>(false)
  const [pdfDragging, setPdfDragging] = useState<boolean>(false)
  const [pdfError, setPdfError] = useState<string | null>(null)

  const pdfInputRef = useRef<HTMLInputElement>(null)
  const pdfPagesRef = useRef<RenderedPdfPage[]>([])
  const pdfRenderSeqRef = useRef<number>(0)
  const consumedInitialRef = useRef<File | null>(null)

  useEffect(() => {
    imageItemsRef.current = imageItems
  }, [imageItems])

  useEffect(() => {
    pdfPagesRef.current = pdfPages
  }, [pdfPages])

  // Revoke all object URLs on unmount
  useEffect(() => {
    return () => {
      pdfRenderSeqRef.current += 1
      for (const item of imageItemsRef.current) {
        URL.revokeObjectURL(item.previewUrl)
      }
      for (const page of pdfPagesRef.current) {
        URL.revokeObjectURL(page.previewUrl)
      }
    }
  }, [])

  // --- Images to PDF handlers ---
  const addImageFiles = useCallback((files: FileList | File[]) => {
    const incoming = Array.from(files)
    if (incoming.length === 0) return

    const accepted: ImageQueueItem[] = []
    const rejected: string[] = []

    for (const file of incoming) {
      const kind = detectImageKind(file)
      if (!kind) {
        rejected.push(file.name)
        continue
      }

      const id =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`
      const previewUrl = URL.createObjectURL(file)

      const item: ImageQueueItem = {
        id,
        file,
        name: file.name,
        size: file.size,
        kind,
        previewUrl,
      }
      accepted.push(item)

      const probe = new window.Image()
      probe.onload = () => {
        setImageItems((prev) =>
          prev.map((existing) =>
            existing.id === id
              ? { ...existing, width: probe.naturalWidth, height: probe.naturalHeight }
              : existing,
          ),
        )
      }
      probe.src = previewUrl
    }

    if (accepted.length > 0) {
      setImageItems((prev) => [...prev, ...accepted])
    }

    if (rejected.length > 0) {
      setImagesError(
        `Skipped unsupported file${rejected.length > 1 ? 's' : ''}: ${rejected.join(', ')}. Only JPG and PNG are supported.`,
      )
    } else {
      setImagesError(null)
    }
  }, [])

  const moveImageItem = (fromIndex: number, toIndex: number) => {
    setImageItems((prev) => {
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= prev.length ||
        toIndex >= prev.length ||
        fromIndex === toIndex
      ) {
        return prev
      }
      const next = [...prev]
      const [moved] = next.splice(fromIndex, 1)
      next.splice(toIndex, 0, moved)
      return next
    })
  }

  const removeImageItem = (id: string) => {
    setImageItems((prev) => {
      const target = prev.find((item) => item.id === id)
      if (target) URL.revokeObjectURL(target.previewUrl)
      return prev.filter((item) => item.id !== id)
    })
  }

  const clearAllImages = () => {
    for (const item of imageItems) {
      URL.revokeObjectURL(item.previewUrl)
    }
    setImageItems([])
    setImagesError(null)
    if (imageInputRef.current) imageInputRef.current.value = ''
  }

  const handleCombineToPdf = async () => {
    if (imageItems.length === 0 || isBuildingPdf) return
    setIsBuildingPdf(true)
    setImagesError(null)

    try {
      const pdfDoc = await PDFDocument.create()

      for (const item of imageItems) {
        const bytes = await item.file.arrayBuffer()
        const embedded =
          item.kind === 'png'
            ? await pdfDoc.embedPng(bytes)
            : await pdfDoc.embedJpg(bytes)

        if (pageSizing === 'match-image') {
          const page = pdfDoc.addPage([embedded.width, embedded.height])
          page.drawImage(embedded, {
            x: 0,
            y: 0,
            width: embedded.width,
            height: embedded.height,
          })
        } else {
          const isLandscape = embedded.width > embedded.height
          const target = isLandscape ? A4_LANDSCAPE : A4_PORTRAIT
          const margin = 24
          const maxW = target.width - margin * 2
          const maxH = target.height - margin * 2
          const ratio = Math.min(maxW / embedded.width, maxH / embedded.height)
          const drawW = embedded.width * ratio
          const drawH = embedded.height * ratio
          const x = (target.width - drawW) / 2
          const y = (target.height - drawH) / 2

          const page = pdfDoc.addPage([target.width, target.height])
          page.drawImage(embedded, { x, y, width: drawW, height: drawH })
        }
      }

      const pdfBytes = await pdfDoc.save()
      const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' })
      const base =
        imageItems.length === 1
          ? getBaseFilename(imageItems[0].name)
          : 'combined-images'
      triggerBlobDownload(blob, `${base}.pdf`)
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to generate PDF from the selected images.'
      setImagesError(message)
    } finally {
      setIsBuildingPdf(false)
    }
  }

  // --- PDF to Images handlers ---
  const clearPdfPages = useCallback(() => {
    for (const page of pdfPagesRef.current) {
      URL.revokeObjectURL(page.previewUrl)
    }
    setPdfPages([])
  }, [])

  const renderPdfToImages = useCallback(
    async (file: File, targetFormat: PdfImageFormat, targetScale: number) => {
      const seq = ++pdfRenderSeqRef.current
      clearPdfPages()
      setPdfError(null)
      setIsRenderingPdf(true)
      setPdfPageCount(0)
      setRenderedCount(0)

      let loadingTask: ReturnType<typeof getDocument> | null = null
      let loadedDoc: Awaited<ReturnType<typeof getDocument>['promise']> | null = null

      try {
        const buffer = await file.arrayBuffer()
        if (seq !== pdfRenderSeqRef.current) return

        loadingTask = getDocument({ data: new Uint8Array(buffer) })
        loadedDoc = await loadingTask.promise

        if (seq !== pdfRenderSeqRef.current) {
          return
        }

        const totalPages = loadedDoc.numPages
        setPdfPageCount(totalPages)

        const mimeType = targetFormat === 'png' ? 'image/png' : 'image/jpeg'
        const quality = targetFormat === 'jpg' ? 0.92 : undefined

        const renderedList: RenderedPdfPage[] = []

        for (let pageNumber = 1; pageNumber <= totalPages; pageNumber++) {
          if (seq !== pdfRenderSeqRef.current) {
            for (const entry of renderedList) URL.revokeObjectURL(entry.previewUrl)
            return
          }

          const page = await loadedDoc.getPage(pageNumber)
          const viewport = page.getViewport({ scale: targetScale })

          const canvas = document.createElement('canvas')
          canvas.width = Math.max(1, Math.floor(viewport.width))
          canvas.height = Math.max(1, Math.floor(viewport.height))

          await page.render({
            canvas,
            viewport,
            background: '#FFFFFF',
          }).promise

          page.cleanup()

          if (seq !== pdfRenderSeqRef.current) {
            for (const entry of renderedList) URL.revokeObjectURL(entry.previewUrl)
            return
          }

          const blob = await canvasToBlob(canvas, mimeType, quality)
          const previewUrl = URL.createObjectURL(blob)

          const pageResult: RenderedPdfPage = {
            pageNumber,
            width: canvas.width,
            height: canvas.height,
            size: blob.size,
            blob,
            previewUrl,
          }

          renderedList.push(pageResult)
          setPdfPages((prev) => [...prev, pageResult])
          setRenderedCount(pageNumber)
        }
      } catch (err) {
        if (seq === pdfRenderSeqRef.current) {
          const message =
            err instanceof Error
              ? err.message
              : 'Could not render this PDF file. Please verify it is a valid, unencrypted PDF.'
          setPdfError(message)
        }
      } finally {
        if (loadedDoc) {
          await loadedDoc.cleanup().catch(() => {})
        }
        if (loadingTask) {
          await loadingTask.destroy().catch(() => {})
        }
        if (seq === pdfRenderSeqRef.current) {
          setIsRenderingPdf(false)
        }
      }
    },
    [clearPdfPages],
  )

  const handlePdfFileSelected = useCallback(
    (file: File) => {
      const lower = file.name.toLowerCase()
      if (file.type !== 'application/pdf' && !lower.endsWith('.pdf')) {
        setPdfError('Please select a valid PDF file (.pdf).')
        return
      }
      setActiveTab('pdf-to-images')
      setPdfFile(file)
      void renderPdfToImages(file, pdfFormat, pdfScale)
    },
    [pdfFormat, pdfScale, renderPdfToImages],
  )

  useEffect(() => {
    if (!initialFile || consumedInitialRef.current === initialFile) return
    consumedInitialRef.current = initialFile
    const timer = window.setTimeout(() => {
      handlePdfFileSelected(initialFile)
      onConsumeInitialFile?.()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [initialFile, handlePdfFileSelected, onConsumeInitialFile])

  const handlePdfFormatChange = (nextFormat: PdfImageFormat) => {
    if (nextFormat === pdfFormat) return
    setPdfFormat(nextFormat)
    if (pdfFile) {
      void renderPdfToImages(pdfFile, nextFormat, pdfScale)
    }
  }

  const handlePdfScaleChange = (nextScale: number) => {
    if (nextScale === pdfScale) return
    setPdfScale(nextScale)
    if (pdfFile) {
      void renderPdfToImages(pdfFile, pdfFormat, nextScale)
    }
  }

  const handleClearPdf = () => {
    pdfRenderSeqRef.current += 1
    clearPdfPages()
    setPdfFile(null)
    setPdfPageCount(0)
    setRenderedCount(0)
    setIsRenderingPdf(false)
    setPdfError(null)
    if (pdfInputRef.current) pdfInputRef.current.value = ''
  }

  const handleDownloadSinglePage = (page: RenderedPdfPage) => {
    if (!pdfFile) return
    const base = getBaseFilename(pdfFile.name)
    const ext = pdfFormat === 'png' ? 'png' : 'jpg'
    triggerBlobDownload(page.blob, `${base}-page-${page.pageNumber}.${ext}`)
  }

  const handleDownloadAllZip = async () => {
    if (!pdfFile || pdfPages.length === 0 || isZipping) return
    setIsZipping(true)
    setPdfError(null)

    try {
      const zip = new JSZip()
      const base = getBaseFilename(pdfFile.name)
      const ext = pdfFormat === 'png' ? 'png' : 'jpg'
      const padWidth = Math.max(2, String(pdfPages.length).length)

      for (const page of pdfPages) {
        const padded = String(page.pageNumber).padStart(padWidth, '0')
        zip.file(`${base}-page-${padded}.${ext}`, page.blob)
      }

      const zipBlob = await zip.generateAsync({ type: 'blob' })
      triggerBlobDownload(zipBlob, `${base}-pages-${ext}.zip`)
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to bundle pages into a ZIP archive.'
      setPdfError(message)
    } finally {
      setIsZipping(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Mode Tabs */}
      <div className="inline-flex rounded-xl border border-[#2B2B28] bg-[#1C1C1A] p-1">
        <button
          type="button"
          onClick={() => setActiveTab('images-to-pdf')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            activeTab === 'images-to-pdf'
              ? 'bg-[#E5D07B] text-[#141413]'
              : 'text-[#8A8880] hover:text-[#ECEBE4]'
          }`}
        >
          <ImagePlus className="h-3.5 w-3.5" />
          <span>Images to PDF</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('pdf-to-images')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            activeTab === 'pdf-to-images'
              ? 'bg-[#E5D07B] text-[#141413]'
              : 'text-[#8A8880] hover:text-[#ECEBE4]'
          }`}
        >
          <FileImage className="h-3.5 w-3.5" />
          <span>PDF to Images</span>
        </button>
      </div>

      {/* TAB 1: IMAGES TO PDF */}
      {activeTab === 'images-to-pdf' && (
        <div className="space-y-5">
          <input
            ref={imageInputRef}
            type="file"
            accept="image/jpeg,image/png,.jpg,.jpeg,.png"
            multiple
            className="hidden"
            onChange={(event) => {
              if (event.target.files) addImageFiles(event.target.files)
              event.target.value = ''
            }}
          />

          {imagesError && (
            <div className="rounded-xl border border-red-500/35 bg-[#1C1C1A] px-4 py-3 text-xs text-red-300">
              {imagesError}
            </div>
          )}

          {imageItems.length === 0 ? (
            <div
              role="button"
              tabIndex={0}
              onClick={() => imageInputRef.current?.click()}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  imageInputRef.current?.click()
                }
              }}
              onDragEnter={(event) => {
                event.preventDefault()
                setImagesDragging(true)
              }}
              onDragOver={(event) => {
                event.preventDefault()
                setImagesDragging(true)
              }}
              onDragLeave={(event) => {
                event.preventDefault()
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                  setImagesDragging(false)
                }
              }}
              onDrop={(event) => {
                event.preventDefault()
                setImagesDragging(false)
                addImageFiles(event.dataTransfer.files)
              }}
              className={`flex min-h-[300px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-12 text-center transition-colors ${
                imagesDragging
                  ? 'border-[#E5D07B] bg-[#22221F]'
                  : 'border-[#2B2B28] bg-[#1C1C1A] hover:border-[#E5D07B]'
              }`}
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#2B2B28] bg-[#141413] text-[#E5D07B]">
                <Upload className="h-6 w-6" />
              </span>
              <h2 className="mt-4 text-base font-medium text-[#ECEBE4]">
                Drop JPG or PNG images here
              </h2>
              <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#8A8880]">
                Select multiple images, reorder pages by dragging or using the arrow controls, and
                combine them into a single PDF locally.
              </p>
              <span className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#E5D07B] px-4 py-2 text-xs font-semibold text-[#141413]">
                <Plus className="h-3.5 w-3.5" />
                Select Images
              </span>
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-12">
              {/* Image queue list */}
              <section
                onDragEnter={(event) => {
                  event.preventDefault()
                  if (!draggedItemId) setImagesDragging(true)
                }}
                onDragOver={(event) => {
                  event.preventDefault()
                  if (!draggedItemId) setImagesDragging(true)
                }}
                onDragLeave={(event) => {
                  event.preventDefault()
                  if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                    setImagesDragging(false)
                  }
                }}
                onDrop={(event) => {
                  event.preventDefault()
                  setImagesDragging(false)
                  if (!draggedItemId && event.dataTransfer.files.length > 0) {
                    addImageFiles(event.dataTransfer.files)
                  }
                }}
                className={`rounded-xl border bg-[#1C1C1A] p-5 transition-colors lg:col-span-8 ${
                  imagesDragging ? 'border-[#E5D07B]' : 'border-[#2B2B28]'
                }`}
              >
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-medium text-[#ECEBE4]">
                      Page Order ({imageItems.length}{' '}
                      {imageItems.length === 1 ? 'image' : 'images'})
                    </h3>
                    <p className="text-xs text-[#8A8880]">
                      Drag rows or use the arrows to arrange PDF page sequence
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => imageInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#2B2B28] bg-[#141413] px-3 py-1.5 text-xs font-medium text-[#ECEBE4] transition-colors hover:border-[#E5D07B]"
                    >
                      <Plus className="h-3.5 w-3.5 text-[#E5D07B]" />
                      <span>Add Images</span>
                    </button>

                    <button
                      type="button"
                      onClick={clearAllImages}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#2B2B28] bg-[#141413] px-3 py-1.5 text-xs font-medium text-[#8A8880] transition-colors hover:border-red-500/40 hover:text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Clear</span>
                    </button>
                  </div>
                </div>

                <ul className="space-y-2.5">
                  {imageItems.map((item, index) => {
                    const isDragged = draggedItemId === item.id
                    const isDragTarget = dragOverItemId === item.id && draggedItemId !== item.id
                    return (
                      <li
                        key={item.id}
                        draggable
                        onDragStart={() => setDraggedItemId(item.id)}
                        onDragOver={(event) => {
                          event.preventDefault()
                          if (draggedItemId && dragOverItemId !== item.id) {
                            setDragOverItemId(item.id)
                          }
                        }}
                        onDragLeave={() => {
                          if (dragOverItemId === item.id) setDragOverItemId(null)
                        }}
                        onDrop={(event) => {
                          event.preventDefault()
                          event.stopPropagation()
                          if (draggedItemId) {
                            const fromIndex = imageItems.findIndex((i) => i.id === draggedItemId)
                            moveImageItem(fromIndex, index)
                          }
                          setDraggedItemId(null)
                          setDragOverItemId(null)
                        }}
                        onDragEnd={() => {
                          setDraggedItemId(null)
                          setDragOverItemId(null)
                        }}
                        className={`flex items-center gap-3 rounded-xl border p-2.5 transition-colors ${
                          isDragTarget
                            ? 'border-[#E5D07B] bg-[#22221F]'
                            : isDragged
                              ? 'border-[#3A3A36] bg-[#141413] opacity-50'
                              : 'border-[#2B2B28] bg-[#141413] hover:border-[#3A3A36]'
                        }`}
                      >
                        <span
                          className="cursor-grab text-[#8A8880] hover:text-[#ECEBE4]"
                          title="Drag to reorder"
                        >
                          <GripVertical className="h-4 w-4" />
                        </span>

                        <img
                          src={item.previewUrl}
                          alt={item.name}
                          className="h-12 w-12 shrink-0 rounded-lg border border-[#2B2B28] bg-[#1C1C1A] object-cover"
                        />

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="rounded border border-[#2B2B28] bg-[#1C1C1A] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#E5D07B]">
                              P{index + 1}
                            </span>
                            <span className="truncate text-sm font-medium text-[#ECEBE4]">
                              {item.name}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#8A8880]">
                            <span className="uppercase">{item.kind}</span>
                            {item.width && item.height && (
                              <>
                                <span>•</span>
                                <span>
                                  {item.width}×{item.height}
                                </span>
                              </>
                            )}
                            <span>•</span>
                            <span>{formatBytes(item.size)}</span>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={() => moveImageItem(index, index - 1)}
                            title="Move up"
                            aria-label={`Move ${item.name} up`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#2B2B28] bg-[#1C1C1A] text-[#8A8880] transition-colors hover:text-[#ECEBE4] disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={index === imageItems.length - 1}
                            onClick={() => moveImageItem(index, index + 1)}
                            title="Move down"
                            aria-label={`Move ${item.name} down`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#2B2B28] bg-[#1C1C1A] text-[#8A8880] transition-colors hover:text-[#ECEBE4] disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeImageItem(item.id)}
                            title="Remove"
                            aria-label={`Remove ${item.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#2B2B28] bg-[#1C1C1A] text-[#8A8880] transition-colors hover:border-red-500/40 hover:text-red-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </section>

              {/* Build PDF Sidebar */}
              <section className="space-y-4 lg:col-span-4">
                <div className="space-y-4 rounded-xl border border-[#2B2B28] bg-[#1C1C1A] p-5">
                  <h3 className="text-xs font-medium uppercase tracking-wider text-[#8A8880]">
                    PDF Settings
                  </h3>

                  <div className="space-y-2">
                    <span className="block text-xs font-medium text-[#8A8880]">Page Sizing</span>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          { id: 'match-image', label: 'Match Image' },
                          { id: 'a4', label: 'A4 Fit' },
                        ] as const
                      ).map((option) => (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => setPageSizing(option.id)}
                          className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                            pageSizing === option.id
                              ? 'border-[#E5D07B] bg-[#E5D07B] text-[#141413]'
                              : 'border-[#2B2B28] bg-[#141413] text-[#8A8880] hover:text-[#ECEBE4]'
                          }`}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                    <p className="text-[11px] leading-relaxed text-[#8A8880]">
                      {pageSizing === 'match-image'
                        ? 'Each PDF page matches the exact pixel dimensions of its image.'
                        : 'Fits each image centered onto an A4 page with clean margins.'}
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#2B2B28] bg-[#141413] p-3.5 text-xs">
                    <div className="flex items-center justify-between text-[#8A8880]">
                      <span>Total Pages</span>
                      <span className="font-mono text-[#ECEBE4]">{imageItems.length}</span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[#8A8880]">
                      <span>Input Size</span>
                      <span className="font-mono text-[#ECEBE4]">
                        {formatBytes(imageItems.reduce((sum, item) => sum + item.size, 0))}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isBuildingPdf || imageItems.length === 0}
                    onClick={handleCombineToPdf}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#E5D07B] px-4 py-2.5 text-sm font-semibold text-[#141413] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isBuildingPdf ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Building PDF...</span>
                      </>
                    ) : (
                      <>
                        <Download className="h-4 w-4" />
                        <span>Create &amp; Download PDF</span>
                      </>
                    )}
                  </button>
                </div>
              </section>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PDF TO IMAGES */}
      {activeTab === 'pdf-to-images' && (
        <div className="space-y-5">
          <input
            ref={pdfInputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) handlePdfFileSelected(file)
              event.target.value = ''
            }}
          />

          {pdfError && (
            <div className="rounded-xl border border-red-500/35 bg-[#1C1C1A] px-4 py-3 text-xs text-red-300">
              {pdfError}
            </div>
          )}

          {!pdfFile ? (
            <div
              role="button"
              tabIndex={0}
              onClick={() => pdfInputRef.current?.click()}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  pdfInputRef.current?.click()
                }
              }}
              onDragEnter={(event) => {
                event.preventDefault()
                setPdfDragging(true)
              }}
              onDragOver={(event) => {
                event.preventDefault()
                setPdfDragging(true)
              }}
              onDragLeave={(event) => {
                event.preventDefault()
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                  setPdfDragging(false)
                }
              }}
              onDrop={(event) => {
                event.preventDefault()
                setPdfDragging(false)
                const file = event.dataTransfer.files?.[0]
                if (file) handlePdfFileSelected(file)
              }}
              className={`flex min-h-[300px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-12 text-center transition-colors ${
                pdfDragging
                  ? 'border-[#E5D07B] bg-[#22221F]'
                  : 'border-[#2B2B28] bg-[#1C1C1A] hover:border-[#E5D07B]'
              }`}
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#2B2B28] bg-[#141413] text-[#E5D07B]">
                <FileText className="h-6 w-6" />
              </span>
              <h2 className="mt-4 text-base font-medium text-[#ECEBE4]">
                Drop a PDF document here, or click to upload
              </h2>
              <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#8A8880]">
                Renders every page to an HTML5 Canvas locally using PDF.js. Export individual pages
                as PNG or JPG, or download everything as a ZIP archive.
              </p>
              <span className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#E5D07B] px-4 py-2 text-xs font-semibold text-[#141413]">
                <Upload className="h-3.5 w-3.5" />
                Choose PDF
              </span>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Top control bar for loaded PDF */}
              <section className="flex flex-col gap-4 rounded-xl border border-[#2B2B28] bg-[#1C1C1A] p-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 shrink-0 text-[#E5D07B]" />
                    <span className="truncate text-sm font-medium text-[#ECEBE4]">
                      {pdfFile.name}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-xs text-[#8A8880]">
                    <span>{formatBytes(pdfFile.size)}</span>
                    <span>•</span>
                    <span>
                      {isRenderingPdf
                        ? `Rendering ${renderedCount}/${pdfPageCount || '?'} pages...`
                        : `${pdfPages.length} ${pdfPages.length === 1 ? 'page' : 'pages'}`}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {/* Format selector */}
                  <div className="inline-flex rounded-lg border border-[#2B2B28] bg-[#141413] p-0.5">
                    {(['png', 'jpg'] as const).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => handlePdfFormatChange(fmt)}
                        className={`rounded-md px-3 py-1 text-xs font-semibold uppercase transition-colors ${
                          pdfFormat === fmt
                            ? 'bg-[#E5D07B] text-[#141413]'
                            : 'text-[#8A8880] hover:text-[#ECEBE4]'
                        }`}
                      >
                        {fmt}
                      </button>
                    ))}
                  </div>

                  {/* Render scale */}
                  <div className="inline-flex rounded-lg border border-[#2B2B28] bg-[#141413] p-0.5">
                    {RENDER_SCALES.map((scaleOption) => (
                      <button
                        key={scaleOption}
                        type="button"
                        onClick={() => handlePdfScaleChange(scaleOption)}
                        className={`rounded-md px-2.5 py-1 font-mono text-xs transition-colors ${
                          pdfScale === scaleOption
                            ? 'bg-[#22221F] text-[#E5D07B]'
                            : 'text-[#8A8880] hover:text-[#ECEBE4]'
                        }`}
                      >
                        {scaleOption}x
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={isRenderingPdf || isZipping || pdfPages.length === 0}
                    onClick={handleDownloadAllZip}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#E5D07B] px-3.5 py-1.5 text-xs font-semibold text-[#141413] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isZipping ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Zipping...</span>
                      </>
                    ) : (
                      <>
                        <Archive className="h-3.5 w-3.5" />
                        <span>Download ZIP</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => pdfInputRef.current?.click()}
                    className="rounded-lg border border-[#2B2B28] bg-[#141413] px-3 py-1.5 text-xs font-medium text-[#ECEBE4] transition-colors hover:border-[#3A3A36]"
                  >
                    Replace
                  </button>

                  <button
                    type="button"
                    onClick={handleClearPdf}
                    title="Clear PDF"
                    aria-label="Clear PDF"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#2B2B28] bg-[#141413] text-[#8A8880] transition-colors hover:border-red-500/40 hover:text-red-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </section>

              {/* Progress indicator */}
              {isRenderingPdf && (
                <div className="flex items-center gap-3 rounded-xl border border-[#2B2B28] bg-[#1C1C1A] px-4 py-3 text-xs text-[#ECEBE4]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#E5D07B]" />
                  <span>
                    Rendering page {Math.min(renderedCount + 1, pdfPageCount || 1)} of{' '}
                    {pdfPageCount || '...'} as {pdfFormat.toUpperCase()}...
                  </span>
                </div>
              )}

              {/* Rendered pages grid */}
              {pdfPages.length > 0 && (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {pdfPages.map((page) => (
                    <article
                      key={page.pageNumber}
                      className="flex flex-col overflow-hidden rounded-xl border border-[#2B2B28] bg-[#1C1C1A]"
                    >
                      <div className="flex h-56 items-center justify-center border-b border-[#2B2B28] bg-[#141413] p-3">
                        <img
                          src={page.previewUrl}
                          alt={`Page ${page.pageNumber}`}
                          className="max-h-full max-w-full rounded border border-[#2B2B28] object-contain"
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2 p-3.5">
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-[#ECEBE4]">
                            Page {page.pageNumber}
                          </div>
                          <div className="mt-0.5 font-mono text-[11px] text-[#8A8880]">
                            {page.width}×{page.height} • {formatBytes(page.size)}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleDownloadSinglePage(page)}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#2B2B28] bg-[#141413] px-2.5 py-1.5 text-xs font-medium text-[#ECEBE4] transition-colors hover:border-[#E5D07B] hover:text-[#E5D07B]"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span className="uppercase">{pdfFormat}</span>
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
