import { ArrowUpRight, Blocks, Code2, Command, FolderTree } from 'lucide-react'
import type { ToolDefinition } from '../types/tool'

interface DashboardHomeProps {
  tools: ToolDefinition[]
  categories: string[]
  onSelectTool: (id: string) => void
  onOpenSearch: () => void
}

export function DashboardHome({
  tools,
  categories,
  onSelectTool,
  onOpenSearch,
}: DashboardHomeProps) {
  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-[#2B2B2B] bg-[#1E1E1E] px-3 py-1 text-xs text-[#9A9A9A]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#E5D07B]" />
            Dashboard Shell Ready
          </div>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-[#EDEDED] sm:text-3xl">
            Workspace Overview
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#9A9A9A]">
            A matte dark-mode shell for modular utilities. Select a registered tool below or press{' '}
            <kbd className="rounded border border-[#2E2E2E] bg-[#1E1E1E] px-1.5 py-0.5 font-mono text-xs text-[#E5D07B]">
              Ctrl+K
            </kbd>{' '}
            to jump anywhere.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenSearch}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-[#2E2E2E] bg-[#1E1E1E] px-3.5 py-2 text-xs font-medium text-[#EDEDED] transition-colors hover:border-[#E5D07B]/50 hover:bg-[#242424] sm:self-auto"
        >
          <Command className="h-3.5 w-3.5 text-[#E5D07B]" />
          <span>Open Command Search</span>
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[#2B2B2B] bg-[#1E1E1E] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#9A9A9A]">
            <span>Registered Tools</span>
            <Blocks className="h-4 w-4 text-[#E5D07B]" />
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-[#EDEDED]">
            {tools.length}
          </p>
          <p className="mt-1 text-xs text-[#787878]">Loaded from src/registry.ts</p>
        </div>

        <div className="rounded-xl border border-[#2B2B2B] bg-[#1E1E1E] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#9A9A9A]">
            <span>Categories</span>
            <FolderTree className="h-4 w-4 text-[#9A9A9A]" />
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-[#EDEDED]">
            {categories.length}
          </p>
          <p className="mt-1 truncate text-xs text-[#787878]">
            {categories.join(', ') || 'None'}
          </p>
        </div>

        <div className="rounded-xl border border-[#2B2B2B] bg-[#1E1E1E] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#9A9A9A]">
            <span>Quick Launcher</span>
            <Command className="h-4 w-4 text-[#9A9A9A]" />
          </div>
          <p className="mt-3 font-mono text-2xl font-semibold tracking-tight text-[#E5D07B]">
            Ctrl+K
          </p>
          <p className="mt-1 text-xs text-[#787878]">Instant fuzzy modal search</p>
        </div>
      </div>

      {/* Tool Directory */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium uppercase tracking-wider text-[#9A9A9A]">
            Registered Tools
          </h2>
          <span className="font-mono text-xs text-[#787878]">src/tools/</span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tools.map((tool) => {
            const Icon = tool.icon
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => onSelectTool(tool.id)}
                className="group flex flex-col justify-between rounded-xl border border-[#2B2B2B] bg-[#1E1E1E] p-5 text-left transition-all hover:border-[#E5D07B]/50 hover:bg-[#222222]"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#2F2F2F] bg-[#161616] text-[#E5D07B] transition-colors group-hover:border-[#E5D07B]/35">
                      <Icon className="h-5 w-5" />
                    </span>
                    <ArrowUpRight className="h-4 w-4 text-[#6B6B6B] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#E5D07B]" />
                  </div>

                  <div className="mt-4 flex items-center gap-2">
                    <h3 className="text-base font-medium text-[#EDEDED]">{tool.name}</h3>
                    {tool.badge && (
                      <span className="rounded border border-[#E5D07B]/25 bg-[#E5D07B]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#E5D07B]">
                        {tool.badge}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#9A9A9A]">
                    {tool.description}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-[#282828] pt-3 text-[11px] text-[#787878]">
                  <span>{tool.category}</span>
                  <span className="font-mono text-[#6B6B6B]">{tool.id}</span>
                </div>
              </button>
            )
          })}
        </div>
      </section>

      {/* Extension guide */}
      <section className="rounded-xl border border-[#2B2B2B] bg-[#1E1E1E] p-5">
        <div className="flex items-center gap-2 text-sm font-medium text-[#EDEDED]">
          <Code2 className="h-4 w-4 text-[#E5D07B]" />
          <span>Adding New Tools</span>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-[#9A9A9A]">
          Create a module exporting a <code className="font-mono text-[#EDEDED]">ToolDefinition</code>{' '}
          inside <code className="font-mono text-[#E5D07B]">src/tools/</code>, then import and add it
          to <code className="font-mono text-[#E5D07B]">TOOL_REGISTRY</code> in{' '}
          <code className="font-mono text-[#EDEDED]">src/registry.ts</code>. It will automatically
          appear in the sidebar, overview grid, and <code className="font-mono text-[#EDEDED]">Ctrl+K</code>{' '}
          search modal.
        </p>
      </section>
    </div>
  )
}
