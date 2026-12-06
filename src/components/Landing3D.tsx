import { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Environment } from '@react-three/drei'
import { Canvas, useFrame } from '@react-three/fiber'
import { ArrowUpRight, ShieldCheck, Upload } from 'lucide-react'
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

const SLATE_BASE = new THREE.Color('#2E2E2B')
const SLATE_HIGH = new THREE.Color('#373733')
const SLATE_DIM = new THREE.Color('#252522')
const MATTE_SAND_ACCENT = new THREE.Color('#E5D07B')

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

  if (hoveredToolId === 'image-resizer') {
    if (isCorner) {
      return {
        z: 0.46,
        rotX: 0,
        rotY: 0,
        scale: 1.05,
        color: MATTE_SAND_ACCENT,
      }
    }
    if (isBorder) {
      return {
        z: 0.28,
        rotX: 0,
        rotY: 0,
        scale: 0.98,
        color: SLATE_HIGH,
      }
    }
    return {
      z: -0.22,
      rotX: 0,
      rotY: 0,
      scale: 0.88,
      color: isCenter ? MATTE_SAND_ACCENT : SLATE_DIM,
    }
  }

  if (hoveredToolId === 'pdf-converter') {
    const layer = (col - row + 4) / 8
    const isTopSheet = row === col || (row === 1 && col === 3) || (row === 0 && col === 4)
    return {
      z: (layer - 0.5) * 0.78,
      rotX: 0.08,
      rotY: -0.24,
      scale: 0.94,
      color: isTopSheet && col >= row ? MATTE_SAND_ACCENT : layer > 0.5 ? SLATE_HIGH : SLATE_BASE,
    }
  }

  if (hoveredToolId === 'qr-generator') {
    const active = QR_HIGHLIGHT_MATRIX[row]?.[col] === 1
    const isFinderCorner =
      (row <= 1 && col <= 1) || (row <= 1 && col >= 3) || (row >= 3 && col <= 1)
    if (isFinderCorner) {
      return {
        z: 0.44,
        rotX: 0,
        rotY: 0,
        scale: 1.02,
        color: MATTE_SAND_ACCENT,
      }
    }
    if (active) {
      return {
        z: 0.22,
        rotX: 0,
        rotY: 0,
        scale: 0.96,
        color: SLATE_HIGH,
      }
    }
    return {
      z: -0.24,
      rotX: 0,
      rotY: 0,
      scale: 0.86,
      color: SLATE_DIM,
    }
  }

  // Idle formation: balanced slate grid with center #E5D07B block raised slightly
  return {
    z: isCenter ? 0.24 : 0,
    rotX: 0,
    rotY: 0,
    scale: isCenter ? 1.02 : 0.94,
    color: isCenter ? MATTE_SAND_ACCENT : (row + col) % 2 === 0 ? SLATE_BASE : SLATE_HIGH,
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

    const wave = Math.sin(t * 1.1 + col * 0.55 + row * 0.45) * 0.05

    const cursorX = pointerRef.current.x * 2.0
    const cursorY = pointerRef.current.y * 2.0
    const dx = baseX - cursorX
    const dy = baseY - cursorY
    const dist = Math.hypot(dx, dy)
    const influence = Math.max(0, 1 - dist / 2.2)

    const targetZ = target.z + wave + influence * 0.24
    const targetRotX = target.rotX + influence * dy * 0.12
    const targetRotY = target.rotY - influence * dx * 0.12
    const targetScale = target.scale + influence * 0.05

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
        color="#2E2E2B"
        roughness={0.45}
        metalness={0.35}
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
    const group = interactiveGroupRef.current
    if (!group) return

    const targetRotY = pointerRef.current.x * 0.18
    const targetRotX = -pointerRef.current.y * 0.14
    const smoothing = 1 - Math.exp(-4.5 * delta)

    group.rotation.y = THREE.MathUtils.lerp(group.rotation.y, targetRotY, smoothing)
    group.rotation.x = THREE.MathUtils.lerp(group.rotation.x, targetRotX, smoothing)
  })

  return (
    <>
      <SceneSubtreeBoundary>
        <Suspense fallback={null}>
          <Environment preset="studio" environmentIntensity={0.85} />
        </Suspense>
      </SceneSubtreeBoundary>

      <ambientLight intensity={0.28} color="#ECEBE4" />
      {/* Warm key light */}
      <directionalLight position={[5, 6, 5]} intensity={1.4} color="#F7EED3" />
      {/* #E5D07B rim light */}
      <directionalLight position={[-4.5, 4, -5]} intensity={1.1} color="#E5D07B" />

      {/* Base 3D perspective tilt so beveled sides and depth are clearly visible */}
      <group rotation={[0.25, -0.35, 0]}>
        <group ref={interactiveGroupRef}>
          {/* Subtle warm point light emanating from the center #E5D07B block onto neighbors */}
          <pointLight
            position={[0, 0, 0.65]}
            color="#E5D07B"
            intensity={3.2}
            distance={4.2}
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
      rx: -py * 4.5,
      ry: px * 4.5,
      hovered: true,
    })
    setSpotlight({ x: localX, y: localY, active: true })
  }

  const handleMouseEnter = () => {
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
      onFocus={() => onHoverChange(tool.id)}
      onBlur={() => onHoverChange(null)}
      style={{
        transform: `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateY(${tilt.hovered ? -2 : 0}px)`,
      }}
      className="group relative flex h-full rounded-2xl bg-[#2B2B28] p-px text-left transition-transform duration-200 ease-out"
    >
      {/* Cursor-tracking #E5D07B spotlight border layer */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-2xl transition-opacity duration-200"
        style={{
          opacity: spotlight.active ? 1 : 0,
          background: `radial-gradient(220px circle at ${spotlight.x}px ${spotlight.y}px, rgba(229, 208, 123, 0.95), rgba(229, 208, 123, 0.25) 45%, transparent 72%)`,
        }}
      />

      {/* Solid matte card body */}
      <div className="relative flex h-full w-full flex-col justify-between rounded-[15px] bg-[#1C1C1A] p-4 transition-colors duration-200 group-hover:bg-[#20201D] sm:p-5">
        <div>
          <div className="flex items-start justify-between gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#2B2B28] bg-[#141413] text-[#E5D07B] transition-colors duration-200 group-hover:border-[#E5D07B]/70">
              <Icon className="h-4 w-4" />
            </span>
            <ArrowUpRight className="h-4 w-4 text-[#8A8880] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#E5D07B]" />
          </div>

          <h2 className="mt-3.5 text-base font-medium tracking-tight text-[#ECEBE4]">
            {tool.name}
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[#8A8880]">{tool.description}</p>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-[#2B2B28] pt-2.5 text-xs transition-colors duration-200 group-hover:border-[#E5D07B]/30">
          <span className="text-[#8A8880]">{tool.category}</span>
          <span className="font-mono text-[11px] text-[#E5D07B]">Open tool</span>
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
      className="relative min-h-[calc(100vh-3.5rem)] w-full bg-[#141413]"
    >
      <div className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-5xl flex-col justify-center px-4 py-4 sm:px-6 sm:py-5">
        {/* Split Hero */}
        <section className="grid items-center gap-6 lg:grid-cols-12">
          {/* Left: Headline & Tagline */}
          <div className="space-y-3 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#2B2B28] bg-[#1C1C1A] px-3 py-1 text-xs text-[#8A8880]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#E5D07B]" />
              <span>100% Local • Zero Uploads</span>
            </div>

            <h1 className="text-2xl font-semibold tracking-tight text-[#ECEBE4] sm:text-3xl lg:text-[38px] lg:leading-[1.12]">
              Private utilities, kept inside your browser.
            </h1>

            <p className="max-w-lg text-sm leading-relaxed text-[#8A8880]">
              Resize images, convert PDFs, and generate QR codes with zero cloud processing,
              tracking, or storage.
            </p>

            <div className="pt-0.5">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#2B2B28] bg-[#1C1C1A] px-3.5 py-1.5 text-xs text-[#8A8880]">
                <Upload className="h-3.5 w-3.5 text-[#E5D07B]" />
                <span>
                  Drop an <span className="text-[#ECEBE4]">image</span> or{' '}
                  <span className="text-[#ECEBE4]">PDF</span> anywhere to launch
                </span>
              </div>
            </div>
          </div>

          {/* Right: Seamless floating 3D sculpture */}
          <div className="lg:col-span-6">
            <div ref={stageRef} className="relative h-[220px] w-full sm:h-[260px]">
              <CanvasErrorBoundary>
                <Canvas
                  dpr={[1, 1.5]}
                  camera={{ position: [0, 0, 6.4], fov: 36 }}
                  gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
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
          <div className="mt-4 rounded-xl border border-[#E5D07B] bg-[#1C1C1A] px-4 py-2 text-xs text-[#E5D07B]">
            {dropError}
          </div>
        )}

        {/* 3 Tool Cards */}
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
        <div className="fixed inset-0 top-14 z-30 flex items-center justify-center bg-[#141413]/95 p-6">
          <div className="flex w-full max-w-lg flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#E5D07B] bg-[#1C1C1A] px-8 py-14 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#2B2B28] bg-[#141413] text-[#E5D07B]">
              <Upload className="h-6 w-6" />
            </span>
            <p className="mt-4 text-base font-medium text-[#ECEBE4]">Drop file to launch tool</p>
            <p className="mt-1.5 text-xs text-[#8A8880]">
              Images open in Image Resizer • PDFs open in PDF Converter
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
