import { Component, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Environment } from '@react-three/drei'
import { Canvas, useFrame } from '@react-three/fiber'
import { AlertCircle, ArrowRight, ShieldCheck, Upload, X } from 'lucide-react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { ToolDefinition } from '../types/tool'
import { ArchitectureComparison, TelemetryStrip, UseCaseStrip } from './LandingSections'

interface Landing3DProps {
  tools: ToolDefinition[]
  onSelectTool: (id: string) => void
  onDropFile: (file: File) => void
  dropError: string | null
  onClearDropError: () => void
}

const GRID_SIZE = 5
const GRID_SPACING = 0.76
const GRID_OFFSET = (GRID_SIZE - 1) / 2

const OUTER_CHARCOAL = new THREE.Color('#262020')
const OUTER_CHARCOAL_ALT = new THREE.Color('#2D2626')
const OUTER_CHARCOAL_DIM = new THREE.Color('#1E1919')

const ACCENT_DEFAULT = new THREE.Color('#9F1239')
const ACCENT_GOLD = new THREE.Color('#E5B94B')
const ACCENT_CRIMSON = new THREE.Color('#E11D48')
const ACCENT_SILVER = new THREE.Color('#D1D5DB')

function getAccentColorForTool(activeToolId: string | null): THREE.Color {
  if (activeToolId === 'image-resizer') return ACCENT_GOLD
  if (activeToolId === 'pdf-converter') return ACCENT_CRIMSON
  if (activeToolId === 'qr-generator') return ACCENT_SILVER
  return ACCENT_DEFAULT
}

interface ToolStagePose {
  rotX: number
  rotY: number
  rotZ: number
  posY: number
  floatAmp: number
  floatFreq: number
  idleOscX: number
  idleOscY: number
  idleOscZ: number
  waveAmp: number
  waveFreq: number
}

const IDLE_STAGE_POSE: ToolStagePose = {
  rotX: 0,
  rotY: 0,
  rotZ: 0,
  posY: 0,
  floatAmp: 0.06,
  floatFreq: 0.9,
  idleOscX: 0.045,
  idleOscY: 0.075,
  idleOscZ: 0.025,
  waveAmp: 0.045,
  waveFreq: 1.1,
}

const TOOL_STAGE_POSES: Record<string, ToolStagePose> = {
  'image-resizer': {
    rotX: -0.16,
    rotY: 0.28,
    rotZ: -0.07,
    posY: 0.05,
    floatAmp: 0.07,
    floatFreq: 1.2,
    idleOscX: 0.04,
    idleOscY: 0.065,
    idleOscZ: 0.025,
    waveAmp: 0.06,
    waveFreq: 1.6,
  },
  'pdf-converter': {
    rotX: 0.18,
    rotY: -0.32,
    rotZ: 0.09,
    posY: 0.02,
    floatAmp: 0.075,
    floatFreq: 1.05,
    idleOscX: 0.05,
    idleOscY: 0.06,
    idleOscZ: 0.03,
    waveAmp: 0.08,
    waveFreq: 1.85,
  },
  'qr-generator': {
    rotX: -0.1,
    rotY: 0.52,
    rotZ: 0.06,
    posY: 0.04,
    floatAmp: 0.055,
    floatFreq: 1.35,
    idleOscX: 0.035,
    idleOscY: 0.06,
    idleOscZ: 0.03,
    waveAmp: 0.055,
    waveFreq: 2.0,
  },
}

function getToolStagePose(activeToolId: string | null): ToolStagePose {
  if (activeToolId && activeToolId in TOOL_STAGE_POSES) {
    return TOOL_STAGE_POSES[activeToolId]
  }
  return IDLE_STAGE_POSE
}

interface BlockTarget {
  z: number
  rotX: number
  rotY: number
  scale: number
  color: THREE.Color
}

const QR_HIGHLIGHT_MATRIX: number[][] = [
  [1, 1, 0, 1, 1],
  [1, 1, 0, 1, 1],
  [0, 0, 1, 0, 0],
  [1, 1, 0, 1, 0],
  [1, 1, 0, 0, 1],
]

function getBlockFormation(
  row: number,
  col: number,
  activeToolId: string | null,
): BlockTarget {
  const isBorder = row === 0 || row === GRID_SIZE - 1 || col === 0 || col === GRID_SIZE - 1
  const isCorner =
    (row === 0 || row === GRID_SIZE - 1) && (col === 0 || col === GRID_SIZE - 1)
  const isCenter = row === 2 && col === 2
  const activeAccent = getAccentColorForTool(activeToolId)

  if (activeToolId === 'image-resizer') {
    if (isCenter) {
      return { z: 0.48, rotX: 0, rotY: 0, scale: 1.06, color: activeAccent }
    }
    if (isCorner) {
      return {
        z: 0.44,
        rotX: row === 0 ? 0.08 : -0.08,
        rotY: col === 0 ? -0.08 : 0.08,
        scale: 1.05,
        color: activeAccent,
      }
    }
    if (isBorder) {
      return { z: 0.24, rotX: 0, rotY: 0, scale: 0.98, color: OUTER_CHARCOAL_ALT }
    }
    return { z: -0.24, rotX: 0, rotY: 0, scale: 0.87, color: OUTER_CHARCOAL_DIM }
  }

  if (activeToolId === 'pdf-converter') {
    const layer = (col - row + 4) / 8
    const isTopSheet = row === col || (row === 1 && col === 3) || (row === 0 && col === 4)
    return {
      z: (layer - 0.5) * 0.82,
      rotX: 0.1,
      rotY: -0.28,
      scale: isCenter ? 1.05 : 0.94,
      color: isCenter || (isTopSheet && col >= row) ? activeAccent : OUTER_CHARCOAL,
    }
  }

  if (activeToolId === 'qr-generator') {
    const active = QR_HIGHLIGHT_MATRIX[row]?.[col] === 1
    const isFinderCorner =
      (row <= 1 && col <= 1) || (row <= 1 && col >= 3) || (row >= 3 && col <= 1)
    if (isCenter || isFinderCorner) {
      return {
        z: 0.46,
        rotX: -0.05,
        rotY: 0.06,
        scale: 1.03,
        color: activeAccent,
      }
    }
    if (active) {
      return { z: 0.2, rotX: 0, rotY: 0, scale: 0.96, color: OUTER_CHARCOAL_ALT }
    }
    return { z: -0.24, rotX: 0, rotY: 0, scale: 0.86, color: OUTER_CHARCOAL_DIM }
  }

  // Idle formation: metallic-charcoal outer blocks + #9F1239 deep crimson center hero cube
  return {
    z: isCenter ? 0.3 : 0,
    rotX: 0,
    rotY: 0,
    scale: isCenter ? 1.05 : 0.94,
    color: isCenter
      ? activeAccent
      : (row + col) % 2 === 0
        ? OUTER_CHARCOAL
        : OUTER_CHARCOAL_ALT,
  }
}

interface KineticBlockProps {
  row: number
  col: number
  geometry: RoundedBoxGeometry
  activeToolRef: React.RefObject<string | null>
  pointerRef: React.RefObject<{ x: number; y: number }>
}

function KineticBlock({
  row,
  col,
  geometry,
  activeToolRef,
  pointerRef,
}: KineticBlockProps) {
  const meshRef = useRef<THREE.Mesh>(null)
  const materialRef = useRef<THREE.MeshStandardMaterial>(null)

  const baseX = (col - GRID_OFFSET) * GRID_SPACING
  const baseY = (GRID_OFFSET - row) * GRID_SPACING
  const radialDist = Math.hypot(col - GRID_OFFSET, row - GRID_OFFSET)

  useFrame((state, delta) => {
    const mesh = meshRef.current
    const material = materialRef.current
    if (!mesh || !material) return

    const dt = Math.min(delta, 0.05)
    const activeTool = activeToolRef.current
    const target = getBlockFormation(row, col, activeTool)
    const pose = getToolStagePose(activeTool)
    const t = state.clock.elapsedTime

    let wavePhase = t * pose.waveFreq + col * 0.55 + row * 0.45
    if (activeTool === 'image-resizer') {
      wavePhase = t * pose.waveFreq - radialDist * 1.15
    } else if (activeTool === 'pdf-converter') {
      wavePhase = t * pose.waveFreq + (col - row) * 0.75
    } else if (activeTool === 'qr-generator') {
      wavePhase = t * pose.waveFreq + (row * 3 + col) * 0.85
    }
    const wave = Math.sin(wavePhase) * pose.waveAmp

    const cursorX = pointerRef.current.x * 2.0
    const cursorY = pointerRef.current.y * 2.0
    const dx = baseX - cursorX
    const dy = baseY - cursorY
    const dist = Math.hypot(dx, dy)
    const influence = Math.max(0, 1 - dist / 2.2)

    const targetZ = target.z + wave + influence * 0.22
    const targetRotX = target.rotX + influence * dy * 0.11
    const targetRotY = target.rotY - influence * dx * 0.11
    const targetScale = target.scale + influence * 0.04

    const smoothing = 1 - Math.exp(-7 * dt)
    mesh.position.z = THREE.MathUtils.lerp(mesh.position.z, targetZ, smoothing)
    mesh.rotation.x = THREE.MathUtils.lerp(mesh.rotation.x, targetRotX, smoothing)
    mesh.rotation.y = THREE.MathUtils.lerp(mesh.rotation.y, targetRotY, smoothing)

    const nextScale = THREE.MathUtils.lerp(mesh.scale.x, targetScale, smoothing)
    mesh.scale.setScalar(nextScale)

    material.color.lerp(target.color, smoothing)
  })

  return (
    <mesh ref={meshRef} position={[baseX, baseY, 0]} geometry={geometry}>
      <meshStandardMaterial
        ref={materialRef}
        color="#262020"
        roughness={0.4}
        metalness={0.45}
      />
    </mesh>
  )
}

class SceneSubtreeBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  render() {
    if (this.state.hasError) return null
    return this.props.children
  }
}

interface DragState {
  active: boolean
  pointerId: number | null
  lastX: number
  lastY: number
}

function KineticGridStage({
  activeToolRef,
  pointerRef,
  dragOffsetRef,
  dragVelocityRef,
  dragStateRef,
}: {
  activeToolRef: React.RefObject<string | null>
  pointerRef: React.RefObject<{ x: number; y: number }>
  dragOffsetRef: React.RefObject<{ rotX: number; rotY: number }>
  dragVelocityRef: React.RefObject<{ vx: number; vy: number }>
  dragStateRef: React.RefObject<DragState>
}) {
  const interactiveGroupRef = useRef<THREE.Group>(null)
  const centerLightRef = useRef<THREE.PointLight>(null)

  const blockGeometry = useMemo(
    () => new RoundedBoxGeometry(0.64, 0.64, 0.38, 5, 0.09),
    [],
  )

  useEffect(() => {
    return () => {
      blockGeometry.dispose()
    }
  }, [blockGeometry])

  const cells = useMemo(() => {
    const items: { row: number; col: number }[] = []
    for (let row = 0; row < GRID_SIZE; row++) {
      for (let col = 0; col < GRID_SIZE; col++) {
        items.push({ row, col })
      }
    }
    return items
  }, [])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = state.clock.elapsedTime
    const activeTool = activeToolRef.current
    const pose = getToolStagePose(activeTool)

    if (!dragStateRef.current.active) {
      dragOffsetRef.current.rotY += dragVelocityRef.current.vx * dt
      dragOffsetRef.current.rotX = THREE.MathUtils.clamp(
        dragOffsetRef.current.rotX + dragVelocityRef.current.vy * dt,
        -0.45,
        0.45,
      )
      const damping = Math.exp(-5.5 * dt)
      dragVelocityRef.current.vx *= damping
      dragVelocityRef.current.vy *= damping

      const springBack = 1 - Math.exp(-1.8 * dt)
      dragOffsetRef.current.rotY = THREE.MathUtils.lerp(
        dragOffsetRef.current.rotY,
        0,
        springBack,
      )
      dragOffsetRef.current.rotX = THREE.MathUtils.lerp(
        dragOffsetRef.current.rotX,
        0,
        springBack,
      )
    }

    const smoothing = 1 - Math.exp(-5 * dt)
    const dragSmoothing = dragStateRef.current.active ? 1 - Math.exp(-16 * dt) : smoothing

    const group = interactiveGroupRef.current
    if (group) {
      // Continuous subtle floating and oscillating rotation even when idle
      const idleFloatY = Math.sin(t * pose.floatFreq) * pose.floatAmp
      const idleRotX = Math.sin(t * 0.55) * pose.idleOscX
      const idleRotY = Math.cos(t * 0.42) * pose.idleOscY
      const idleRotZ = Math.sin(t * 0.37) * pose.idleOscZ

      const targetPosY = pose.posY + idleFloatY
      const targetRotX =
        pose.rotX + idleRotX - pointerRef.current.y * 0.14 + dragOffsetRef.current.rotX
      const targetRotY =
        pose.rotY + idleRotY + pointerRef.current.x * 0.18 + dragOffsetRef.current.rotY
      const targetRotZ = pose.rotZ + idleRotZ

      group.position.y = THREE.MathUtils.lerp(group.position.y, targetPosY, smoothing)
      group.rotation.x = THREE.MathUtils.lerp(group.rotation.x, targetRotX, dragSmoothing)
      group.rotation.y = THREE.MathUtils.lerp(group.rotation.y, targetRotY, dragSmoothing)
      group.rotation.z = THREE.MathUtils.lerp(group.rotation.z, targetRotZ, smoothing)
    }

    const centerLight = centerLightRef.current
    if (centerLight) {
      const targetAccent = getAccentColorForTool(activeTool)
      centerLight.color.lerp(targetAccent, smoothing)
    }
  })

  return (
    <>
      <color attach="background" args={['#110E0E']} />

      <SceneSubtreeBoundary>
        <Suspense fallback={null}>
          <Environment preset="city" environmentIntensity={0.95} />
        </Suspense>
      </SceneSubtreeBoundary>

      <ambientLight intensity={0.26} color="#F5ECEC" />
      {/* Silver-white key light */}
      <directionalLight position={[5, 6, 5]} intensity={1.3} color="#FFFFFF" />
      {/* Subtle gold rim light */}
      <directionalLight position={[-4.5, 4, -5]} intensity={0.95} color="#E5B94B" />

      <group rotation={[0.25, -0.35, 0]}>
        <group ref={interactiveGroupRef}>
          {/* Synced point light from center hero cube */}
          <pointLight
            ref={centerLightRef}
            position={[0, 0, 0.85]}
            color="#9F1239"
            intensity={4.2}
            distance={4.8}
            decay={2}
          />

          {cells.map(({ row, col }) => (
            <KineticBlock
              key={`${row}-${col}`}
              row={row}
              col={col}
              geometry={blockGeometry}
              activeToolRef={activeToolRef}
              pointerRef={pointerRef}
            />
          ))}
        </group>
      </group>
    </>
  )
}

class CanvasErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  render() {
    if (this.state.hasError) {
      return null
    }
    return this.props.children
  }
}

function ToolCard({
  tool,
  isActive,
  isMobileViewport,
  registerCardRef,
  onSelect,
  onActivateTool,
}: {
  tool: ToolDefinition
  isActive: boolean
  isMobileViewport: boolean
  registerCardRef: (el: HTMLButtonElement | null) => void
  onSelect: () => void
  onActivateTool: (id: string | null) => void
}) {
  const cardRef = useRef<HTMLButtonElement | null>(null)
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, hovered: false })
  const [spotlight, setSpotlight] = useState({ x: 0, y: 0, active: false })
  const Icon = tool.icon
  const isHighlighted = tilt.hovered || isActive

  const setRefs = useCallback(
    (el: HTMLButtonElement | null) => {
      cardRef.current = el
      registerCardRef(el)
    },
    [registerCardRef],
  )

  const handleMouseMove = (event: React.MouseEvent<HTMLButtonElement>) => {
    const el = cardRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const localX = event.clientX - rect.left
    const localY = event.clientY - rect.top
    const px = localX / rect.width - 0.5
    const py = localY / rect.height - 0.5
    setTilt({
      rx: -py * 4,
      ry: px * 4,
      hovered: true,
    })
    setSpotlight({ x: localX, y: localY, active: true })
  }

  const handleMouseEnter = () => {
    setTilt((prev) => ({ ...prev, hovered: true }))
    onActivateTool(tool.id)
  }

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0, hovered: false })
    setSpotlight((prev) => ({ ...prev, active: false }))
    if (!isMobileViewport) {
      onActivateTool(null)
    }
  }

  return (
    <button
      ref={setRefs}
      data-tool-id={tool.id}
      type="button"
      onClick={onSelect}
      onPointerDown={() => onActivateTool(tool.id)}
      onTouchStart={() => onActivateTool(tool.id)}
      onMouseEnter={handleMouseEnter}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onFocus={() => {
        setTilt((prev) => ({ ...prev, hovered: true }))
        onActivateTool(tool.id)
      }}
      onBlur={() => {
        setTilt({ rx: 0, ry: 0, hovered: false })
        if (!isMobileViewport) {
          onActivateTool(null)
        }
      }}
      style={{
        backgroundColor: isActive ? `${tool.accentColor}66` : undefined,
        transform: `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateY(${isHighlighted ? -3 : 0}px)`,
        boxShadow: isHighlighted
          ? `0 16px 32px -14px ${tool.accentColor}4D, 0 6px 14px -6px rgba(0, 0, 0, 0.55)`
          : 'none',
      }}
      className="group relative flex h-full rounded-2xl bg-[#332727] p-px text-left transition-[transform,box-shadow,background-color] duration-200 ease-out"
    >
      {/* Cursor-tracking colored border glow */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-2xl transition-opacity duration-200"
        style={{
          opacity: spotlight.active ? 1 : 0,
          background: `radial-gradient(220px circle at ${spotlight.x}px ${spotlight.y}px, ${tool.accentColor}, ${tool.accentColor}40 45%, transparent 72%)`,
        }}
      />

      <div className="relative flex h-full w-full flex-col overflow-hidden rounded-[15px] bg-[#1A1515]">
        {/* Crisp 4px top accent stripe */}
        <div className="h-1 w-full shrink-0" style={{ backgroundColor: tool.accentColor }} />

        <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
          <div>
            <div className="flex items-center justify-between gap-3">
              <span
                className="flex h-10 w-10 items-center justify-center rounded-xl"
                style={{
                  backgroundColor: tool.accentColor,
                  color: tool.accentTextColor,
                }}
              >
                <Icon className="h-5 w-5" />
              </span>

              <span
                className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                style={{
                  backgroundColor: `${tool.accentColor}1E`,
                  color: tool.accentColor,
                  border: `1px solid ${tool.accentColor}55`,
                }}
              >
                {tool.category}
              </span>
            </div>

            <h2 className="mt-3.5 text-base font-semibold tracking-tight text-[#FFFFFF]">
              {tool.name}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#A3AAB5]">
              {tool.description}
            </p>
          </div>

          <div className="mt-4 pt-1">
            <span
              className="inline-flex w-full items-center justify-between rounded-xl px-3.5 py-2 text-xs font-semibold transition-opacity duration-200 group-hover:opacity-95"
              style={{
                backgroundColor: tool.accentColor,
                color: tool.accentTextColor,
              }}
            >
              <span>Open tool</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </span>
          </div>
        </div>
      </div>
    </button>
  )
}

export function Landing3D({
  tools,
  onSelectTool,
  onDropFile,
  dropError,
  onClearDropError,
}: Landing3DProps) {
  const pointerRef = useRef({ x: 0, y: 0 })
  const activeToolRef = useRef<string | null>(null)
  const dragOffsetRef = useRef({ rotX: 0, rotY: 0 })
  const dragVelocityRef = useRef({ vx: 0, vy: 0 })
  const dragStateRef = useRef<DragState>({
    active: false,
    pointerId: null,
    lastX: 0,
    lastY: 0,
  })
  const stageRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const cardElementsRef = useRef<Record<string, HTMLButtonElement | null>>({})

  const [activeToolId, setActiveToolId] = useState<string | null>(null)
  const [isDraggingCanvas, setIsDraggingCanvas] = useState(false)
  const [isDraggingFile, setIsDraggingFile] = useState(false)
  const [isDropzoneHovered, setIsDropzoneHovered] = useState(false)
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 1023px)').matches : false,
  )

  const setActiveTool = useCallback((id: string | null) => {
    activeToolRef.current = id
    setActiveToolId(id)
  }, [])

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 1023px)')
    const handleMediaChange = (event: MediaQueryListEvent) => {
      setIsMobileViewport(event.matches)
      if (!event.matches) {
        setActiveTool(null)
      }
    }

    mediaQuery.addEventListener('change', handleMediaChange)
    return () => mediaQuery.removeEventListener('change', handleMediaChange)
  }, [setActiveTool])

  // Mobile Scroll-Focus ("Mobile Hover"): activate whichever tool card is centered in viewport
  useEffect(() => {
    if (!isMobileViewport) return

    const observedEntries = new Map<string, IntersectionObserverEntry>()

    const updateCenteredTool = () => {
      const stageBottom = stageRef.current?.getBoundingClientRect().bottom ?? 280
      const bandTop = Math.max(stageBottom, window.innerHeight * 0.25)
      const bandCenter = (bandTop + window.innerHeight) / 2

      let bestId: string | null = null
      let bestScore = Number.POSITIVE_INFINITY

      observedEntries.forEach((entry, id) => {
        if (!entry.isIntersecting || entry.intersectionRatio <= 0) return
        const rect = entry.boundingClientRect
        const cardCenter = rect.top + rect.height / 2
        const distance = Math.abs(cardCenter - bandCenter)
        const score = distance - entry.intersectionRatio * 60
        if (score < bestScore) {
          bestScore = score
          bestId = id
        }
      })

      setActiveTool(bestId)
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const toolId = (entry.target as HTMLElement).dataset.toolId
          if (!toolId) continue
          observedEntries.set(toolId, entry)
        }
        updateCenteredTool()
      },
      {
        rootMargin: '-28% 0px -18% 0px',
        threshold: [0, 0.2, 0.4, 0.6, 0.8, 1],
      },
    )

    for (const tool of tools) {
      const el = cardElementsRef.current[tool.id]
      if (el) {
        observer.observe(el)
      }
    }

    return () => {
      observer.disconnect()
    }
  }, [isMobileViewport, tools, setActiveTool])

  const updatePointerFromClient = useCallback((clientX: number, clientY: number) => {
    const stage = stageRef.current
    if (stage) {
      const rect = stage.getBoundingClientRect()
      const cx = rect.left + rect.width / 2
      const cy = rect.top + rect.height / 2
      const nx = (clientX - cx) / Math.max(rect.width / 2, 1)
      const ny = -(clientY - cy) / Math.max(rect.height / 2, 1)
      pointerRef.current.x = THREE.MathUtils.clamp(nx, -1.25, 1.25)
      pointerRef.current.y = THREE.MathUtils.clamp(ny, -1.25, 1.25)
      return
    }

    if (window.innerWidth === 0 || window.innerHeight === 0) return
    pointerRef.current.x = (clientX / window.innerWidth) * 2 - 1
    pointerRef.current.y = -((clientY / window.innerHeight) * 2 - 1)
  }, [])

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      updatePointerFromClient(event.clientX, event.clientY)

      if (dragStateRef.current.active && dragStateRef.current.pointerId === event.pointerId) {
        const dx = event.clientX - dragStateRef.current.lastX
        const dy = event.clientY - dragStateRef.current.lastY
        dragStateRef.current.lastX = event.clientX
        dragStateRef.current.lastY = event.clientY

        dragOffsetRef.current.rotY += dx * 0.011
        dragOffsetRef.current.rotX = THREE.MathUtils.clamp(
          dragOffsetRef.current.rotX + dy * 0.005,
          -0.45,
          0.45,
        )
        dragVelocityRef.current.vx = dx * 0.35
        dragVelocityRef.current.vy = dy * 0.12
      }
    }

    const handlePointerEnd = (event: PointerEvent) => {
      if (dragStateRef.current.active && dragStateRef.current.pointerId === event.pointerId) {
        dragStateRef.current.active = false
        dragStateRef.current.pointerId = null
        setIsDraggingCanvas(false)
        if (event.pointerType === 'touch') {
          pointerRef.current.x = 0
          pointerRef.current.y = 0
        }
      }
    }

    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    window.addEventListener('pointerup', handlePointerEnd, { passive: true })
    window.addEventListener('pointercancel', handlePointerEnd, { passive: true })
    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerEnd)
      window.removeEventListener('pointercancel', handlePointerEnd)
    }
  }, [updatePointerFromClient])

  const handleStagePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    dragStateRef.current = {
      active: true,
      pointerId: event.pointerId,
      lastX: event.clientX,
      lastY: event.clientY,
    }
    dragVelocityRef.current.vx = 0
    dragVelocityRef.current.vy = 0
    setIsDraggingCanvas(true)
    updatePointerFromClient(event.clientX, event.clientY)
  }

  const handleDragEnter = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    if (event.dataTransfer.types.includes('Files')) {
      setIsDraggingFile(true)
    }
  }

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    if (event.dataTransfer.types.includes('Files')) {
      setIsDraggingFile(true)
    }
  }

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setIsDraggingFile(false)
    }
  }

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDraggingFile(false)
    setIsDropzoneHovered(false)
    const file = event.dataTransfer.files?.[0]
    if (file) {
      onDropFile(file)
    }
  }

  const handleFileInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) {
      onDropFile(file)
    }
  }

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="relative w-full bg-[#110E0E]"
    >
      <div className="mx-auto max-w-5xl px-4 pt-5 pb-10 sm:px-6 sm:pt-6 lg:pt-8 lg:pb-12">
        <div className="grid items-center gap-5 lg:grid-cols-12 lg:gap-6">
          {/* Left: Headline, Tagline & Smart Universal Dropzone */}
          <div className="space-y-3 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#332727] bg-[#1A1515] px-3 py-1 text-xs font-medium text-[#A3AAB5]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#E5B94B]" />
              <span>100% Local • Zero Uploads</span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-[#FFFFFF] sm:text-3xl lg:text-[38px] lg:leading-[1.12]">
              Private utilities, kept inside your browser.
            </h1>

            <p className="max-w-lg text-sm leading-relaxed text-[#A3AAB5]">
              Resize images, convert PDFs, and generate QR codes with zero cloud processing,
              tracking, or storage.
            </p>

            {/* Smart Universal Dropzone */}
            <div className="pt-1">
              <input
                ref={fileInputRef}
                type="file"
                accept=".png,.jpg,.jpeg,.webp,.pdf,image/png,image/jpeg,image/webp,application/pdf"
                onChange={handleFileInputChange}
                className="sr-only"
                aria-label="Choose an image or PDF file to open in Safe House"
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                onDragEnter={(event) => {
                  event.preventDefault()
                  setIsDropzoneHovered(true)
                }}
                onDragOver={(event) => {
                  event.preventDefault()
                  setIsDropzoneHovered(true)
                }}
                onDragLeave={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                    setIsDropzoneHovered(false)
                  }
                }}
                onDrop={(event) => {
                  event.preventDefault()
                  event.stopPropagation()
                  setIsDropzoneHovered(false)
                  setIsDraggingFile(false)
                  const file = event.dataTransfer.files?.[0]
                  if (file) {
                    onDropFile(file)
                  }
                }}
                className={`group flex w-full max-w-lg items-center justify-between gap-3 rounded-xl border border-dashed px-3.5 py-2.5 text-left transition-colors ${
                  isDropzoneHovered
                    ? 'border-[#E5B94B] bg-[#221C1C]'
                    : dropError
                      ? 'border-[#E11D48]/80 bg-[#1A1515] hover:border-[#E5B94B]'
                      : 'border-[#4A3939] bg-[#1A1515] hover:border-[#E5B94B] hover:bg-[#201A1A]'
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                      isDropzoneHovered
                        ? 'border-[#E5B94B] bg-[#E5B94B] text-[#110E0E]'
                        : 'border-[#332727] bg-[#110E0E] text-[#E5B94B] group-hover:border-[#E5B94B]/60'
                    }`}
                  >
                    <Upload className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-[#FFFFFF] sm:text-sm">
                      Drop PNG, JPEG, WebP, or PDF
                    </div>
                    <div className="truncate text-[11px] text-[#A3AAB5]">
                      Auto-routes directly to the matching tool
                    </div>
                  </div>
                </div>

                <span className="shrink-0 rounded-lg border border-[#332727] bg-[#110E0E] px-2.5 py-1 text-[11px] font-semibold text-[#E5B94B] transition-colors group-hover:border-[#E5B94B] group-hover:bg-[#E5B94B] group-hover:text-[#110E0E]">
                  Browse
                </span>
              </button>

              {dropError && (
                <div
                  role="alert"
                  className="mt-2 flex w-full max-w-lg items-start justify-between gap-2.5 rounded-xl border border-[#E11D48] bg-[#E11D48]/10 px-3 py-2 text-xs text-[#F5ECEC]"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E11D48]" />
                    <span>{dropError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={onClearDropError}
                    aria-label="Dismiss file error"
                    className="shrink-0 rounded p-0.5 text-[#A3AAB5] transition-colors hover:text-[#FFFFFF]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right: Seamless floating 3D sculpture (sticky below header on mobile < lg) */}
          <div className="sticky top-16 z-20 -mx-4 bg-[#110E0E]/95 px-4 py-1.5 backdrop-blur-sm sm:-mx-6 sm:px-6 lg:static lg:z-auto lg:col-span-6 lg:mx-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
            <div
              ref={stageRef}
              onPointerDown={handleStagePointerDown}
              style={{ touchAction: 'pan-y' }}
              className={`relative h-[200px] w-full touch-pan-y select-none sm:h-[240px] lg:h-[250px] ${
                isDraggingCanvas ? 'cursor-grabbing' : 'cursor-grab'
              }`}
            >
              <CanvasErrorBoundary>
                <Canvas
                  dpr={[1, 1.5]}
                  camera={{ position: [0, 0, 6.4], fov: 36 }}
                  gl={{ antialias: true, powerPreference: 'low-power' }}
                >
                  <KineticGridStage
                    activeToolRef={activeToolRef}
                    pointerRef={pointerRef}
                    dragOffsetRef={dragOffsetRef}
                    dragVelocityRef={dragVelocityRef}
                    dragStateRef={dragStateRef}
                  />
                </Canvas>
              </CanvasErrorBoundary>
            </div>
          </div>

          <div className="space-y-4 lg:col-span-12">
            {/* 3 Color-Coded Tool Cards */}
            <section className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
              {tools.map((tool) => (
                <ToolCard
                  key={tool.id}
                  tool={tool}
                  isActive={activeToolId === tool.id}
                  isMobileViewport={isMobileViewport}
                  registerCardRef={(el) => {
                    cardElementsRef.current[tool.id] = el
                  }}
                  onSelect={() => onSelectTool(tool.id)}
                  onActivateTool={setActiveTool}
                />
              ))}
            </section>
          </div>
        </div>
      </div>

      {/* Live Privacy Telemetry Strip */}
      <TelemetryStrip />

      {/* Architecture Comparison & Use-Case Strip */}
      <div className="mx-auto max-w-5xl space-y-12 px-4 py-10 sm:px-6 sm:py-12">
        <ArchitectureComparison />
        <UseCaseStrip onSelectTool={onSelectTool} />
      </div>

      {/* Smart drop overlay */}
      {isDraggingFile && (
        <div className="fixed inset-0 top-14 z-30 flex items-center justify-center bg-[#110E0E]/95 p-6">
          <div className="flex w-full max-w-lg flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#E5B94B] bg-[#1A1515] px-8 py-14 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E5B94B] bg-[#9F1239] text-[#FFFFFF]">
              <Upload className="h-6 w-6" />
            </span>
            <p className="mt-4 text-base font-semibold text-[#FFFFFF]">
              Drop file to launch tool
            </p>
            <p className="mt-1.5 text-xs text-[#A3AAB5]">
              PNG, JPEG, WebP open in Image Resizer • PDFs open in PDF Converter
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
