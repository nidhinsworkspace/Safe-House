import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CornerDownLeft,
  LayoutGrid,
  PanelLeft,
  Search,
  X,
} from 'lucide-react'
import type { ToolDefinition } from '../types/tool'

interface SearchModalProps {
  open: boolean
  tools: ToolDefinition[]
  onClose: () => void
  onSelectTool: (id: string | null) => void
  onToggleSidebar: () => void
}

interface SearchItem {
  id: string
  title: string
  subtitle: string
  group: 'Tools' | 'Navigation'
  badge?: string
  keywords: string[]
  icon: ToolDefinition['icon']
  onSelect: () => void
}

export function SearchModal({
  open,
  tools,
  onClose,
  onSelectTool,
  onToggleSidebar,
}: SearchModalProps) {
  if (!open) return null

  return (
    <SearchModalDialog
      tools={tools}
      onClose={onClose}
      onSelectTool={onSelectTool}
      onToggleSidebar={onToggleSidebar}
    />
  )
}

function SearchModalDialog({
  tools,
  onClose,
  onSelectTool,
  onToggleSidebar,
}: Omit<SearchModalProps, 'open'>) {
  const [query, setQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const allItems = useMemo<SearchItem[]>(() => {
    const toolItems: SearchItem[] = tools.map((tool) => ({
      id: `tool:${tool.id}`,
      title: tool.name,
      subtitle: tool.description,
      group: 'Tools',
      badge: tool.category,
      keywords: [tool.id, tool.category, ...tool.keywords],
      icon: tool.icon,
      onSelect: () => {
        onSelectTool(tool.id)
        onClose()
      },
    }))

    const navItems: SearchItem[] = [
      {
        id: 'nav:overview',
        title: 'Workspace Overview',
        subtitle: 'Return to the dashboard home and tool directory',
        group: 'Navigation',
        badge: 'Home',
        keywords: ['home', 'dashboard', 'overview', 'all tools'],
        icon: LayoutGrid,
        onSelect: () => {
          onSelectTool(null)
          onClose()
        },
      },
      {
        id: 'nav:toggle-sidebar',
        title: 'Toggle Sidebar',
        subtitle: 'Collapse or expand the left navigation rail',
        group: 'Navigation',
        badge: 'Layout',
        keywords: ['sidebar', 'collapse', 'expand', 'rail', 'layout'],
        icon: PanelLeft,
        onSelect: () => {
          onToggleSidebar()
          onClose()
        },
      },
    ]

    return [...toolItems, ...navItems]
  }, [tools, onSelectTool, onToggleSidebar, onClose])

  const filteredItems = useMemo(() => {
    const trimmed = query.trim().toLowerCase()
    if (!trimmed) return allItems
    return allItems.filter((item) => {
      const haystack = [item.title, item.subtitle, item.badge ?? '', ...item.keywords]
        .join(' ')
        .toLowerCase()
      return haystack.includes(trimmed)
    })
  }, [allItems, query])

  const activeIndex =
    filteredItems.length === 0 ? 0 : Math.min(selectedIndex, filteredItems.length - 1)

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      inputRef.current?.focus()
    })
    return () => window.cancelAnimationFrame(frame)
  }, [])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }

      if (filteredItems.length === 0) return

      if (event.key === 'ArrowDown') {
        event.preventDefault()
        setSelectedIndex((prev) => (prev + 1) % filteredItems.length)
      } else if (event.key === 'ArrowUp') {
        event.preventDefault()
        setSelectedIndex((prev) => (prev - 1 + filteredItems.length) % filteredItems.length)
      } else if (event.key === 'Enter') {
        event.preventDefault()
        filteredItems[activeIndex]?.onSelect()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [filteredItems, activeIndex, onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-[12vh] backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Search tools and commands"
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#2E2E2E] bg-[#1E1E1E] shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Search input header */}
        <div className="flex items-center gap-3 border-b border-[#2B2B2B] px-4 py-3.5">
          <Search className="h-4 w-4 shrink-0 text-[#E5D07B]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setSelectedIndex(0)
            }}
            placeholder="Search tools, categories, or commands..."
            className="w-full bg-transparent text-sm text-[#EDEDED] placeholder-[#6B6B6B] outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('')
                setSelectedIndex(0)
                inputRef.current?.focus()
              }}
              aria-label="Clear search"
              className="rounded-md p-1 text-[#787878] transition-colors hover:bg-[#2A2A2A] hover:text-[#EDEDED]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <kbd className="hidden rounded border border-[#323232] bg-[#151515] px-1.5 py-0.5 font-mono text-[10px] text-[#8A8A8A] sm:inline-block">
            ESC
          </kbd>
        </div>

        {/* Results list */}
        <div className="max-h-80 overflow-y-auto p-2">
          {filteredItems.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-sm font-medium text-[#EDEDED]">No matching tools found</p>
              <p className="mt-1 text-xs text-[#787878]">
                Try searching by tool name, category, or keyword.
              </p>
            </div>
          ) : (
            <ul className="space-y-1">
              {filteredItems.map((item, index) => {
                const Icon = item.icon
                const isSelected = index === activeIndex
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={item.onSelect}
                      onMouseEnter={() => setSelectedIndex(index)}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                        isSelected
                          ? 'bg-[#262626] text-[#EDEDED]'
                          : 'text-[#9A9A9A] hover:bg-[#232323]'
                      }`}
                    >
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                          isSelected
                            ? 'border-[#E5D07B]/35 bg-[#E5D07B]/10 text-[#E5D07B]'
                            : 'border-[#2E2E2E] bg-[#161616] text-[#8A8A8A]'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium text-[#EDEDED]">
                            {item.title}
                          </span>
                          {item.badge && (
                            <span className="rounded border border-[#2F2F2F] bg-[#161616] px-1.5 py-0.5 text-[10px] font-medium text-[#9A9A9A]">
                              {item.badge}
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs text-[#787878]">{item.subtitle}</p>
                      </div>

                      {isSelected && (
                        <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-[#E5D07B]" />
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        {/* Modal footer hints */}
        <div className="flex items-center justify-between border-t border-[#2B2B2B] bg-[#181818] px-4 py-2 text-[11px] text-[#787878]">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-[#2E2E2E] bg-[#121212] px-1 py-0.5 font-mono text-[10px] text-[#9A9A9A]">
                ↑↓
              </kbd>
              Navigate
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-[#2E2E2E] bg-[#121212] px-1 py-0.5 font-mono text-[10px] text-[#9A9A9A]">
                ↵
              </kbd>
              Open
            </span>
          </div>
          <span className="font-mono text-[11px] text-[#6B6B6B]">
            {filteredItems.length} {filteredItems.length === 1 ? 'result' : 'results'}
          </span>
        </div>
      </div>
    </div>
  )
}
