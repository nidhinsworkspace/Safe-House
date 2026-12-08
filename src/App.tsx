import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, Menu, Search, Shield } from 'lucide-react'
import { Landing3D } from './components/Landing3D'
import { SearchModal } from './components/SearchModal'
import { ToolSidebar } from './components/ToolSidebar'
import { TOOL_REGISTRY, getToolById } from './registry'

const SUPPORTED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp'])

function isImageFile(file: File): boolean {
  if (SUPPORTED_IMAGE_MIMES.has(file.type)) return true
  if (!file.type) {
    return /\.(png|jpe?g|webp)$/i.test(file.name)
  }
  return false
}

function isPdfFile(file: File): boolean {
  if (file.type === 'application/pdf') return true
  if (!file.type) {
    return /\.pdf$/i.test(file.name)
  }
  return false
}

export function App() {
  const [activeToolId, setActiveToolId] = useState<string | null>(null)
  const [pendingFile, setPendingFile] = useState<File | null>(null)
  const [dropError, setDropError] = useState<string | null>(null)
  const [searchOpen, setSearchOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)

  const activeTool = getToolById(activeToolId)

  const handleCloseSearch = useCallback(() => {
    setSearchOpen(false)
  }, [])

  const handleSelectTool = useCallback((id: string | null) => {
    setPendingFile(null)
    setDropError(null)
    setMobileSidebarOpen(false)
    setActiveToolId(id)
  }, [])

  const handleConsumeInitialFile = useCallback(() => {
    setPendingFile(null)
  }, [])

  const handleClearDropError = useCallback(() => {
    setDropError(null)
  }, [])

  const handleLandingDropFile = useCallback((file: File) => {
    if (isImageFile(file)) {
      setDropError(null)
      setPendingFile(file)
      setActiveToolId('image-resizer')
      return
    }

    if (isPdfFile(file)) {
      setDropError(null)
      setPendingFile(file)
      setActiveToolId('pdf-converter')
      return
    }

    setDropError(
      `Unsupported format for "${file.name}". Supported formats: PNG, JPEG, WebP images, or PDF documents.`,
    )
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
    <div className="flex min-h-screen bg-[#110E0E] text-[#F5ECEC]">
      {/* Collapsible left sidebar (Tool workspace only) */}
      {activeTool ? (
        <ToolSidebar
          tools={TOOL_REGISTRY}
          activeToolId={activeToolId}
          collapsed={sidebarCollapsed}
          mobileOpen={mobileSidebarOpen}
          onSelectTool={handleSelectTool}
          onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
          onCloseMobile={() => setMobileSidebarOpen(false)}
        />
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Minimal top bar */}
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between border-b border-[#332727] bg-[#1A1515] px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {activeTool ? (
              <>
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(true)}
                  aria-label="Open tool menu"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#332727] bg-[#110E0E] text-[#F5ECEC] transition-colors hover:border-[#E5B94B] md:hidden"
                >
                  <Menu className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectTool(null)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#332727] bg-[#110E0E] px-3 py-1.5 text-xs font-semibold text-[#F5ECEC] transition-colors hover:border-[#E5B94B]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back</span>
                </button>
              </>
            ) : null}

            <button
              type="button"
              onClick={() => handleSelectTool(null)}
              className="flex items-center gap-2.5 text-left"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#E5B94B] bg-[#9F1239] text-[#FFFFFF]">
                <Shield className="h-4 w-4 stroke-[2.25]" />
              </span>
              <span className="text-sm font-bold tracking-tight text-[#FFFFFF]">
                Safe House
              </span>
            </button>

            {activeTool ? (
              <div className="hidden items-center gap-2 text-sm sm:flex">
                <span className="text-[#A3AAB5]">/</span>
                <span className="truncate font-semibold text-[#F5ECEC]">
                  {activeTool.name}
                </span>
              </div>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="inline-flex items-center gap-2.5 rounded-lg border border-[#332727] bg-[#110E0E] px-3 py-1.5 text-xs text-[#A3AAB5] transition-colors hover:border-[#E5B94B] hover:text-[#FFFFFF]"
          >
            <Search className="h-3.5 w-3.5 text-[#D1D5DB]" />
            <span className="hidden sm:inline">Search...</span>
            <kbd className="rounded border border-[#332727] bg-[#1A1515] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#E5B94B]">
              Ctrl K
            </kbd>
          </button>
        </header>

        {/* Split-hero 3D landing or active tool workspace */}
        {activeTool && ActiveToolComponent ? (
          <main className="flex-1 px-4 py-8 sm:px-6">
            <div className="mx-auto max-w-6xl space-y-6">
              <div className="flex items-start gap-3.5 border-b border-[#332727] pb-5">
                <span
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor: activeTool.accentColor,
                    color: activeTool.accentTextColor,
                  }}
                >
                  <activeTool.icon className="h-5 w-5" />
                </span>
                <div>
                  <div className="flex items-center gap-2.5">
                    <h1 className="text-xl font-bold tracking-tight text-[#FFFFFF]">
                      {activeTool.name}
                    </h1>
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                      style={{
                        backgroundColor: `${activeTool.accentColor}1E`,
                        color: activeTool.accentColor,
                        border: `1px solid ${activeTool.accentColor}55`,
                      }}
                    >
                      {activeTool.category}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-[#A3AAB5]">{activeTool.description}</p>
                </div>
              </div>

              <ActiveToolComponent
                initialFile={pendingFile}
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
              onClearDropError={handleClearDropError}
            />
          </main>
        )}
      </div>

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
