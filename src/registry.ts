import { placeholderTool } from './tools/placeholder'
import type { ToolDefinition } from './types/tool'

export type { ToolDefinition }

/**
 * Central tool registry.
 * Import new tools from `./tools/<tool-file>` and add them to `TOOL_REGISTRY`.
 */
export const TOOL_REGISTRY: ToolDefinition[] = [placeholderTool]

export function getToolById(id: string | null): ToolDefinition | undefined {
  if (!id) return undefined
  return TOOL_REGISTRY.find((tool) => tool.id === id)
}

export function getToolCategories(): string[] {
  return Array.from(new Set(TOOL_REGISTRY.map((tool) => tool.category)))
}
