import { FileText, ImageIcon, QrCode } from 'lucide-react'
import { ImageResizer } from './tools/ImageResizer'
import { PdfConverter } from './tools/PdfConverter'
import { QrGenerator } from './tools/QrGenerator'
import type { ToolComponentProps, ToolDefinition } from './types/tool'

export type { ToolComponentProps, ToolDefinition }

const imageResizerTool: ToolDefinition = {
  id: 'image-resizer',
  name: 'Image Resizer',
  description:
    'Resize, compress, and convert PNG, JPEG, and WebP images privately in your browser.',
  category: 'Images',
  accentColor: '#E5B94B',
  accentTextColor: '#110E0E',
  icon: ImageIcon,
  keywords: ['image', 'resize', 'convert', 'png', 'jpeg', 'jpg', 'webp', 'compress'],
  component: ImageResizer,
}

const pdfConverterTool: ToolDefinition = {
  id: 'pdf-converter',
  name: 'PDF Converter',
  description:
    'Combine JPG/PNG images into a PDF or render PDF pages to PNG/JPG images and ZIP archives.',
  category: 'PDF',
  accentColor: '#E11D48',
  accentTextColor: '#FFFFFF',
  icon: FileText,
  keywords: ['pdf', 'images', 'convert', 'png', 'jpg', 'merge', 'zip', 'pages', 'export'],
  component: PdfConverter,
}

const qrGeneratorTool: ToolDefinition = {
  id: 'qr-generator',
  name: 'QR Generator',
  description:
    'Create private QR codes for URLs, plain text, and Wi-Fi networks locally.',
  category: 'Utilities',
  accentColor: '#D1D5DB',
  accentTextColor: '#110E0E',
  icon: QrCode,
  keywords: ['qr', 'qrcode', 'wifi', 'url', 'text', 'svg', 'png'],
  component: QrGenerator,
}

/**
 * Central tool registry.
 * Import new tools from `./tools/<tool-file>` and add them to `TOOL_REGISTRY`.
 */
export const TOOL_REGISTRY: ToolDefinition[] = [
  imageResizerTool,
  pdfConverterTool,
  qrGeneratorTool,
]

export function getToolById(id: string | null): ToolDefinition | undefined {
  if (!id) return undefined
  return TOOL_REGISTRY.find((tool) => tool.id === id)
}
