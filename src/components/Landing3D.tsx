import { Component, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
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
const GRID_SPACING = 0.78
const GRID_OFFSET = (GRID_SIZE - 1) / 2

const MATTE_NEUTRAL_A = new THREE.Color('#252522')
const MATTE_NEUTRAL_B = new THREE.Color('#2C2B27')
const MATTE_NEUTRAL_DIM = new THREE.Color('#1E1E1B')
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
        z: 0.52,
        rotX: 0,
        rotY: 0,
        scale: 1.06,
        color: MATTE_SAND_ACCENT,
      }
    }
    if (isBorder) {
      return {
        z: 0.34,
        rotX: 0,
        rotY: 0,
        scale: 0.98,
        color: MATTE_NEUTRAL_B,
      }
    }
    return {
      z: -0.26,
      rotX: 0,
      rotY: 0,
      scale: 0.86,
      color: MATTE_NEUTRAL_DIM,
    }
  }

  if (hoveredToolId === 'pdf-converter') {
    // Stepped diagonal page stack
    const layer = (col - row + 4) / 8 // 0..1 across diagonal
    const isTopSheet = row === col || (row === 1 && col === 3) || (row === 0 && col === 4)
    return {
      z: (layer - 0.5) * 0.85,
      rotX: 0.08,
      rotY: -0.28,
      scale: 0.94,
      color: isTopSheet && col >= row ? MATTE_SAND_ACCENT : layer > 0.5 ? MATTE_NEUTRAL_B : MATTE_NEUTRAL_A,
    }
  }

  if (hoveredToolId === 'qr-generator') {
    const active = QR_HIGHLIGHT_MATRIX[row]?.[col] === 1
    const isFinderCorner =
      (row <= 1 && col <= 1) || (row <= 1 && col >= 3) || (row >= 3 && col <= 1)
    if (isFinderCorner) {
      return {
        z: 0.48,
        rotX: 0,
        rotY: 0,
        scale: 1.02,
        color: MATTE_SAND_ACCENT,
      }
    }
    if (active) {
      return {
        z: 0.26,
        rotX: 0,
        rotY: 0,
        scale: 0.96,
        color: MATTE_NEUTRAL_B,
      }
    }
    return {
      z: -0.28,
      rotX: 0,
      rotY: 0,
      scale: 0.84,
      color: MATTE_NEUTRAL_DIM,
    }
  }

  // Idle resting formation: subtle center-weighted matte grid
  return {
    z: isCenter ? 0.18 : 0,
    rotX: 0,
    rotY: 0,
    scale: 0.94,
    color: isCenter ? MATTE_SAND_ACCENT : (row + col) % 2 === 0 ? MATTE_NEUTRAL_A : MATTE_NEUTRAL_B,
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

    // Subtle idle breathing wave
    const wave = Math.sin(t * 1.15 + col * 0.55 + row * 0.45) * 0.055

    // Smooth cursor proximity response in stage coordinates
    const cursorX = pointerRef.current.x * 2.1
    const cursorY = pointerRef.current.y * 2.1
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
        color="#252522"
        roughness={0.9}
        metalness={0}
      />
    </mesh>
  )
}

function KineticGridStage({
  hoveredToolRef,
  pointerRef,
}: {
  hoveredToolRef: React.RefObject<string | null>
  pointerRef: React.RefObject<{ x: number; y: number }>
}) {
  const groupRef = useRef<THREE.Group>(null)

  const blockGeometry = useMemo(
    () => new RoundedBoxGeometry(0.64, 0.64, 0.36, 4, 0.08),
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
    const group = groupRef.current
    if (!group) return

    const targetRotY = pointerRef.current.x * 0.22
    const targetRotX = -pointerRef.current.y * 0.18
    const smoothing = 1 - Math.exp(-4.5 * delta)

    group.rotation.y = THREE.MathUtils.lerp(group.rotation.y, targetRotY, smoothing)
    group.rotation.x = THREE.MathUtils.lerp(group.rotation.x, targetRotX, smoothing)
  })

  return (
    <>
      <color attach="background" args={['#181816']} />

      {/* Studio matte lighting: low ambient + warm key + #E5D07B rim */}
      <ambientLight intensity={0.34} color="#ECEBE4" />
      <directionalLight position={[4.5, 5.5, 5]} intensity={1.35} color="#F5ECD0" />
      <directionalLight position={[-5, -3, 3]} intensity={0.25} color="#9C9A92" />
      <directionalLight position={[-3.5, 4.5, -5.5]} intensity={0.9} color="#E5D07B" />

      <group ref={groupRef}>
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
      return <div className="h-full w-full bg-[#181816]" />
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
  const Icon = tool.icon

  const handleMouseMove = (event: React.MouseEvent<HTMLButtonElement>) => {
    const el = cardRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const px = (event.clientX - rect.left) / rect.width - 0.5
    const py = (event.clientY - rect.top) / rect.height - 0.5
    setTilt({
      rx: -py * 5,
      ry: px * 5,
      hovered: true,
    })
  }

  const handleMouseEnter = () => {
    onHoverChange(tool.id)
  }

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0, hovered: false })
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
      className="group flex h-full flex-col justify-between rounded-2xl border border-[#2B2B28] bg-[#1C1C1A] p-5 text-left transition-[transform,border-color,background-color] duration-200 ease-out hover:border-[#E5D07B] hover:bg-[#20201D]"
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#2B2B28] bg-[#141413] text-[#E5D07B] transition-colors duration-200 group-hover:border-[#E5D07B]">
            <Icon className="h-5 w-5" />
          </span>
          <ArrowUpRight className="h-4 w-4 text-[#8A8880] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#E5D07B]" />
        </div>

        <h2 className="mt-4 text-base font-medium tracking-tight text-[#ECEBE4]">{tool.name}</h2>
        <p className="mt-1.5 text-xs leading-relaxed text-[#8A8880]">{tool.description}</p>
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-[#2B2B28] pt-3 text-xs transition-colors duration-200 group-hover:border-[#E5D07B]/30">
        <span className="text-[#8A8880]">{tool.category}</span>
        <span className="font-mono text-[11px] text-[#E5D07B]">Open tool</span>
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
  const [hoveredToolId, setHoveredToolId] = useState<string | null>(null)
  const [isDraggingFile, setIsDraggingFile] = useState(false)

  const handleHoverChange = (id: string | null) => {
    hoveredToolRef.current = id
    setHoveredToolId(id)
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

  const activeFormationLabel =
    hoveredToolId === 'image-resizer'
      ? 'Resize Frame'
      : hoveredToolId === 'pdf-converter'
        ? 'Document Stack'
        : hoveredToolId === 'qr-generator'
          ? 'QR Matrix'
          : '5×5 Kinetic Grid'

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="relative min-h-[calc(100vh-3.5rem)] w-full bg-[#141413]"
    >
      <div className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-5xl flex-col justify-center px-4 py-8 sm:px-6 sm:py-10">
        {/* Split Hero */}
        <section className="grid items-center gap-8 lg:grid-cols-12">
          {/* Left: Headline & Tagline */}
          <div className="space-y-4 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#2B2B28] bg-[#1C1C1A] px-3 py-1 text-xs text-[#8A8880]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#E5D07B]" />
              <span>100% Local • Zero Uploads</span>
            </div>

            <h1 className="text-3xl font-semibold tracking-tight text-[#ECEBE4] sm:text-4xl lg:text-[42px] lg:leading-[1.12]">
              Private utilities, kept inside your browser.
            </h1>

            <p className="max-w-lg text-sm leading-relaxed text-[#8A8880] sm:text-base">
              Resize images, convert PDFs, and generate QR codes with zero cloud processing,
              tracking, or storage.
            </p>

            <div className="pt-1">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#2B2B28] bg-[#1C1C1A] px-3.5 py-1.5 text-xs text-[#8A8880]">
                <Upload className="h-3.5 w-3.5 text-[#E5D07B]" />
                <span>
                  Drop an <span className="text-[#ECEBE4]">image</span> or{' '}
                  <span className="text-[#ECEBE4]">PDF</span> anywhere to launch
                </span>
              </div>
            </div>
          </div>

          {/* Right: Dedicated Studio-Lit 3D Stage */}
          <div className="lg:col-span-6">
            <div
              ref={stageRef}
              className="relative h-[260px] w-full overflow-hidden rounded-2xl border border-[#2B2B28] bg-[#181816] sm:h-[310px]"
            >
              <CanvasErrorBoundary>
                <Canvas
                  dpr={[1, 1.5]}
                  camera={{ position: [0, 0, 6.2], fov: 36 }}
                  gl={{ antialias: true, powerPreference: 'low-power' }}
                >
                  <KineticGridStage
                    hoveredToolRef={hoveredToolRef}
                    pointerRef={pointerRef}
                  />
                </Canvas>
              </CanvasErrorBoundary>

              <div className="pointer-events-none absolute right-3 bottom-3 rounded-md border border-[#2B2B28] bg-[#141413] px-2.5 py-1 font-mono text-[10px] text-[#8A8880]">
                {activeFormationLabel}
              </div>
            </div>
          </div>
        </section>

        {dropError && (
          <div className="mt-6 rounded-xl border border-[#E5D07B] bg-[#1C1C1A] px-4 py-2.5 text-xs text-[#E5D07B]">
            {dropError}
          </div>
        )}

        {/* 3 Tool Cards */}
        <section className="mt-8 grid w-full grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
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
