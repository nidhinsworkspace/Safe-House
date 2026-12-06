import { useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  ImagePlus,
  Link2,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Wifi,
  X,
} from 'lucide-react'
import { QRCodeCanvas, QRCodeSVG } from 'qrcode.react'

type PresetTab = 'url' | 'wifi'
type WifiEncryption = 'WPA' | 'WEP' | 'nopass'
type ErrorCorrectionLevel = 'L' | 'M' | 'Q' | 'H'

const PRESET_TABS: { id: PresetTab; label: string; icon: typeof Link2 }[] = [
  { id: 'url', label: 'URL / Plain Text', icon: Link2 },
  { id: 'wifi', label: 'Wi-Fi', icon: Wifi },
]

const ERROR_LEVELS: { level: ErrorCorrectionLevel; hint: string }[] = [
  { level: 'L', hint: '7%' },
  { level: 'M', hint: '15%' },
  { level: 'Q', hint: '25%' },
  { level: 'H', hint: '30%' },
]

const DEFAULT_FG = '#14532D'
const DEFAULT_BG = '#FFFFFF'
const PREVIEW_SIZE = 240
const EXPORT_PNG_SIZE = 1024
const PREVIEW_LOGO_SIZE = 48

function escapeWifiField(value: string): string {
  return value.replace(/([\\;,"':])/g, '\\$1')
}

function parseHexLuminance(hex: string): number | null {
  const match = /^#([0-9a-f]{6})$/i.exec(hex.trim())
  if (!match) return null
  const intVal = Number.parseInt(match[1], 16)
  const channels = [(intVal >> 16) & 255, (intVal >> 8) & 255, intVal & 255].map((c) => {
    const srgb = c / 255
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
}

function getContrastAnalysis(fg: string, bg: string): {
  ratio: number
  lowContrast: boolean
  inverted: boolean
} {
  const lFg = parseHexLuminance(fg)
  const lBg = parseHexLuminance(bg)
  if (lFg === null || lBg === null) {
    return { ratio: 21, lowContrast: false, inverted: false }
  }
  const lighter = Math.max(lFg, lBg)
  const darker = Math.min(lFg, lBg)
  const ratio = (lighter + 0.05) / (darker + 0.05)
  return {
    ratio,
    lowContrast: ratio < 3.5,
    inverted: lFg > lBg + 0.05,
  }
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function QrGenerator() {
  const [activeTab, setActiveTab] = useState<PresetTab>('url')

  // Preset 1: URL / Plain Text
  const [urlText, setUrlText] = useState('')

  // Preset 2: Wi-Fi
  const [wifiSsid, setWifiSsid] = useState('')
  const [wifiPassword, setWifiPassword] = useState('')
  const [wifiEncryption, setWifiEncryption] = useState<WifiEncryption>('WPA')
  const [showWifiPassword, setShowWifiPassword] = useState(false)

  // Customization
  const [fgColor, setFgColor] = useState(DEFAULT_FG)
  const [bgColor, setBgColor] = useState(DEFAULT_BG)
  const [errorLevel, setErrorLevel] = useState<ErrorCorrectionLevel>('M')
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null)
  const [logoName, setLogoName] = useState<string | null>(null)
  const [logoError, setLogoError] = useState<string | null>(null)
  const [copiedPayload, setCopiedPayload] = useState(false)

  const svgRef = useRef<SVGSVGElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const logoInputRef = useRef<HTMLInputElement>(null)

  const qrPayload = useMemo(() => {
    switch (activeTab) {
      case 'url': {
        return urlText.trim()
      }
      case 'wifi': {
        const ssid = wifiSsid.trim()
        if (!ssid) return ''
        const escapedSsid = escapeWifiField(ssid)
        if (wifiEncryption === 'nopass') {
          return `WIFI:T:nopass;S:${escapedSsid};;`
        }
        const escapedPass = escapeWifiField(wifiPassword)
        return `WIFI:T:${wifiEncryption};S:${escapedSsid};P:${escapedPass};;`
      }
    }
  }, [activeTab, urlText, wifiSsid, wifiPassword, wifiEncryption])

  const contrast = useMemo(
    () => getContrastAnalysis(fgColor, bgColor),
    [fgColor, bgColor],
  )

  const handleClearAll = () => {
    setUrlText('')
    setWifiSsid('')
    setWifiPassword('')
    setWifiEncryption('WPA')
    setShowWifiPassword(false)
    setLogoDataUrl(null)
    setLogoName(null)
    setLogoError(null)
    setCopiedPayload(false)
    if (logoInputRef.current) {
      logoInputRef.current.value = ''
    }
  }

  const handleLogoUpload = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setLogoError('Please choose a valid image file (PNG, JPG, SVG, or WebP).')
      return
    }

    setLogoError(null)
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLogoDataUrl(reader.result)
        setLogoName(file.name)
      }
    }
    reader.onerror = () => {
      setLogoError('Could not read the selected logo image.')
    }
    reader.readAsDataURL(file)
  }

  const handleRemoveLogo = () => {
    setLogoDataUrl(null)
    setLogoName(null)
    setLogoError(null)
    if (logoInputRef.current) {
      logoInputRef.current.value = ''
    }
  }

  const handleCopyPayload = async () => {
    if (!qrPayload) return
    try {
      await navigator.clipboard.writeText(qrPayload)
      setCopiedPayload(true)
      window.setTimeout(() => setCopiedPayload(false), 1500)
    } catch {
      // Clipboard write unavailable in non-HTTPS contexts; ignore silently
    }
  }

  const handleDownloadSvg = () => {
    if (!qrPayload || !svgRef.current) return
    const serializer = new XMLSerializer()
    const svgString = serializer.serializeToString(svgRef.current)
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' })
    triggerDownload(blob, `qr-${activeTab}.svg`)
  }

  const handleDownloadPng = () => {
    if (!qrPayload || !canvasRef.current) return
    canvasRef.current.toBlob((blob) => {
      if (blob) {
        triggerDownload(blob, `qr-${activeTab}.png`)
      }
    }, 'image/png')
  }

  const previewImageSettings = logoDataUrl
    ? {
        src: logoDataUrl,
        height: PREVIEW_LOGO_SIZE,
        width: PREVIEW_LOGO_SIZE,
        excavate: true,
      }
    : undefined

  const exportLogoSize = Math.round((PREVIEW_LOGO_SIZE / PREVIEW_SIZE) * EXPORT_PNG_SIZE)
  const exportImageSettings = logoDataUrl
    ? {
        src: logoDataUrl,
        height: exportLogoSize,
        width: exportLogoSize,
        excavate: true,
      }
    : undefined

  return (
    <div className="space-y-6">
      <input
        ref={logoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) handleLogoUpload(file)
          event.target.value = ''
        }}
      />

      {/* Privacy Banner + Clear Button */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D2B7B7] bg-[#FFFFFF] px-4 py-3">
        <div className="flex items-center gap-2 text-xs font-medium text-[#6E4747]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#14532D]" />
          <span>Generated locally — nothing is uploaded or stored</span>
        </div>

        <button
          type="button"
          onClick={handleClearAll}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#D2B7B7] bg-[#FFEFEF] px-3 py-1.5 text-xs font-semibold text-[#4F1919] transition-colors hover:border-[#14532D] hover:text-[#14532D]"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Clear</span>
        </button>
      </div>

      {/* Preset Tabs */}
      <div className="inline-flex flex-wrap gap-1.5 rounded-xl border border-[#D2B7B7] bg-[#FFFFFF] p-1">
        {PRESET_TABS.map((tab) => {
          const Icon = tab.icon
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                isActive
                  ? 'bg-[#14532D] text-white'
                  : 'text-[#6E4747] hover:text-[#4F1919]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          )
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column: Preset Inputs + Customization */}
        <div className="space-y-4 lg:col-span-7">
          <section className="space-y-4 rounded-xl border border-[#D2B7B7] bg-[#FFFFFF] p-5">
            {activeTab === 'url' && (
              <div>
                <label
                  htmlFor="qr-url-input"
                  className="block text-xs font-medium text-[#6E4747]"
                >
                  URL or Plain Text
                </label>
                <textarea
                  id="qr-url-input"
                  rows={4}
                  value={urlText}
                  onChange={(event) => setUrlText(event.target.value)}
                  placeholder="https://example.com or any private text..."
                  className="mt-2 w-full resize-none rounded-lg border border-[#D2B7B7] bg-[#FFF8F8] px-3.5 py-2.5 text-sm text-[#4F1919] placeholder-[#6E4747]/60 outline-none transition-colors focus:border-[#14532D]"
                />
              </div>
            )}

            {activeTab === 'wifi' && (
              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="qr-wifi-ssid"
                    className="block text-xs font-medium text-[#6E4747]"
                  >
                    Network Name (SSID)
                  </label>
                  <input
                    id="qr-wifi-ssid"
                    type="text"
                    value={wifiSsid}
                    onChange={(event) => setWifiSsid(event.target.value)}
                    placeholder="MyHomeWiFi"
                    autoComplete="off"
                    className="mt-1.5 w-full rounded-lg border border-[#D2B7B7] bg-[#FFF8F8] px-3 py-2 text-sm text-[#4F1919] placeholder-[#6E4747]/60 outline-none transition-colors focus:border-[#14532D]"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="qr-wifi-encryption"
                      className="block text-xs font-medium text-[#6E4747]"
                    >
                      Encryption
                    </label>
                    <select
                      id="qr-wifi-encryption"
                      value={wifiEncryption}
                      onChange={(event) =>
                        setWifiEncryption(event.target.value as WifiEncryption)
                      }
                      className="mt-1.5 w-full rounded-lg border border-[#D2B7B7] bg-[#FFF8F8] px-3 py-2 text-sm text-[#4F1919] outline-none transition-colors focus:border-[#14532D]"
                    >
                      <option value="WPA">WPA / WPA2 / WPA3</option>
                      <option value="WEP">WEP</option>
                      <option value="nopass">None (Open)</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="qr-wifi-password"
                      className="block text-xs font-medium text-[#6E4747]"
                    >
                      Password
                    </label>
                    <div className="relative mt-1.5">
                      <input
                        id="qr-wifi-password"
                        type={showWifiPassword ? 'text' : 'password'}
                        disabled={wifiEncryption === 'nopass'}
                        value={wifiEncryption === 'nopass' ? '' : wifiPassword}
                        onChange={(event) => setWifiPassword(event.target.value)}
                        placeholder={
                          wifiEncryption === 'nopass' ? 'No password needed' : 'Wi-Fi password'
                        }
                        autoComplete="off"
                        className="w-full rounded-lg border border-[#D2B7B7] bg-[#FFF8F8] py-2 pr-10 pl-3 text-sm text-[#4F1919] placeholder-[#6E4747]/60 outline-none transition-colors focus:border-[#14532D] disabled:cursor-not-allowed disabled:opacity-50"
                      />
                      <button
                        type="button"
                        disabled={wifiEncryption === 'nopass'}
                        onClick={() => setShowWifiPassword((prev) => !prev)}
                        aria-label={showWifiPassword ? 'Hide password' : 'Show password'}
                        title={showWifiPassword ? 'Hide password' : 'Show password'}
                        className="absolute inset-y-0 right-1.5 my-auto inline-flex h-7 w-7 items-center justify-center rounded-md text-[#6E4747] transition-colors hover:text-[#4F1919] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {showWifiPassword ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Formatted QR string preview */}
            <div className="border-t border-[#D2B7B7] pt-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6E4747]">
                  Encoded String
                </span>
                <button
                  type="button"
                  disabled={!qrPayload}
                  onClick={() => void handleCopyPayload()}
                  className="inline-flex items-center gap-1 rounded-md border border-[#D2B7B7] bg-[#FFEFEF] px-2 py-1 text-[11px] font-medium text-[#6E4747] transition-colors hover:text-[#4F1919] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {copiedPayload ? (
                    <>
                      <Check className="h-3 w-3 text-[#14532D]" />
                      <span className="text-[#14532D]">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="mt-2 max-h-24 overflow-auto rounded-lg border border-[#D2B7B7] bg-[#FFF8F8] px-3 py-2 font-mono text-xs whitespace-pre-wrap break-all text-[#6E4747]">
                {qrPayload || 'Enter fields above to generate QR payload...'}
              </pre>
            </div>
          </section>

          {/* Customization Controls */}
          <section className="space-y-5 rounded-xl border border-[#D2B7B7] bg-[#FFFFFF] p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6E4747]">
                Appearance &amp; Error Correction
              </h3>
              {(fgColor !== DEFAULT_FG || bgColor !== DEFAULT_BG) && (
                <button
                  type="button"
                  onClick={() => {
                    setFgColor(DEFAULT_FG)
                    setBgColor(DEFAULT_BG)
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6E4747] hover:text-[#14532D]"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reset colors</span>
                </button>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="qr-fg-color"
                  className="block text-xs font-medium text-[#6E4747]"
                >
                  Foreground Color
                </label>
                <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-[#D2B7B7] bg-[#FFF8F8] px-2.5 py-1.5">
                  <input
                    id="qr-fg-color"
                    type="color"
                    value={fgColor}
                    onChange={(event) => setFgColor(event.target.value)}
                    className="h-7 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                  <span className="font-mono text-xs font-medium uppercase text-[#4F1919]">
                    {fgColor}
                  </span>
                </div>
              </div>

              <div>
                <label
                  htmlFor="qr-bg-color"
                  className="block text-xs font-medium text-[#6E4747]"
                >
                  Background Color
                </label>
                <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-[#D2B7B7] bg-[#FFF8F8] px-2.5 py-1.5">
                  <input
                    id="qr-bg-color"
                    type="color"
                    value={bgColor}
                    onChange={(event) => setBgColor(event.target.value)}
                    className="h-7 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                  <span className="font-mono text-xs font-medium uppercase text-[#4F1919]">
                    {bgColor}
                  </span>
                </div>
              </div>
            </div>

            {(contrast.lowContrast || contrast.inverted) && (
              <div className="flex items-start gap-2.5 rounded-lg border border-[#7F1D1D]/40 bg-[#FFEFEF] px-3 py-2.5 text-xs font-medium text-[#7F1D1D]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  {contrast.lowContrast
                    ? `Low color contrast (${contrast.ratio.toFixed(1)}:1). QR scanners may struggle to read this code reliably.`
                    : 'Light foreground on dark background may fail on some older QR scanners.'}
                </div>
              </div>
            )}

            <div>
              <span className="block text-xs font-medium text-[#6E4747]">
                Error Correction Level
              </span>
              <div className="mt-2 grid grid-cols-4 gap-2">
                {ERROR_LEVELS.map(({ level, hint }) => {
                  const active = errorLevel === level
                  return (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setErrorLevel(level)}
                      className={`rounded-lg border px-3 py-2 text-center transition-colors ${
                        active
                          ? 'border-[#14532D] bg-[#14532D] text-white'
                          : 'border-[#D2B7B7] bg-[#FFEFEF] text-[#6E4747] hover:text-[#4F1919]'
                      }`}
                    >
                      <div className="text-xs font-semibold">{level}</div>
                      <div
                        className={`font-mono text-[10px] ${
                          active ? 'text-white/85' : 'text-[#6E4747]'
                        }`}
                      >
                        {hint}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-medium text-[#6E4747]">
                Center Logo (optional, excavated)
              </span>

              {logoDataUrl ? (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-[#D2B7B7] bg-[#FFF8F8] px-3 py-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <img
                      src={logoDataUrl}
                      alt="QR center logo"
                      className="h-8 w-8 shrink-0 rounded border border-[#D2B7B7] bg-[#FFFFFF] object-contain"
                    />
                    <span className="truncate text-xs font-medium text-[#4F1919]">
                      {logoName ?? 'Uploaded logo'}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => logoInputRef.current?.click()}
                      className="rounded-md border border-[#D2B7B7] bg-[#FFFFFF] px-2.5 py-1 text-[11px] font-semibold text-[#4F1919] hover:border-[#14532D]"
                    >
                      Change
                    </button>
                    <button
                      type="button"
                      onClick={handleRemoveLogo}
                      aria-label="Remove logo"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#D2B7B7] bg-[#FFFFFF] text-[#6E4747] hover:text-[#7F1D1D]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#D2B7B7] bg-[#FFEFEF] px-3.5 py-2 text-xs font-semibold text-[#4F1919] transition-colors hover:border-[#14532D] hover:text-[#14532D]"
                >
                  <ImagePlus className="h-3.5 w-3.5 text-[#14532D]" />
                  <span>Upload Center Logo</span>
                </button>
              )}

              {logoDataUrl && (errorLevel === 'L' || errorLevel === 'M') && (
                <p className="text-[11px] text-[#6E4747]">
                  Tip: Level <span className="font-mono font-semibold text-[#14532D]">Q</span> or{' '}
                  <span className="font-mono font-semibold text-[#14532D]">H</span> is recommended
                  when embedding a center logo.
                </p>
              )}

              {logoError && <p className="text-xs font-medium text-[#7F1D1D]">{logoError}</p>}
            </div>
          </section>
        </div>

        {/* Right Column: Live QR Preview & Download */}
        <div className="lg:col-span-5">
          <section className="flex h-full flex-col justify-between space-y-5 rounded-xl border border-[#D2B7B7] bg-[#FFFFFF] p-5">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#4F1919]">Live QR Preview</h3>
                <span className="rounded-md border border-[#D2B7B7] bg-[#FFEFEF] px-2 py-0.5 font-mono text-[11px] font-medium text-[#4F1919]">
                  ECC {errorLevel}
                </span>
              </div>

              <div className="mt-5 flex min-h-[290px] items-center justify-center rounded-xl border border-[#D2B7B7] bg-[#FFF8F8] p-6">
                {qrPayload ? (
                  <div className="overflow-hidden rounded-xl border border-[#D2B7B7] bg-[#FFFFFF]">
                    <QRCodeSVG
                      ref={svgRef}
                      value={qrPayload}
                      size={PREVIEW_SIZE}
                      level={errorLevel}
                      fgColor={fgColor}
                      bgColor={bgColor}
                      marginSize={4}
                      imageSettings={previewImageSettings}
                    />
                  </div>
                ) : (
                  <div className="flex flex-col items-center text-center">
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#D2B7B7] bg-[#FFFFFF] text-[#14532D]">
                      <QrCode className="h-5 w-5" />
                    </span>
                    <p className="mt-3 text-xs text-[#6E4747]">
                      Fill in the active preset fields to render your QR code
                    </p>
                  </div>
                )}
              </div>
            </div>

            {qrPayload && (
              <div
                className="pointer-events-none fixed -left-[9999px] top-0 opacity-0"
                aria-hidden="true"
              >
                <QRCodeCanvas
                  ref={canvasRef}
                  value={qrPayload}
                  size={EXPORT_PNG_SIZE}
                  level={errorLevel}
                  fgColor={fgColor}
                  bgColor={bgColor}
                  marginSize={4}
                  imageSettings={exportImageSettings}
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={!qrPayload}
                onClick={handleDownloadPng}
                className="flex items-center justify-center gap-2 rounded-xl bg-[#14532D] px-4 py-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download PNG</span>
              </button>

              <button
                type="button"
                disabled={!qrPayload}
                onClick={handleDownloadSvg}
                className="flex items-center justify-center gap-2 rounded-xl border border-[#D2B7B7] bg-[#FFEFEF] px-4 py-2.5 text-xs font-semibold text-[#4F1919] transition-colors hover:border-[#14532D] hover:text-[#14532D] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download SVG</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
