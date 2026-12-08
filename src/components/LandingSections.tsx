import { Fragment, useEffect, useState } from 'react'
import {
  ArrowDown,
  ArrowRight,
  Cpu,
  Database,
  Download,
  FileText,
  HardDrive,
  ImageIcon,
  Laptop,
  Lock,
  QrCode,
  Server,
  ShieldCheck,
  Wifi,
  WifiOff,
} from 'lucide-react'

interface StepNode {
  label: string
  sublabel: string
  icon: typeof Laptop
  highlight?: boolean
}

const CLOUD_STEPS: StepNode[] = [
  { label: 'Device', sublabel: 'Local file', icon: Laptop },
  { label: 'Remote Server', sublabel: 'Network upload', icon: Server },
  { label: 'Temp Storage', sublabel: 'Disk retention', icon: Database },
  { label: 'Download', sublabel: 'Re-fetch output', icon: Download },
]

const SAFE_HOUSE_STEPS: StepNode[] = [
  { label: 'Device', sublabel: 'Local file', icon: Laptop },
  { label: 'Browser Sandbox', sublabel: 'Isolated RAM', icon: ShieldCheck, highlight: true },
  { label: 'Instant Local Export', sublabel: 'Zero egress', icon: HardDrive },
]

interface UseCaseItem {
  id: string
  toolId: string
  toolLabel: string
  title: string
  description: string
  accentColor: string
  icon: typeof FileText
}

const USE_CASES: UseCaseItem[] = [
  {
    id: 'sensitive-docs',
    toolId: 'pdf-converter',
    toolLabel: 'Open PDF Converter',
    title: 'Sensitive Document Prep',
    description:
      'Convert tax PDFs, IDs, contracts, and medical scans into clean images or merged documents without files ever leaving RAM.',
    accentColor: '#E11D48',
    icon: FileText,
  },
  {
    id: 'web-assets',
    toolId: 'image-resizer',
    toolLabel: 'Open Image Resizer',
    title: 'Web Asset Optimization',
    description:
      'Resize, compress, and transcode PNG, JPEG, and WebP production assets with instant Canvas previews and zero server queues.',
    accentColor: '#E5B94B',
    icon: ImageIcon,
  },
  {
    id: 'offline-qr',
    toolId: 'qr-generator',
    toolLabel: 'Open QR Generator',
    title: 'Zero-Tracking Offline QR Codes',
    description:
      'Create Wi-Fi credentials, internal URLs, and crisp SVG/PNG codes locally with zero link shorteners, redirects, or telemetry.',
    accentColor: '#D1D5DB',
    icon: QrCode,
  },
]

export function TelemetryStrip() {
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  )

  useEffect(() => {
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  return (
    <section
      aria-label="Live privacy telemetry"
      className="w-full border-y border-[#332727] bg-[#161212]"
    >
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-2.5 px-4 py-2.5 font-mono text-[11px] sm:px-6 sm:text-xs">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <div className="flex items-center gap-2 text-[#D1D5DB]">
            <span className="h-2 w-2 rounded-full bg-[#E5B94B]" />
            <span className="tracking-wide text-[#FFFFFF]">0 KB UPLOADED</span>
          </div>

          <span className="hidden h-3.5 w-px bg-[#332727] sm:inline-block" aria-hidden="true" />

          <div className="flex items-center gap-2 text-[#A3AAB5]">
            <Cpu className="h-3.5 w-3.5 text-[#D1D5DB]" />
            <span className="tracking-wide">
              PROCESSING: <span className="text-[#F5ECEC]">LOCAL BROWSER RAM</span>
            </span>
          </div>
        </div>

        <div
          aria-live="polite"
          className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-0.5 transition-colors ${
            isOnline
              ? 'border-[#332727] bg-[#110E0E] text-[#D1D5DB]'
              : 'border-[#E5B94B] bg-[#E5B94B]/15 text-[#E5B94B]'
          }`}
        >
          {isOnline ? (
            <>
              <Wifi className="h-3 w-3 text-[#E5B94B]" />
              <span className="font-semibold tracking-wide">WORKS OFFLINE</span>
            </>
          ) : (
            <>
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#E5B94B] opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#E5B94B]" />
              </span>
              <WifiOff className="h-3 w-3 text-[#E5B94B]" />
              <span className="font-semibold tracking-wide">
                OFFLINE MODE ACTIVE — FULLY OPERATIONAL
              </span>
            </>
          )}
        </div>
      </div>
    </section>
  )
}

export function ArchitectureComparison() {
  return (
    <section aria-labelledby="architecture-heading" className="space-y-5">
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#E5B94B]">
            Zero-Knowledge Architecture
          </p>
          <h2
            id="architecture-heading"
            className="mt-1 text-lg font-bold tracking-tight text-[#FFFFFF] sm:text-xl"
          >
            Cloud Pipelines vs. Safe House
          </h2>
        </div>
        <p className="text-xs text-[#A3AAB5]">
          Every file stays inside your browser tab&apos;s isolated memory.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Left: Standard Cloud Converters */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#332727] bg-[#1A1515] p-4 sm:p-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#FFFFFF]">
                Standard Cloud Converters
              </h3>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E11D48]/50 bg-[#E11D48]/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-[#E11D48]">
                External Transit
              </span>
            </div>

            <div className="mt-4 flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:gap-1.5">
              {CLOUD_STEPS.map((step, index) => {
                const Icon = step.icon
                return (
                  <Fragment key={step.label}>
                    <div className="flex flex-1 items-center gap-2.5 rounded-xl border border-[#332727] bg-[#110E0E] px-3 py-2.5 sm:flex-col sm:gap-1.5 sm:px-2 sm:py-3 sm:text-center">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#332727] bg-[#1A1515] text-[#D1D5DB]">
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold leading-tight text-[#F5ECEC]">
                          {step.label}
                        </div>
                        <div className="mt-0.5 text-[10px] text-[#A3AAB5]">{step.sublabel}</div>
                      </div>
                    </div>

                    {index < CLOUD_STEPS.length - 1 && (
                      <div className="flex shrink-0 items-center justify-center text-[#E11D48]/80">
                        <ArrowDown className="h-3.5 w-3.5 sm:hidden" />
                        <ArrowRight className="hidden h-3.5 w-3.5 sm:block" />
                      </div>
                    )}
                  </Fragment>
                )
              })}
            </div>
          </div>

          <p className="mt-4 border-t border-[#332727] pt-3 text-xs leading-relaxed text-[#A3AAB5]">
            Files traverse external networks, wait in third-party server queues, and rely on remote
            cleanup policies.
          </p>
        </div>

        {/* Right: Safe House */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#E5B94B]/45 bg-[#1A1515] p-4 sm:p-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-[#E5B94B]" />
                <h3 className="text-sm font-semibold text-[#FFFFFF]">Safe House</h3>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5B94B]/50 bg-[#E5B94B]/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-[#E5B94B]">
                On-Device Only
              </span>
            </div>

            <div className="mt-4 flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:gap-2">
              {SAFE_HOUSE_STEPS.map((step, index) => {
                const Icon = step.icon
                return (
                  <Fragment key={step.label}>
                    <div
                      className={`flex flex-1 items-center gap-2.5 rounded-xl border px-3 py-2.5 sm:flex-col sm:gap-1.5 sm:px-2.5 sm:py-3 sm:text-center ${
                        step.highlight
                          ? 'border-[#E5B94B]/60 bg-[#221C1C]'
                          : 'border-[#332727] bg-[#110E0E]'
                      }`}
                    >
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          step.highlight
                            ? 'bg-[#E5B94B] text-[#110E0E]'
                            : 'border border-[#332727] bg-[#1A1515] text-[#D1D5DB]'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold leading-tight text-[#FFFFFF]">
                          {step.label}
                        </div>
                        <div className="mt-0.5 text-[10px] text-[#A3AAB5]">{step.sublabel}</div>
                      </div>
                    </div>

                    {index < SAFE_HOUSE_STEPS.length - 1 && (
                      <div className="flex shrink-0 items-center justify-center text-[#E5B94B]">
                        <ArrowDown className="h-3.5 w-3.5 sm:hidden" />
                        <ArrowRight className="hidden h-3.5 w-3.5 sm:block" />
                      </div>
                    )}
                  </Fragment>
                )
              })}
            </div>
          </div>

          <p className="mt-4 border-t border-[#332727] pt-3 text-xs leading-relaxed text-[#A3AAB5]">
            HTML5 Canvas, WebAssembly, and local workers transform bytes strictly inside your
            browser sandbox with zero uploads.
          </p>
        </div>
      </div>
    </section>
  )
}

export function UseCaseStrip({ onSelectTool }: { onSelectTool: (id: string) => void }) {
  return (
    <section aria-labelledby="use-cases-heading" className="space-y-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#D1D5DB]">
            Built For Real Work
          </p>
          <h2
            id="use-cases-heading"
            className="mt-1 text-lg font-bold tracking-tight text-[#FFFFFF] sm:text-xl"
          >
            Where Local-First Matters
          </h2>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {USE_CASES.map((item) => {
          const Icon = item.icon
          return (
            <div
              key={item.id}
              className="flex flex-col justify-between rounded-2xl border border-[#332727] bg-[#1A1515] p-4 transition-colors hover:border-[#4A3939] sm:p-5"
            >
              <div>
                <div className="flex items-center gap-3">
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border"
                    style={{
                      backgroundColor: `${item.accentColor}1A`,
                      borderColor: `${item.accentColor}55`,
                      color: item.accentColor,
                    }}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <h3 className="text-sm font-semibold tracking-tight text-[#FFFFFF]">
                    {item.title}
                  </h3>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-[#A3AAB5]">{item.description}</p>
              </div>

              <div className="mt-4 pt-1">
                <button
                  type="button"
                  onClick={() => onSelectTool(item.toolId)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold transition-opacity hover:opacity-85"
                  style={{ color: item.accentColor }}
                >
                  <span>{item.toolLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
