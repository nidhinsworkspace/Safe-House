import type { ComponentType } from 'react'
import type { LucideIcon } from 'lucide-react'

export interface ToolComponentProps {
  initialFile?: File | null
  onConsumeInitialFile?: () => void
}

export interface ToolDefinition {
  id: string
  name: string
  description: string
  category: string
  accentColor: string
  accentTextColor: string
  icon: LucideIcon
  keywords: string[]
  badge?: string
  component: ComponentType<ToolComponentProps>
}
