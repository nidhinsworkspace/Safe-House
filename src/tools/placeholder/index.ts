import { Box } from 'lucide-react'
import type { ToolDefinition } from '../../types/tool'
import { PlaceholderView } from './PlaceholderView'

export const placeholderTool: ToolDefinition = {
  id: 'placeholder-sandbox',
  name: 'Layout Placeholder',
  description: 'Dummy placeholder tool for testing the matte dashboard shell and card layout.',
  category: 'Sandbox',
  icon: Box,
  keywords: ['placeholder', 'dummy', 'layout', 'test', 'sandbox', 'demo'],
  badge: 'Demo',
  component: PlaceholderView,
}
