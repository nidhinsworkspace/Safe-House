import {
  Home,
  PanelLeftClose,
  PanelLeftOpen,
  Shield,
  X,
} from 'lucide-react'
import type { ToolDefinition } from '../types/tool'

interface ToolSidebarProps {
  tools: ToolDefinition[]
  activeToolId: string | null
  collapsed: boolean
  mobileOpen: boolean
  onSelectTool: (id: string | null) => void
  onToggleCollapse: () => void
  onCloseMobile: () => void
}

export function ToolSidebar({
  tools,
  activeToolId,
  collapsed,
  mobileOpen,
  onSelectTool,
  onToggleCollapse,
  onCloseMobile,
}: ToolSidebarProps) {
  const handleNavigate = (id: string | null) => {
    onSelectTool(id)
    onCloseMobile()
  }

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#120E0E]/80 md:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Tool navigation"
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-[#3A2626] bg-[#1C1616] transition-[width,transform] duration-200 ease-out md:static md:z-auto md:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } ${collapsed ? 'w-[240px] md:w-16' : 'w-[240px]'}`}
      >
        {/* Header / Home link + Collapse toggle */}
        <div
          className={`flex h-14 shrink-0 items-center border-b border-[#3A2626] px-3 ${
            collapsed ? 'justify-between md:justify-center' : 'justify-between'
          }`}
        >
          <button
            type="button"
            onClick={() => handleNavigate(null)}
            title="Safe House — Home"
            className={`flex items-center gap-2.5 rounded-lg px-1 py-1 text-left transition-colors hover:opacity-90 ${
              collapsed ? 'md:hidden' : ''
            }`}
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#8C2D2D] text-[#FFEFEF]">
              <Shield className="h-4 w-4 stroke-[2.25]" />
            </span>
            <span className="truncate text-sm font-bold tracking-tight text-[#FFEFEF]">
              Safe House
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleCollapse}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden h-8 w-8 items-center justify-center rounded-lg border border-[#3A2626] bg-[#120E0E] text-[#A76E6E] transition-colors hover:border-[#8C2D2D] hover:text-[#FFEFEF] md:inline-flex"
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
            aria-label="Close sidebar"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#3A2626] bg-[#120E0E] text-[#A76E6E] transition-colors hover:text-[#FFEFEF] md:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation links */}
        <nav className="flex-1 space-y-4 overflow-y-auto p-2.5">
          <div>
            <button
              type="button"
              onClick={() => handleNavigate(null)}
              title="Home"
              className={`group flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-xs font-semibold text-[#A76E6E] transition-colors hover:bg-[#241C1C] hover:text-[#FFEFEF] ${
                collapsed ? 'md:justify-center md:px-0' : ''
              }`}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#3A2626] bg-[#120E0E] text-[#FFEFEF] transition-colors group-hover:border-[#8C2D2D]">
                <Home className="h-3.5 w-3.5" />
              </span>
              <span className={`truncate ${collapsed ? 'md:hidden' : ''}`}>Home</span>
            </button>
          </div>

          <div className="space-y-1.5 border-t border-[#3A2626] pt-3">
            <div
              className={`px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#A76E6E] ${
                collapsed ? 'md:hidden' : ''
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
                  className={`group relative flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-xs font-semibold transition-colors ${
                    collapsed ? 'md:justify-center md:px-0' : ''
                  } ${
                    isActive
                      ? 'bg-[#261D1D] text-[#FFEFEF]'
                      : 'text-[#A76E6E] hover:bg-[#221A1A] hover:text-[#FFEFEF]'
                  }`}
                >
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute top-1.5 bottom-1.5 left-0 w-[3px] rounded-r-full"
                      style={{ backgroundColor: tool.accentColor }}
                    />
                  )}

                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white"
                    style={{ backgroundColor: tool.accentColor }}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>

                  <span className={`truncate ${collapsed ? 'md:hidden' : ''}`}>
                    {tool.name}
                  </span>
                </button>
              )
            })}
          </div>
        </nav>

        {/* Bottom safe badge */}
        <div className="shrink-0 border-t border-[#3A2626] p-3">
          <div
            className={`flex items-center justify-between text-[11px] text-[#A76E6E] ${
              collapsed ? 'md:hidden' : ''
            }`}
          >
            <span>Local Only</span>
            <span className="h-2 w-2 rounded-full bg-[#8C2D2D]" />
          </div>
          {collapsed && (
            <div className="hidden justify-center md:flex" title="Safe House — Local Only">
              <span className="h-2 w-2 rounded-full bg-[#8C2D2D]" />
            </div>
          )}
        </div>
      </aside>
    </>
  )
}
