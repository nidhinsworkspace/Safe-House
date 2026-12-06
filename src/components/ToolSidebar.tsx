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
          className="fixed inset-0 z-40 bg-[#110E0E]/80 md:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Tool navigation"
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-[#332727] bg-[#1A1515] transition-[width,transform] duration-200 ease-out md:static md:z-auto md:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } ${collapsed ? 'w-[240px] md:w-16' : 'w-[240px]'}`}
      >
        {/* Header / Home link + Collapse toggle */}
        <div
          className={`flex h-14 shrink-0 items-center border-b border-[#332727] px-3 ${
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
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#E5B94B] bg-[#9F1239] text-[#FFFFFF]">
              <Shield className="h-4 w-4 stroke-[2.25]" />
            </span>
            <span className="truncate text-sm font-bold tracking-tight text-[#FFFFFF]">
              Safe House
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleCollapse}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden h-8 w-8 items-center justify-center rounded-lg border border-[#332727] bg-[#110E0E] text-[#A3AAB5] transition-colors hover:border-[#E5B94B] hover:text-[#FFFFFF] md:inline-flex"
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
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#332727] bg-[#110E0E] text-[#A3AAB5] transition-colors hover:text-[#FFFFFF] md:hidden"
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
              className={`group relative flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-xs font-semibold text-[#A3AAB5] transition-colors hover:bg-[#221C1C] hover:text-[#FFFFFF] ${
                collapsed ? 'md:justify-center md:px-0' : ''
              }`}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#332727] bg-[#110E0E] text-[#F5ECEC] transition-colors group-hover:border-[#E5B94B]">
                <Home className="h-3.5 w-3.5" />
              </span>
              <span className={`truncate ${collapsed ? 'md:hidden' : ''}`}>Home</span>
            </button>
          </div>

          <div className="space-y-1.5 border-t border-[#332727] pt-3">
            <div
              className={`px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#A3AAB5] ${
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
                      ? 'bg-[#241D1D] text-[#FFFFFF]'
                      : 'text-[#A3AAB5] hover:bg-[#211A1A] hover:text-[#FFFFFF]'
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
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                    style={{
                      backgroundColor: tool.accentColor,
                      color: tool.accentTextColor,
                    }}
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
        <div className="shrink-0 border-t border-[#332727] p-3">
          <div
            className={`flex items-center justify-between text-[11px] text-[#A3AAB5] ${
              collapsed ? 'md:hidden' : ''
            }`}
          >
            <span>Local Only</span>
            <span className="h-2 w-2 rounded-full bg-[#E5B94B]" />
          </div>
          {collapsed && (
            <div className="hidden justify-center md:flex" title="Safe House — Local Only">
              <span className="h-2 w-2 rounded-full bg-[#E5B94B]" />
            </div>
          )}
        </div>
      </aside>
    </>
  )
}
