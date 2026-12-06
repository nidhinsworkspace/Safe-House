import {
  LayoutGrid,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Terminal,
  X,
} from 'lucide-react'
import type { ToolDefinition } from '../types/tool'

interface SidebarProps {
  tools: ToolDefinition[]
  activeToolId: string | null
  collapsed: boolean
  mobileOpen: boolean
  onSelectTool: (id: string | null) => void
  onToggleCollapse: () => void
  onCloseMobile: () => void
  onOpenSearch: () => void
}

export function Sidebar({
  tools,
  activeToolId,
  collapsed,
  mobileOpen,
  onSelectTool,
  onToggleCollapse,
  onCloseMobile,
  onOpenSearch,
}: SidebarProps) {
  const handleNavigate = (id: string | null) => {
    onSelectTool(id)
    onCloseMobile()
  }

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-[1px] lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Primary navigation"
        className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-[#242424] bg-[#181818] transition-[width,transform] duration-200 ease-out lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } ${collapsed ? 'w-64 lg:w-[68px]' : 'w-64'}`}
      >
        {/* Brand header */}
        <div
          className={`flex h-14 shrink-0 items-center border-b border-[#242424] px-3 ${
            collapsed ? 'lg:justify-center' : 'justify-between'
          }`}
        >
          <button
            type="button"
            onClick={() => handleNavigate(null)}
            className={`flex items-center gap-2.5 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-[#222222] ${
              collapsed ? 'lg:hidden' : ''
            }`}
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#E5D07B] text-[#121212]">
              <Terminal className="h-4 w-4 stroke-[2.25]" />
            </span>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold tracking-tight text-[#EDEDED]">
                AI Tools
              </div>
              <div className="truncate text-[11px] leading-none text-[#787878]">
                Matte Workspace
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onToggleCollapse}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden h-8 w-8 items-center justify-center rounded-lg text-[#9A9A9A] transition-colors hover:bg-[#242424] hover:text-[#EDEDED] lg:inline-flex"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#9A9A9A] transition-colors hover:bg-[#242424] hover:text-[#EDEDED] lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search shortcut button */}
        <div className="p-3">
          <button
            type="button"
            onClick={() => {
              onCloseMobile()
              onOpenSearch()
            }}
            title="Search tools (Ctrl+K)"
            className={`flex w-full items-center rounded-lg border border-[#2B2B2B] bg-[#1E1E1E] text-xs text-[#9A9A9A] transition-colors hover:border-[#383838] hover:bg-[#242424] hover:text-[#EDEDED] ${
              collapsed
                ? 'h-9 justify-between px-3 lg:justify-center lg:px-0'
                : 'h-9 justify-between px-3'
            }`}
          >
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5 shrink-0 text-[#9A9A9A]" />
              <span className={collapsed ? 'lg:hidden' : ''}>Search...</span>
            </span>
            <kbd
              className={`rounded border border-[#303030] bg-[#141414] px-1.5 py-0.5 font-mono text-[10px] text-[#8A8A8A] ${
                collapsed ? 'lg:hidden' : ''
              }`}
            >
              Ctrl K
            </kbd>
          </button>
        </div>

        {/* Navigation list */}
        <nav className="flex-1 space-y-5 overflow-y-auto px-2.5 pb-4">
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => handleNavigate(null)}
              title="Overview"
              className={`group relative flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors ${
                collapsed ? 'lg:justify-center lg:px-0' : ''
              } ${
                activeToolId === null
                  ? 'bg-[#262626] text-[#EDEDED]'
                  : 'text-[#9A9A9A] hover:bg-[#202020] hover:text-[#EDEDED]'
              }`}
            >
              {activeToolId === null && (
                <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[#E5D07B]" />
              )}
              <LayoutGrid
                className={`h-4 w-4 shrink-0 ${
                  activeToolId === null
                    ? 'text-[#E5D07B]'
                    : 'text-[#8A8A8A] group-hover:text-[#EDEDED]'
                }`}
              />
              <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>Overview</span>
            </button>
          </div>

          <div className="space-y-1">
            <div
              className={`px-2.5 pb-1 text-[11px] font-medium uppercase tracking-wider text-[#6B6B6B] ${
                collapsed ? 'lg:hidden' : ''
              }`}
            >
              Tools
            </div>

            {tools.map((tool) => {
              const Icon = tool.icon
              const isActive = activeToolId === tool.id
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => handleNavigate(tool.id)}
                  title={tool.name}
                  className={`group relative flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors ${
                    collapsed ? 'lg:justify-center lg:px-0' : ''
                  } ${
                    isActive
                      ? 'bg-[#262626] text-[#EDEDED]'
                      : 'text-[#9A9A9A] hover:bg-[#202020] hover:text-[#EDEDED]'
                  }`}
                >
                  {isActive && (
                    <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[#E5D07B]" />
                  )}
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive
                        ? 'text-[#E5D07B]'
                        : 'text-[#8A8A8A] group-hover:text-[#EDEDED]'
                    }`}
                  />
                  <span
                    className={`flex-1 truncate text-left ${collapsed ? 'lg:hidden' : ''}`}
                  >
                    {tool.name}
                  </span>
                  {tool.badge && (
                    <span
                      className={`rounded border border-[#E5D07B]/25 bg-[#E5D07B]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#E5D07B] ${
                        collapsed ? 'lg:hidden' : ''
                      }`}
                    >
                      {tool.badge}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </nav>

        {/* Sidebar footer */}
        <div className="shrink-0 border-t border-[#242424] p-3">
          {collapsed ? (
            <div
              title={`${tools.length} tool${tools.length === 1 ? '' : 's'} registered`}
              className="hidden justify-center lg:flex"
            >
              <span className="h-2 w-2 rounded-full bg-[#E5D07B]/80" />
            </div>
          ) : null}
          <div
            className={`flex items-center justify-between text-xs text-[#787878] ${
              collapsed ? 'lg:hidden' : ''
            }`}
          >
            <span>Registry</span>
            <span className="font-mono text-[#9A9A9A]">
              {tools.length} {tools.length === 1 ? 'tool' : 'tools'}
            </span>
          </div>
        </div>
      </aside>
    </>
  )
}
