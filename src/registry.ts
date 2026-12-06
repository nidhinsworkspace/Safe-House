import { FileText, ImageIcon } from 'lucide-react'
import { ImageResizer } from './tools/ImageResizer'
import { PdfConverter } from './tools/PdfConverter'
import { placeholderTool } from './tools/placeholder'
import type { ToolDefinition } from './types/tool'

export type { ToolDefinition }

const imageResizerTool: ToolDefinition = {
  id: 'image-resizer',
  name: 'Image Resizer',
  description:
    'Resize and convert PNG, JPEG, and WebP images locally using the HTML5 Canvas API.',
  category: 'Images',
  icon: ImageIcon,
  keywords: ['image', 'resize', 'convert', 'png', 'jpeg', 'jpg', 'webp', 'canvas', 'compress'],
  component: ImageResizer,
}

const pdfConverterTool: ToolDefinition = {
  id: 'pdf-converter',
  name: 'PDF Converter',
  description:
    'Combine JPG/PNG images into a PDF or render PDF pages to PNG/JPG images and ZIP archives.',
  category: 'PDF',
  icon: FileText,
  keywords: ['pdf', 'images', 'convert', 'png', 'jpg', 'merge', 'zip', 'pages', 'export'],
  component: PdfConverter,
}

/**
 * Central tool registry.
 * Import new tools from `./tools/<tool-file>` and add them to `TOOL_REGISTRY`.
 */
export const TOOL_REGISTRY: ToolDefinition[] = [
  imageResizerTool,
  pdfConverterTool,
  placeholderTool,
]

export function getToolById(id: string | null): ToolDefinition | undefined {
  if (!id) return undefined
  return TOOL_REGISTRY.find((tool) => tool.id === id)
}

export function getToolCategories(): string[] {
  return Array.from(new Set(TOOL_REGISTRY.map((tool) => tool.category)))
}
