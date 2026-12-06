import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, Search, Shield } from 'lucide-react'
import { Landing3D } from './components/Landing3D'
import { SearchModal } from './components/SearchModal'
import { TOOL_REGISTRY, getToolById } from './registry'

function isImageFile(file: File): boolean {
  if (file.type.startsWith('image/')) return true
  return /\.(png|jpe?g|webp|gif|svg|bmp|avif)$/i.test(file.name)
}

function isPdfFile(file: File): boolean {
  if (file.type === 'application/pdf') return true
  return /\.pdf$/i.test(file.name)
}

export function App() {
  const [activeToolId, setActiveToolId] = useState<string | null>(null)
  const [preloadedFile, setPreloadedFile] = useState<File | null>(null)
  const [dropError, setDropError] = useState<string | null>(null)
  const [searchOpen, setSearchOpen] = useState(false)

  const activeTool = getToolById(activeToolId)

  const handleCloseSearch = useCallback(() => {
    setSearchOpen(false)
  }, [])

  const handleSelectTool = useCallback((id: string | null) => {
    setPreloadedFile(null)
    setDropError(null)
    setActiveToolId(id)
  }, [])

  const handleConsumeInitialFile = useCallback(() => {
    setPreloadedFile(null)
  }, [])

  const handleLandingDropFile = useCallback((file: File) => {
    if (isImageFile(file)) {
      setDropError(null)
      setPreloadedFile(file)
      setActiveToolId('image-resizer')
      return
    }

    if (isPdfFile(file)) {
      setDropError(null)
      setPreloadedFile(file)
      setActiveToolId('pdf-converter')
      return
    }

    setDropError(`Unsupported file "${file.name}". Drop an image or a PDF.`)
  }, [])

  useEffect(() => {
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearchOpen((prev) => !prev)
      }
    }

    window.addEventListener('keydown', handleGlobalKeyDown)
    return () => window.removeEventListener('keydown', handleGlobalKeyDown)
  }, [])

  const ActiveToolComponent = activeTool?.component

  return (
    <div className="flex min-h-screen flex-col bg-[#141413] text-[#ECEBE4]">
      {/* Minimal top bar */}
      <header className="sticky top-0 z-40 flex h-14 shrink-0 items-center justify-between border-b border-[#2B2B28] bg-[#141413] px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          {activeTool ? (
            <button
              type="button"
              onClick={() => handleSelectTool(null)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2B2B28] bg-[#1C1C1A] px-3 py-1.5 text-xs font-medium text-[#ECEBE4] transition-colors hover:border-[#E5D07B] hover:text-[#E5D07B]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => handleSelectTool(null)}
            className="flex items-center gap-2.5 text-left"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#E5D07B] text-[#141413]">
              <Shield className="h-4 w-4 stroke-[2.25]" />
            </span>
            <span className="text-sm font-semibold tracking-tight text-[#ECEBE4]">
              Safe House
            </span>
          </button>

          {activeTool ? (
            <div className="hidden items-center gap-2 text-sm sm:flex">
              <span className="text-[#8A8880]">/</span>
              <span className="truncate font-medium text-[#ECEBE4]">{activeTool.name}</span>
            </div>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="inline-flex items-center gap-2.5 rounded-lg border border-[#2B2B28] bg-[#1C1C1A] px-3 py-1.5 text-xs text-[#8A8880] transition-colors hover:border-[#E5D07B] hover:text-[#ECEBE4]"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Search...</span>
          <kbd className="rounded border border-[#2B2B28] bg-[#141413] px-1.5 py-0.5 font-mono text-[10px] text-[#E5D07B]">
            Ctrl K
          </kbd>
        </button>
      </header>

      {/* Split-hero 3D landing or active tool workspace */}
      {activeTool && ActiveToolComponent ? (
        <main className="flex-1 px-4 py-8 sm:px-6">
          <div className="mx-auto max-w-6xl space-y-6">
            <div className="flex items-start gap-3.5 border-b border-[#2B2B28] pb-5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#2B2B28] bg-[#1C1C1A] text-[#E5D07B]">
                <activeTool.icon className="h-5 w-5" />
              </span>
              <div>
                <h1 className="text-xl font-semibold tracking-tight text-[#ECEBE4]">
                  {activeTool.name}
                </h1>
                <p className="mt-1 text-sm text-[#8A8880]">{activeTool.description}</p>
              </div>
            </div>

            <ActiveToolComponent
              initialFile={preloadedFile}
              onConsumeInitialFile={handleConsumeInitialFile}
            />
          </div>
        </main>
      ) : (
        <main className="flex-1">
          <Landing3D
            tools={TOOL_REGISTRY}
            onSelectTool={(id) => handleSelectTool(id)}
            onDropFile={handleLandingDropFile}
            dropError={dropError}
          />
        </main>
      )}

      <SearchModal
        open={searchOpen}
        tools={TOOL_REGISTRY}
        onClose={handleCloseSearch}
        onSelectTool={handleSelectTool}
      />
    </div>
  )
}

export default App
