import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, Menu, Search } from 'lucide-react'
import { DashboardHome } from './components/DashboardHome'
import { SearchModal } from './components/SearchModal'
import { Sidebar } from './components/Sidebar'
import { TOOL_REGISTRY, getToolById, getToolCategories } from './registry'

export function App() {
  const [activeToolId, setActiveToolId] = useState<string | null>(null)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)

  const activeTool = getToolById(activeToolId)
  const categories = getToolCategories()

  const handleCloseSearch = useCallback(() => {
    setSearchOpen(false)
  }, [])

  const handleToggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => !prev)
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
    <div className="flex min-h-screen bg-[#121212] text-[#EDEDED]">
      <Sidebar
        tools={TOOL_REGISTRY}
        activeToolId={activeToolId}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        onSelectTool={setActiveToolId}
        onToggleCollapse={handleToggleSidebar}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onOpenSearch={() => setSearchOpen(true)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between border-b border-[#242424] bg-[#121212]/90 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#2B2B2B] bg-[#1E1E1E] text-[#9A9A9A] transition-colors hover:text-[#EDEDED] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="flex min-w-0 items-center gap-2 text-sm">
              <button
                type="button"
                onClick={() => setActiveToolId(null)}
                className={`truncate transition-colors ${
                  activeTool
                    ? 'text-[#787878] hover:text-[#EDEDED]'
                    : 'font-medium text-[#EDEDED]'
                }`}
              >
                Workspace
              </button>
              {activeTool && (
                <>
                  <span className="text-[#4B4B4B]">/</span>
                  <span className="truncate font-medium text-[#EDEDED]">
                    {activeTool.name}
                  </span>
                  <span className="hidden rounded border border-[#2B2B2B] bg-[#1E1E1E] px-2 py-0.5 text-[11px] text-[#9A9A9A] sm:inline-block">
                    {activeTool.category}
                  </span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="inline-flex items-center gap-2.5 rounded-lg border border-[#2B2B2B] bg-[#1E1E1E] px-3 py-1.5 text-xs text-[#9A9A9A] transition-colors hover:border-[#383838] hover:bg-[#242424] hover:text-[#EDEDED]"
          >
            <Search className="h-3.5 w-3.5 text-[#9A9A9A]" />
            <span className="hidden sm:inline">Search tools...</span>
            <kbd className="rounded border border-[#303030] bg-[#141414] px-1.5 py-0.5 font-mono text-[10px] text-[#E5D07B]">
              Ctrl K
            </kbd>
          </button>
        </header>

        {/* Main workspace */}
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-6xl">
            {activeTool && ActiveToolComponent ? (
              <div className="space-y-6">
                <div className="flex flex-col gap-3 border-b border-[#242424] pb-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3.5">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#2E2E2E] bg-[#1E1E1E] text-[#E5D07B]">
                      <activeTool.icon className="h-5 w-5" />
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <h1 className="text-xl font-semibold tracking-tight text-[#EDEDED]">
                          {activeTool.name}
                        </h1>
                        {activeTool.badge && (
                          <span className="rounded border border-[#E5D07B]/25 bg-[#E5D07B]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#E5D07B]">
                            {activeTool.badge}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-sm text-[#9A9A9A]">{activeTool.description}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveToolId(null)}
                    className="inline-flex items-center gap-1.5 self-start rounded-lg border border-[#2B2B2B] bg-[#1E1E1E] px-3 py-1.5 text-xs font-medium text-[#9A9A9A] transition-colors hover:border-[#383838] hover:text-[#EDEDED] sm:self-auto"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Overview</span>
                  </button>
                </div>

                <ActiveToolComponent />
              </div>
            ) : (
              <DashboardHome
                tools={TOOL_REGISTRY}
                categories={categories}
                onSelectTool={(id) => setActiveToolId(id)}
                onOpenSearch={() => setSearchOpen(true)}
              />
            )}
          </div>
        </main>
      </div>

      <SearchModal
        open={searchOpen}
        tools={TOOL_REGISTRY}
        onClose={handleCloseSearch}
        onSelectTool={setActiveToolId}
        onToggleSidebar={handleToggleSidebar}
      />
    </div>
  )
}

export default App
