import { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Environment } from '@react-three/drei'
import { Canvas, useFrame } from '@react-three/fiber'
import { ArrowRight, ShieldCheck, Upload } from 'lucide-react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { ToolDefinition } from '../types/tool'

interface Landing3DProps {
  tools: ToolDefinition[]
  onSelectTool: (id: string) => void
  onDropFile: (file: File) => void
  dropError: string | null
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

function getAccentColorForTool(hoveredToolId: string | null): THREE.Color {
  if (hoveredToolId === 'image-resizer') return ACCENT_GOLD
  if (hoveredToolId === 'pdf-converter') return ACCENT_CRIMSON
  if (hoveredToolId === 'qr-generator') return ACCENT_SILVER
  return ACCENT_DEFAULT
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
  hoveredToolId: string | null,
): BlockTarget {
  const isBorder = row === 0 || row === GRID_SIZE - 1 || col === 0 || col === GRID_SIZE - 1
  const isCorner =
    (row === 0 || row === GRID_SIZE - 1) && (col === 0 || col === GRID_SIZE - 1)
  const isCenter = row === 2 && col === 2
  const activeAccent = getAccentColorForTool(hoveredToolId)

  if (hoveredToolId === 'image-resizer') {
    if (isCenter) {
      return { z: 0.48, rotX: 0, rotY: 0, scale: 1.06, color: activeAccent }
    }
    if (isCorner) {
      return { z: 0.42, rotX: 0, rotY: 0, scale: 1.04, color: activeAccent }
    }
    if (isBorder) {
      return { z: 0.24, rotX: 0, rotY: 0, scale: 0.98, color: OUTER_CHARCOAL_ALT }
    }
    return { z: -0.22, rotX: 0, rotY: 0, scale: 0.88, color: OUTER_CHARCOAL_DIM }
  }

  if (hoveredToolId === 'pdf-converter') {
    const layer = (col - row + 4) / 8
    const isTopSheet = row === col || (row === 1 && col === 3) || (row === 0 && col === 4)
    return {
      z: (layer - 0.5) * 0.78,
      rotX: 0.08,
      rotY: -0.24,
      scale: isCenter ? 1.04 : 0.94,
      color: isCenter || (isTopSheet && col >= row) ? activeAccent : OUTER_CHARCOAL,
    }
  }

  if (hoveredToolId === 'qr-generator') {
    const active = QR_HIGHLIGHT_MATRIX[row]?.[col] === 1
    const isFinderCorner =
      (row <= 1 && col <= 1) || (row <= 1 && col >= 3) || (row >= 3 && col <= 1)
    if (isCenter || isFinderCorner) {
      return { z: 0.44, rotX: 0, rotY: 0, scale: 1.03, color: activeAccent }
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
  hoveredToolRef: React.RefObject<string | null>
  pointerRef: React.RefObject<{ x: number; y: number }>
}

function KineticBlock({
  row,
  col,
  geometry,
  hoveredToolRef,
  pointerRef,
}: KineticBlockProps) {
  const meshRef = useRef<THREE.Mesh>(null)
  const materialRef = useRef<THREE.MeshStandardMaterial>(null)

  const baseX = (col - GRID_OFFSET) * GRID_SPACING
  const baseY = (GRID_OFFSET - row) * GRID_SPACING

  useFrame((state, delta) => {
    const mesh = meshRef.current
    const material = materialRef.current
    if (!mesh || !material) return

    const target = getBlockFormation(row, col, hoveredToolRef.current)
    const t = state.clock.elapsedTime

    const wave = Math.sin(t * 1.1 + col * 0.55 + row * 0.45) * 0.045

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

    const smoothing = 1 - Math.exp(-7 * delta)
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

function KineticGridStage({
  hoveredToolRef,
  pointerRef,
}: {
  hoveredToolRef: React.RefObject<string | null>
  pointerRef: React.RefObject<{ x: number; y: number }>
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

  useFrame((_, delta) => {
    const smoothing = 1 - Math.exp(-5 * delta)

    const group = interactiveGroupRef.current
    if (group) {
      const targetRotY = pointerRef.current.x * 0.18
      const targetRotX = -pointerRef.current.y * 0.14
      group.rotation.y = THREE.MathUtils.lerp(group.rotation.y, targetRotY, smoothing)
      group.rotation.x = THREE.MathUtils.lerp(group.rotation.x, targetRotX, smoothing)
    }

    const centerLight = centerLightRef.current
    if (centerLight) {
      const targetAccent = getAccentColorForTool(hoveredToolRef.current)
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
              hoveredToolRef={hoveredToolRef}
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
  onSelect,
  onHoverChange,
}: {
  tool: ToolDefinition
  onSelect: () => void
  onHoverChange: (id: string | null) => void
}) {
  const cardRef = useRef<HTMLButtonElement>(null)
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, hovered: false })
  const [spotlight, setSpotlight] = useState({ x: 0, y: 0, active: false })
  const Icon = tool.icon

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
    onHoverChange(tool.id)
  }

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0, hovered: false })
    setSpotlight((prev) => ({ ...prev, active: false }))
    onHoverChange(null)
  }

  return (
    <button
      ref={cardRef}
      type="button"
      onClick={onSelect}
      onMouseEnter={handleMouseEnter}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onFocus={() => {
        setTilt((prev) => ({ ...prev, hovered: true }))
        onHoverChange(tool.id)
      }}
      onBlur={() => {
        setTilt({ rx: 0, ry: 0, hovered: false })
        onHoverChange(null)
      }}
      style={{
        transform: `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateY(${tilt.hovered ? -3 : 0}px)`,
        boxShadow: tilt.hovered
          ? `0 16px 32px -14px ${tool.accentColor}4D, 0 6px 14px -6px rgba(0, 0, 0, 0.55)`
          : 'none',
      }}
      className="group relative flex h-full rounded-2xl bg-[#332727] p-px text-left transition-[transform,box-shadow] duration-200 ease-out"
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
}: Landing3DProps) {
  const pointerRef = useRef({ x: 0, y: 0 })
  const hoveredToolRef = useRef<string | null>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const [isDraggingFile, setIsDraggingFile] = useState(false)

  const handleHoverChange = (id: string | null) => {
    hoveredToolRef.current = id
  }

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      const stage = stageRef.current
      if (stage) {
        const rect = stage.getBoundingClientRect()
        const cx = rect.left + rect.width / 2
        const cy = rect.top + rect.height / 2
        const nx = (event.clientX - cx) / Math.max(rect.width / 2, 1)
        const ny = -(event.clientY - cy) / Math.max(rect.height / 2, 1)
        pointerRef.current.x = THREE.MathUtils.clamp(nx, -1.25, 1.25)
        pointerRef.current.y = THREE.MathUtils.clamp(ny, -1.25, 1.25)
        return
      }

      if (window.innerWidth === 0 || window.innerHeight === 0) return
      pointerRef.current.x = (event.clientX / window.innerWidth) * 2 - 1
      pointerRef.current.y = -((event.clientY / window.innerHeight) * 2 - 1)
    }

    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    return () => window.removeEventListener('pointermove', handlePointerMove)
  }, [])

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
    const file = event.dataTransfer.files?.[0]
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
      className="relative min-h-[calc(100vh-3.5rem)] w-full bg-[#110E0E]"
    >
      <div className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-5xl flex-col justify-center px-4 py-4 sm:px-6 sm:py-5">
        {/* Split Hero */}
        <section className="grid items-center gap-6 lg:grid-cols-12">
          {/* Left: Headline & Tagline */}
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

            <div className="pt-0.5">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#332727] bg-[#1A1515] px-3.5 py-1.5 text-xs text-[#A3AAB5]">
                <Upload className="h-3.5 w-3.5 text-[#E5B94B]" />
                <span>
                  Drop an <span className="font-semibold text-[#F5ECEC]">image</span> or{' '}
                  <span className="font-semibold text-[#F5ECEC]">PDF</span> anywhere to launch
                </span>
              </div>
            </div>
          </div>

          {/* Right: Seamless floating 3D sculpture */}
          <div className="lg:col-span-6">
            <div ref={stageRef} className="relative h-[215px] w-full sm:h-[250px]">
              <CanvasErrorBoundary>
                <Canvas
                  dpr={[1, 1.5]}
                  camera={{ position: [0, 0, 6.4], fov: 36 }}
                  gl={{ antialias: true, powerPreference: 'low-power' }}
                >
                  <KineticGridStage
                    hoveredToolRef={hoveredToolRef}
                    pointerRef={pointerRef}
                  />
                </Canvas>
              </CanvasErrorBoundary>
            </div>
          </div>
        </section>

        {dropError && (
          <div className="mt-4 rounded-xl border border-[#E11D48] bg-[#1A1515] px-4 py-2 text-xs font-medium text-[#F5ECEC]">
            {dropError}
          </div>
        )}

        {/* 3 Color-Coded Tool Cards */}
        <section className="mt-5 grid w-full grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
          {tools.map((tool) => (
            <ToolCard
              key={tool.id}
              tool={tool}
              onSelect={() => onSelectTool(tool.id)}
              onHoverChange={handleHoverChange}
            />
          ))}
        </section>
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
              Images open in Image Resizer • PDFs open in PDF Converter
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
