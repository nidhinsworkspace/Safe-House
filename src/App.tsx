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
    <div className="flex min-h-screen flex-col bg-[#FFEFEF] text-[#4F1919]">
      {/* Minimal top bar */}
      <header className="sticky top-0 z-40 flex h-14 shrink-0 items-center justify-between border-b border-[#D2B7B7] bg-[#FFFFFF] px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          {activeTool ? (
            <button
              type="button"
              onClick={() => handleSelectTool(null)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D2B7B7] bg-[#FFEFEF] px-3 py-1.5 text-xs font-semibold text-[#4F1919] transition-colors hover:border-[#4F1919]"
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
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#4F1919] text-white">
              <Shield className="h-4 w-4 stroke-[2.25]" />
            </span>
            <span className="text-sm font-bold tracking-tight text-[#4F1919]">
              Safe House
            </span>
          </button>

          {activeTool ? (
            <div className="hidden items-center gap-2 text-sm sm:flex">
              <span className="text-[#A76E6E]">/</span>
              <span className="truncate font-semibold text-[#4F1919]">{activeTool.name}</span>
            </div>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="inline-flex items-center gap-2.5 rounded-lg border border-[#D2B7B7] bg-[#FFEFEF] px-3 py-1.5 text-xs text-[#6E4747] transition-colors hover:border-[#4F1919] hover:text-[#4F1919]"
        >
          <Search className="h-3.5 w-3.5 text-[#4F1919]" />
          <span className="hidden sm:inline">Search...</span>
          <kbd className="rounded border border-[#D2B7B7] bg-[#FFFFFF] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#4F1919]">
            Ctrl K
          </kbd>
        </button>
      </header>

      {/* Split-hero 3D landing or active tool workspace */}
      {activeTool && ActiveToolComponent ? (
        <main className="flex-1 px-4 py-8 sm:px-6">
          <div className="mx-auto max-w-6xl space-y-6">
            <div className="flex items-start gap-3.5 border-b border-[#D2B7B7] pb-5">
              <span
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white"
                style={{ backgroundColor: activeTool.accentColor }}
              >
                <activeTool.icon className="h-5 w-5" />
              </span>
              <div>
                <div className="flex items-center gap-2.5">
                  <h1 className="text-xl font-bold tracking-tight text-[#4F1919]">
                    {activeTool.name}
                  </h1>
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                    style={{
                      backgroundColor: `${activeTool.accentColor}14`,
                      color: activeTool.accentColor,
                      border: `1px solid ${activeTool.accentColor}38`,
                    }}
                  >
                    {activeTool.category}
                  </span>
                </div>
                <p className="mt-1 text-sm text-[#6E4747]">{activeTool.description}</p>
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
