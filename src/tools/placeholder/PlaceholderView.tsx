import { useState } from 'react'
import { Box, Check, Copy, Layers, SlidersHorizontal, Sparkles } from 'lucide-react'

export function PlaceholderView() {
  const [sampleText, setSampleText] = useState(
    'Matte #121212 canvas with #1E1E1E surfaces and #E5D07B accent',
  )
  const [density, setDensity] = useState<'compact' | 'comfortable'>('comfortable')
  const [copied, setCopied] = useState(false)

  const handleCopyPreview = () => {
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-[#2B2B2B] bg-[#1E1E1E] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-[#9A9A9A]">
              Surface Token
            </span>
            <span className="h-2.5 w-2.5 rounded-full bg-[#E5D07B]" />
          </div>
          <p className="mt-3 font-mono text-lg font-medium text-[#EDEDED]">#1E1E1E</p>
          <p className="mt-1 text-xs text-[#787878]">Primary card &amp; panel elevation</p>
        </div>

        <div className="rounded-xl border border-[#2B2B2B] bg-[#1E1E1E] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-[#9A9A9A]">
              Accent Token
            </span>
            <Sparkles className="h-4 w-4 text-[#E5D07B]" />
          </div>
          <p className="mt-3 font-mono text-lg font-medium text-[#E5D07B]">#E5D07B</p>
          <p className="mt-1 text-xs text-[#787878]">Muted yellow active &amp; focus state</p>
        </div>

        <div className="rounded-xl border border-[#2B2B2B] bg-[#1E1E1E] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-[#9A9A9A]">
              Layout Density
            </span>
            <SlidersHorizontal className="h-4 w-4 text-[#9A9A9A]" />
          </div>
          <div className="mt-3 flex gap-2">
            {(['comfortable', 'compact'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setDensity(mode)}
                className={`rounded-lg px-3 py-1 text-xs font-medium capitalize transition-colors ${
                  density === mode
                    ? 'bg-[#E5D07B] text-[#121212]'
                    : 'border border-[#2B2B2B] bg-[#161616] text-[#9A9A9A] hover:text-[#EDEDED]'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-[#2B2B2B] bg-[#1E1E1E] p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#E5D07B]" />
              <h3 className="text-sm font-medium text-[#EDEDED]">Input Surface Test</h3>
            </div>
            <span className="rounded-md border border-[#2B2B2B] bg-[#161616] px-2 py-0.5 font-mono text-[11px] text-[#9A9A9A]">
              Placeholder
            </span>
          </div>

          <label className="block text-xs font-medium text-[#9A9A9A]" htmlFor="placeholder-input">
            Sample workspace input
          </label>
          <textarea
            id="placeholder-input"
            rows={density === 'compact' ? 3 : 5}
            value={sampleText}
            onChange={(event) => setSampleText(event.target.value)}
            className="mt-2 w-full resize-none rounded-lg border border-[#2B2B2B] bg-[#161616] px-3.5 py-2.5 text-sm text-[#EDEDED] placeholder-[#6B6B6B] outline-none transition-colors focus:border-[#E5D07B]/70"
            placeholder="Type anything to test focus states and spacing..."
          />

          <div className="mt-4 flex items-center justify-between">
            <span className="font-mono text-xs text-[#787878]">{sampleText.length} chars</span>
            <button
              type="button"
              onClick={() =>
                setSampleText('Matte #121212 canvas with #1E1E1E surfaces and #E5D07B accent')
              }
              className="rounded-lg border border-[#2B2B2B] bg-[#262626] px-3 py-1.5 text-xs font-medium text-[#EDEDED] transition-colors hover:border-[#383838] hover:bg-[#2E2E2E]"
            >
              Reset Text
            </button>
          </div>
        </section>

        <section className="rounded-xl border border-[#2B2B2B] bg-[#1E1E1E] p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Box className="h-4 w-4 text-[#9A9A9A]" />
              <h3 className="text-sm font-medium text-[#EDEDED]">Output Preview Card</h3>
            </div>
            <button
              type="button"
              onClick={handleCopyPreview}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2B2B2B] bg-[#161616] px-2.5 py-1 text-xs font-medium text-[#9A9A9A] transition-colors hover:border-[#E5D07B]/40 hover:text-[#EDEDED]"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#E5D07B]" />
                  <span className="text-[#E5D07B]">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>

          <div
            className={`rounded-lg border border-[#2B2B2B] bg-[#161616] font-mono text-xs leading-relaxed text-[#CCCCCC] ${
              density === 'compact' ? 'p-3' : 'p-4'
            }`}
          >
            <div className="text-[#787878]">// layout-sandbox.preview</div>
            <div className="mt-2 break-words text-[#EDEDED]">
              {sampleText || '(empty preview)'}
            </div>
          </div>

          <p className="mt-4 text-xs leading-relaxed text-[#787878]">
            This dummy placeholder tool exists solely to verify sidebar navigation,{' '}
            <kbd className="rounded border border-[#2B2B2B] bg-[#161616] px-1.5 py-0.5 font-mono text-[11px] text-[#E5D07B]">
              Ctrl+K
            </kbd>{' '}
            search routing, and matte card layout spacing.
          </p>
        </section>
      </div>
    </div>
  )
}
