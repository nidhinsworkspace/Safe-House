import { useEffect, useMemo, useRef, useState } from 'react'
import { CornerDownLeft, Home, Search, X } from 'lucide-react'
import type { ToolDefinition } from '../types/tool'

interface SearchModalProps {
  open: boolean
  tools: ToolDefinition[]
  onClose: () => void
  onSelectTool: (id: string | null) => void
}

interface SearchItem {
  id: string
  title: string
  subtitle: string
  badge: string
  accentColor: string
  accentTextColor: string
  keywords: string[]
  icon: ToolDefinition['icon']
  onSelect: () => void
}

export function SearchModal({ open, tools, onClose, onSelectTool }: SearchModalProps) {
  if (!open) return null

  return <SearchModalDialog tools={tools} onClose={onClose} onSelectTool={onSelectTool} />
}

function SearchModalDialog({
  tools,
  onClose,
  onSelectTool,
}: Omit<SearchModalProps, 'open'>) {
  const [query, setQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const allItems = useMemo<SearchItem[]>(() => {
    const toolItems: SearchItem[] = tools.map((tool) => ({
      id: `tool:${tool.id}`,
      title: tool.name,
      subtitle: tool.description,
      badge: tool.category,
      accentColor: tool.accentColor,
      accentTextColor: tool.accentTextColor,
      keywords: [tool.id, tool.category, ...tool.keywords],
      icon: tool.icon,
      onSelect: () => {
        onSelectTool(tool.id)
        onClose()
      },
    }))

    const homeItem: SearchItem = {
      id: 'nav:home',
      title: 'Home',
      subtitle: 'Return to the Safe House landing page',
      badge: 'Landing',
      accentColor: '#9F1239',
      accentTextColor: '#FFFFFF',
      keywords: ['home', 'landing', 'start', 'safe house'],
      icon: Home,
      onSelect: () => {
        onSelectTool(null)
        onClose()
      },
    }

    return [...toolItems, homeItem]
  }, [tools, onSelectTool, onClose])

  const filteredItems = useMemo(() => {
    const trimmed = query.trim().toLowerCase()
    if (!trimmed) return allItems
    return allItems.filter((item) => {
      const haystack = [item.title, item.subtitle, item.badge, ...item.keywords]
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
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#110E0E]/85 px-4 pt-[14vh]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Search tools"
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#332727] bg-[#1A1515]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[#332727] px-4 py-3.5">
          <Search className="h-4 w-4 shrink-0 text-[#E5B94B]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setSelectedIndex(0)
            }}
            placeholder="Search tools..."
            className="w-full bg-transparent text-sm text-[#FFFFFF] placeholder-[#A3AAB5]/70 outline-none"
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
              className="rounded-md p-1 text-[#A3AAB5] transition-colors hover:bg-[#221C1C] hover:text-[#FFFFFF]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <kbd className="hidden rounded border border-[#332727] bg-[#110E0E] px-1.5 py-0.5 font-mono text-[10px] text-[#A3AAB5] sm:inline-block">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {filteredItems.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-sm font-medium text-[#FFFFFF]">No matching tools</p>
              <p className="mt-1 text-xs text-[#A3AAB5]">
                Try searching by tool name or file format.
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
                        isSelected ? 'bg-[#241D1D]' : 'hover:bg-[#201919]'
                      }`}
                    >
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                        style={{
                          backgroundColor: item.accentColor,
                          color: item.accentTextColor,
                        }}
                      >
                        <Icon className="h-4 w-4" />
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold text-[#FFFFFF]">
                            {item.title}
                          </span>
                          <span
                            className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                            style={{
                              backgroundColor: `${item.accentColor}1E`,
                              color: item.accentColor,
                            }}
                          >
                            {item.badge}
                          </span>
                        </div>
                        <p className="truncate text-xs text-[#A3AAB5]">{item.subtitle}</p>
                      </div>

                      {isSelected && (
                        <CornerDownLeft
                          className="h-3.5 w-3.5 shrink-0"
                          style={{ color: item.accentColor }}
                        />
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#332727] bg-[#151111] px-4 py-2 text-[11px] text-[#A3AAB5]">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-[#332727] bg-[#110E0E] px-1 py-0.5 font-mono text-[10px] text-[#F5ECEC]">
                ↑↓
              </kbd>
              Navigate
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-[#332727] bg-[#110E0E] px-1 py-0.5 font-mono text-[10px] text-[#F5ECEC]">
                ↵
              </kbd>
              Open
            </span>
          </div>
          <span className="font-mono text-[11px] text-[#A3AAB5]">
            {filteredItems.length} {filteredItems.length === 1 ? 'result' : 'results'}
          </span>
        </div>
      </div>
    </div>
  )
}
