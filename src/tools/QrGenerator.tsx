import { useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ImagePlus,
  Link2,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Trash2,
  UserSquare2,
  Wallet,
  Wifi,
  X,
} from 'lucide-react'
import { QRCodeCanvas, QRCodeSVG } from 'qrcode.react'

type PresetTab = 'url' | 'wifi' | 'upi' | 'vcard'
type WifiEncryption = 'WPA' | 'WEP' | 'nopass'
type ErrorCorrectionLevel = 'L' | 'M' | 'Q' | 'H'

const PRESET_TABS: { id: PresetTab; label: string; icon: typeof Link2 }[] = [
  { id: 'url', label: 'URL / Text', icon: Link2 },
  { id: 'wifi', label: 'Wi-Fi', icon: Wifi },
  { id: 'upi', label: 'UPI', icon: Wallet },
  { id: 'vcard', label: 'Contact (vCard)', icon: UserSquare2 },
]

const ERROR_LEVELS: { level: ErrorCorrectionLevel; hint: string }[] = [
  { level: 'L', hint: '7%' },
  { level: 'M', hint: '15%' },
  { level: 'Q', hint: '25%' },
  { level: 'H', hint: '30%' },
]

const DEFAULT_FG = '#141413'
const DEFAULT_BG = '#FFFFFF'
const PREVIEW_SIZE = 240
const EXPORT_PNG_SIZE = 1024
const PREVIEW_LOGO_SIZE = 48

function escapeWifiField(value: string): string {
  return value.replace(/([\\;,"':])/g, '\\$1')
}

function escapeVCardField(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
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

  // Preset 1: URL / Text
  const [urlText, setUrlText] = useState('')

  // Preset 2: Wi-Fi
  const [wifiSsid, setWifiSsid] = useState('')
  const [wifiPassword, setWifiPassword] = useState('')
  const [wifiEncryption, setWifiEncryption] = useState<WifiEncryption>('WPA')

  // Preset 3: UPI
  const [upiId, setUpiId] = useState('')
  const [upiName, setUpiName] = useState('')
  const [upiAmount, setUpiAmount] = useState('')

  // Preset 4: Contact (vCard)
  const [vcardName, setVcardName] = useState('')
  const [vcardPhone, setVcardPhone] = useState('')
  const [vcardEmail, setVcardEmail] = useState('')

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
      case 'upi': {
        const pa = upiId.trim()
        if (!pa) return ''
        const params: string[] = [`pa=${encodeURIComponent(pa)}`]
        if (upiName.trim()) {
          params.push(`pn=${encodeURIComponent(upiName.trim())}`)
        }
        const parsedAmount = Number.parseFloat(upiAmount.trim())
        if (upiAmount.trim() && Number.isFinite(parsedAmount) && parsedAmount > 0) {
          params.push(`am=${encodeURIComponent(upiAmount.trim())}`)
        }
        params.push('cu=INR')
        return `upi://pay?${params.join('&')}`
      }
      case 'vcard': {
        const name = vcardName.trim()
        const phone = vcardPhone.trim()
        const email = vcardEmail.trim()
        if (!name && !phone && !email) return ''
        const lines = ['BEGIN:VCARD', 'VERSION:3.0']
        if (name) lines.push(`FN:${escapeVCardField(name)}`)
        if (phone) lines.push(`TEL:${phone}`)
        if (email) lines.push(`EMAIL:${email}`)
        lines.push('END:VCARD')
        return lines.join('\n')
      }
    }
  }, [
    activeTab,
    urlText,
    wifiSsid,
    wifiPassword,
    wifiEncryption,
    upiId,
    upiName,
    upiAmount,
    vcardName,
    vcardPhone,
    vcardEmail,
  ])

  const contrast = useMemo(
    () => getContrastAnalysis(fgColor, bgColor),
    [fgColor, bgColor],
  )

  const handleClearAll = () => {
    setUrlText('')
    setWifiSsid('')
    setWifiPassword('')
    setWifiEncryption('WPA')
    setUpiId('')
    setUpiName('')
    setUpiAmount('')
    setVcardName('')
    setVcardPhone('')
    setVcardEmail('')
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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#2B2B28] bg-[#1C1C1A] px-4 py-3">
        <div className="flex items-center gap-2 text-xs text-[#8A8880]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#E5D07B]" />
          <span>Generated locally — nothing is uploaded or stored</span>
        </div>

        <button
          type="button"
          onClick={handleClearAll}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#2B2B28] bg-[#141413] px-3 py-1.5 text-xs font-medium text-[#ECEBE4] transition-colors hover:border-[#E5D07B] hover:text-[#E5D07B]"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Clear</span>
        </button>
      </div>

      {/* Preset Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#2B2B28] bg-[#1C1C1A] p-1">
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
                  ? 'bg-[#E5D07B] text-[#141413]'
                  : 'text-[#8A8880] hover:text-[#ECEBE4]'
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
          {/* Active Preset Inputs */}
          <section className="space-y-4 rounded-xl border border-[#2B2B28] bg-[#1C1C1A] p-5">
            {activeTab === 'url' && (
              <div>
                <label
                  htmlFor="qr-url-input"
                  className="block text-xs font-medium text-[#8A8880]"
                >
                  URL or Plain Text
                </label>
                <textarea
                  id="qr-url-input"
                  rows={4}
                  value={urlText}
                  onChange={(event) => setUrlText(event.target.value)}
                  placeholder="https://example.com or any private text..."
                  className="mt-2 w-full resize-none rounded-lg border border-[#2B2B28] bg-[#141413] px-3.5 py-2.5 text-sm text-[#ECEBE4] placeholder-[#8A8880]/60 outline-none transition-colors focus:border-[#E5D07B]"
                />
              </div>
            )}

            {activeTab === 'wifi' && (
              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="qr-wifi-ssid"
                    className="block text-xs font-medium text-[#8A8880]"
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
                    className="mt-1.5 w-full rounded-lg border border-[#2B2B28] bg-[#141413] px-3 py-2 text-sm text-[#ECEBE4] placeholder-[#8A8880]/60 outline-none transition-colors focus:border-[#E5D07B]"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="qr-wifi-encryption"
                      className="block text-xs font-medium text-[#8A8880]"
                    >
                      Encryption
                    </label>
                    <select
                      id="qr-wifi-encryption"
                      value={wifiEncryption}
                      onChange={(event) =>
                        setWifiEncryption(event.target.value as WifiEncryption)
                      }
                      className="mt-1.5 w-full rounded-lg border border-[#2B2B28] bg-[#141413] px-3 py-2 text-sm text-[#ECEBE4] outline-none transition-colors focus:border-[#E5D07B]"
                    >
                      <option value="WPA">WPA / WPA2 / WPA3</option>
                      <option value="WEP">WEP</option>
                      <option value="nopass">None (Open)</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="qr-wifi-password"
                      className="block text-xs font-medium text-[#8A8880]"
                    >
                      Password
                    </label>
                    <input
                      id="qr-wifi-password"
                      type="text"
                      disabled={wifiEncryption === 'nopass'}
                      value={wifiEncryption === 'nopass' ? '' : wifiPassword}
                      onChange={(event) => setWifiPassword(event.target.value)}
                      placeholder={
                        wifiEncryption === 'nopass' ? 'No password needed' : 'Wi-Fi password'
                      }
                      autoComplete="off"
                      className="mt-1.5 w-full rounded-lg border border-[#2B2B28] bg-[#141413] px-3 py-2 text-sm text-[#ECEBE4] placeholder-[#8A8880]/60 outline-none transition-colors focus:border-[#E5D07B] disabled:cursor-not-allowed disabled:opacity-50"
                    />
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'upi' && (
              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="qr-upi-id"
                    className="block text-xs font-medium text-[#8A8880]"
                  >
                    UPI ID (VPA)
                  </label>
                  <input
                    id="qr-upi-id"
                    type="text"
                    value={upiId}
                    onChange={(event) => setUpiId(event.target.value)}
                    placeholder="username@upi"
                    autoComplete="off"
                    className="mt-1.5 w-full rounded-lg border border-[#2B2B28] bg-[#141413] px-3 py-2 text-sm text-[#ECEBE4] placeholder-[#8A8880]/60 outline-none transition-colors focus:border-[#E5D07B]"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="qr-upi-name"
                      className="block text-xs font-medium text-[#8A8880]"
                    >
                      Payee Name
                    </label>
                    <input
                      id="qr-upi-name"
                      type="text"
                      value={upiName}
                      onChange={(event) => setUpiName(event.target.value)}
                      placeholder="Recipient Name"
                      autoComplete="off"
                      className="mt-1.5 w-full rounded-lg border border-[#2B2B28] bg-[#141413] px-3 py-2 text-sm text-[#ECEBE4] placeholder-[#8A8880]/60 outline-none transition-colors focus:border-[#E5D07B]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="qr-upi-amount"
                      className="block text-xs font-medium text-[#8A8880]"
                    >
                      Amount (INR, optional)
                    </label>
                    <input
                      id="qr-upi-amount"
                      type="number"
                      min={0}
                      step="0.01"
                      value={upiAmount}
                      onChange={(event) => setUpiAmount(event.target.value)}
                      placeholder="0.00"
                      autoComplete="off"
                      className="mt-1.5 w-full rounded-lg border border-[#2B2B28] bg-[#141413] px-3 py-2 font-mono text-sm text-[#ECEBE4] placeholder-[#8A8880]/60 outline-none transition-colors focus:border-[#E5D07B]"
                    />
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'vcard' && (
              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="qr-vcard-name"
                    className="block text-xs font-medium text-[#8A8880]"
                  >
                    Full Name
                  </label>
                  <input
                    id="qr-vcard-name"
                    type="text"
                    value={vcardName}
                    onChange={(event) => setVcardName(event.target.value)}
                    placeholder="Ada Lovelace"
                    autoComplete="off"
                    className="mt-1.5 w-full rounded-lg border border-[#2B2B28] bg-[#141413] px-3 py-2 text-sm text-[#ECEBE4] placeholder-[#8A8880]/60 outline-none transition-colors focus:border-[#E5D07B]"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="qr-vcard-phone"
                      className="block text-xs font-medium text-[#8A8880]"
                    >
                      Phone
                    </label>
                    <input
                      id="qr-vcard-phone"
                      type="tel"
                      value={vcardPhone}
                      onChange={(event) => setVcardPhone(event.target.value)}
                      placeholder="+1 555 0100"
                      autoComplete="off"
                      className="mt-1.5 w-full rounded-lg border border-[#2B2B28] bg-[#141413] px-3 py-2 text-sm text-[#ECEBE4] placeholder-[#8A8880]/60 outline-none transition-colors focus:border-[#E5D07B]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="qr-vcard-email"
                      className="block text-xs font-medium text-[#8A8880]"
                    >
                      Email
                    </label>
                    <input
                      id="qr-vcard-email"
                      type="email"
                      value={vcardEmail}
                      onChange={(event) => setVcardEmail(event.target.value)}
                      placeholder="ada@example.com"
                      autoComplete="off"
                      className="mt-1.5 w-full rounded-lg border border-[#2B2B28] bg-[#141413] px-3 py-2 text-sm text-[#ECEBE4] placeholder-[#8A8880]/60 outline-none transition-colors focus:border-[#E5D07B]"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Formatted QR string preview */}
            <div className="border-t border-[#2B2B28] pt-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium uppercase tracking-wider text-[#8A8880]">
                  Encoded String
                </span>
                <button
                  type="button"
                  disabled={!qrPayload}
                  onClick={() => void handleCopyPayload()}
                  className="inline-flex items-center gap-1 rounded-md border border-[#2B2B28] bg-[#141413] px-2 py-1 text-[11px] text-[#8A8880] transition-colors hover:text-[#ECEBE4] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {copiedPayload ? (
                    <>
                      <Check className="h-3 w-3 text-[#E5D07B]" />
                      <span className="text-[#E5D07B]">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="mt-2 max-h-24 overflow-auto rounded-lg border border-[#2B2B28] bg-[#141413] px-3 py-2 font-mono text-xs whitespace-pre-wrap break-all text-[#8A8880]">
                {qrPayload || 'Enter fields above to generate QR payload...'}
              </pre>
            </div>
          </section>

          {/* Customization Controls */}
          <section className="space-y-5 rounded-xl border border-[#2B2B28] bg-[#1C1C1A] p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-medium uppercase tracking-wider text-[#8A8880]">
                Appearance &amp; Error Correction
              </h3>
              {(fgColor !== DEFAULT_FG || bgColor !== DEFAULT_BG) && (
                <button
                  type="button"
                  onClick={() => {
                    setFgColor(DEFAULT_FG)
                    setBgColor(DEFAULT_BG)
                  }}
                  className="inline-flex items-center gap-1 text-[11px] text-[#8A8880] hover:text-[#E5D07B]"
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
                  className="block text-xs font-medium text-[#8A8880]"
                >
                  Foreground Color
                </label>
                <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-[#2B2B28] bg-[#141413] px-2.5 py-1.5">
                  <input
                    id="qr-fg-color"
                    type="color"
                    value={fgColor}
                    onChange={(event) => setFgColor(event.target.value)}
                    className="h-7 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                  <span className="font-mono text-xs uppercase text-[#ECEBE4]">
                    {fgColor}
                  </span>
                </div>
              </div>

              <div>
                <label
                  htmlFor="qr-bg-color"
                  className="block text-xs font-medium text-[#8A8880]"
                >
                  Background Color
                </label>
                <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-[#2B2B28] bg-[#141413] px-2.5 py-1.5">
                  <input
                    id="qr-bg-color"
                    type="color"
                    value={bgColor}
                    onChange={(event) => setBgColor(event.target.value)}
                    className="h-7 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                  <span className="font-mono text-xs uppercase text-[#ECEBE4]">
                    {bgColor}
                  </span>
                </div>
              </div>
            </div>

            {(contrast.lowContrast || contrast.inverted) && (
              <div className="flex items-start gap-2.5 rounded-lg border border-[#E5D07B]/50 bg-[#141413] px-3 py-2.5 text-xs text-[#E5D07B]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  {contrast.lowContrast
                    ? `Low color contrast (${contrast.ratio.toFixed(1)}:1). QR scanners may struggle to read this code reliably.`
                    : 'Light foreground on dark background may fail on some older QR scanners.'}
                </div>
              </div>
            )}

            {/* Error Correction Selector */}
            <div>
              <span className="block text-xs font-medium text-[#8A8880]">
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
                          ? 'border-[#E5D07B] bg-[#E5D07B] text-[#141413]'
                          : 'border-[#2B2B28] bg-[#141413] text-[#8A8880] hover:text-[#ECEBE4]'
                      }`}
                    >
                      <div className="text-xs font-semibold">{level}</div>
                      <div
                        className={`font-mono text-[10px] ${
                          active ? 'text-[#141413]/80' : 'text-[#8A8880]'
                        }`}
                      >
                        {hint}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Optional Center Logo Upload */}
            <div className="space-y-2">
              <span className="block text-xs font-medium text-[#8A8880]">
                Center Logo (optional, excavated)
              </span>

              {logoDataUrl ? (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-[#2B2B28] bg-[#141413] px-3 py-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <img
                      src={logoDataUrl}
                      alt="QR center logo"
                      className="h-8 w-8 shrink-0 rounded border border-[#2B2B28] object-contain"
                    />
                    <span className="truncate text-xs text-[#ECEBE4]">
                      {logoName ?? 'Uploaded logo'}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => logoInputRef.current?.click()}
                      className="rounded-md border border-[#2B2B28] bg-[#1C1C1A] px-2.5 py-1 text-[11px] font-medium text-[#ECEBE4] hover:border-[#3A3A36]"
                    >
                      Change
                    </button>
                    <button
                      type="button"
                      onClick={handleRemoveLogo}
                      aria-label="Remove logo"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#2B2B28] bg-[#1C1C1A] text-[#8A8880] hover:text-red-300"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#2B2B28] bg-[#141413] px-3.5 py-2 text-xs font-medium text-[#ECEBE4] transition-colors hover:border-[#E5D07B]"
                >
                  <ImagePlus className="h-3.5 w-3.5 text-[#E5D07B]" />
                  <span>Upload Center Logo</span>
                </button>
              )}

              {logoDataUrl && (errorLevel === 'L' || errorLevel === 'M') && (
                <p className="text-[11px] text-[#8A8880]">
                  Tip: Level <span className="font-mono text-[#E5D07B]">Q</span> or{' '}
                  <span className="font-mono text-[#E5D07B]">H</span> is recommended when
                  embedding a center logo.
                </p>
              )}

              {logoError && <p className="text-xs text-red-300">{logoError}</p>}
            </div>
          </section>
        </div>

        {/* Right Column: Live QR Preview & Download */}
        <div className="lg:col-span-5">
          <section className="flex h-full flex-col justify-between space-y-5 rounded-xl border border-[#2B2B28] bg-[#1C1C1A] p-5">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-[#ECEBE4]">Live QR Preview</h3>
                <span className="rounded-md border border-[#2B2B28] bg-[#141413] px-2 py-0.5 font-mono text-[11px] text-[#8A8880]">
                  ECC {errorLevel}
                </span>
              </div>

              <div className="mt-5 flex min-h-[290px] items-center justify-center rounded-xl border border-[#2B2B28] bg-[#141413] p-6">
                {qrPayload ? (
                  <div className="overflow-hidden rounded-xl border border-[#2B2B28]">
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
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#2B2B28] bg-[#1C1C1A] text-[#8A8880]">
                      <QrCode className="h-5 w-5" />
                    </span>
                    <p className="mt-3 text-xs text-[#8A8880]">
                      Fill in the active preset fields to render your QR code
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Offscreen high-res canvas for clean PNG export */}
            {qrPayload && (
              <div className="pointer-events-none fixed -left-[9999px] top-0 opacity-0" aria-hidden="true">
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
                className="flex items-center justify-center gap-2 rounded-xl bg-[#E5D07B] px-4 py-2.5 text-xs font-semibold text-[#141413] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download PNG</span>
              </button>

              <button
                type="button"
                disabled={!qrPayload}
                onClick={handleDownloadSvg}
                className="flex items-center justify-center gap-2 rounded-xl border border-[#2B2B28] bg-[#141413] px-4 py-2.5 text-xs font-semibold text-[#ECEBE4] transition-colors hover:border-[#E5D07B] hover:text-[#E5D07B] disabled:cursor-not-allowed disabled:opacity-40"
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
