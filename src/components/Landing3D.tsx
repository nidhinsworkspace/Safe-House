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

const PORCELAIN_PRIMARY = new THREE.Color('#F5EAEA')
const PORCELAIN_SECONDARY = new THREE.Color('#EFE1E1')
const PORCELAIN_RECESSED = new THREE.Color('#E8D6D6')

const ACCENT_DEFAULT = new THREE.Color('#4F1919')
const ACCENT_IMAGE = new THREE.Color('#1E3A8A')
const ACCENT_PDF = new THREE.Color('#7F1D1D')
const ACCENT_QR = new THREE.Color('#14532D')

function getAccentColorForTool(hoveredToolId: string | null): THREE.Color {
  if (hoveredToolId === 'image-resizer') return ACCENT_IMAGE
  if (hoveredToolId === 'pdf-converter') return ACCENT_PDF
  if (hoveredToolId === 'qr-generator') return ACCENT_QR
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
      return { z: 0.24, rotX: 0, rotY: 0, scale: 0.98, color: PORCELAIN_PRIMARY }
    }
    return { z: -0.22, rotX: 0, rotY: 0, scale: 0.88, color: PORCELAIN_RECESSED }
  }

  if (hoveredToolId === 'pdf-converter') {
    const layer = (col - row + 4) / 8
    const isTopSheet = row === col || (row === 1 && col === 3) || (row === 0 && col === 4)
    return {
      z: (layer - 0.5) * 0.78,
      rotX: 0.08,
      rotY: -0.24,
      scale: isCenter ? 1.04 : 0.94,
      color: isCenter || (isTopSheet && col >= row) ? activeAccent : PORCELAIN_PRIMARY,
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
      return { z: 0.2, rotX: 0, rotY: 0, scale: 0.96, color: PORCELAIN_PRIMARY }
    }
    return { z: -0.24, rotX: 0, rotY: 0, scale: 0.86, color: PORCELAIN_RECESSED }
  }

  // Idle formation: warm matte porcelain outer blocks + #4F1919 center hero cube
  return {
    z: isCenter ? 0.3 : 0,
    rotX: 0,
    rotY: 0,
    scale: isCenter ? 1.05 : 0.94,
    color: isCenter
      ? activeAccent
      : (row + col) % 2 === 0
        ? PORCELAIN_PRIMARY
        : PORCELAIN_SECONDARY,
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
    <mesh
      ref={meshRef}
      position={[baseX, baseY, 0]}
      geometry={geometry}
      castShadow
      receiveShadow
    >
      <meshStandardMaterial
        ref={materialRef}
        color="#F5EAEA"
        roughness={0.55}
        metalness={0.08}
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
      <color attach="background" args={['#FFEFEF']} />

      <SceneSubtreeBoundary>
        <Suspense fallback={null}>
          <Environment preset="studio" environmentIntensity={0.42} />
        </Suspense>
      </SceneSubtreeBoundary>

      <ambientLight intensity={0.48} color="#FFF8F8" />
      <directionalLight
        castShadow
        position={[5, 6, 6]}
        intensity={1.15}
        color="#FFFDF9"
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-camera-left={-3.5}
        shadow-camera-right={3.5}
        shadow-camera-top={3.5}
        shadow-camera-bottom={-3.5}
        shadow-camera-near={1}
        shadow-camera-far={18}
      />
      <directionalLight position={[-4.5, 4, -5]} intensity={0.55} color="#D2B7B7" />

      <group rotation={[0.25, -0.35, 0]}>
        <group ref={interactiveGroupRef}>
          {/* Synced accent point light from the center hero cube */}
          <pointLight
            ref={centerLightRef}
            position={[0, 0, 0.85]}
            color="#4F1919"
            intensity={3.0}
            distance={4.5}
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
  const Icon = tool.icon

  const handleMouseMove = (event: React.MouseEvent<HTMLButtonElement>) => {
    const el = cardRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const px = (event.clientX - rect.left) / rect.width - 0.5
    const py = (event.clientY - rect.top) / rect.height - 0.5
    setTilt({
      rx: -py * 4,
      ry: px * 4,
      hovered: true,
    })
  }

  const handleMouseEnter = () => {
    setTilt((prev) => ({ ...prev, hovered: true }))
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
        borderColor: tilt.hovered ? tool.accentColor : '#D2B7B7',
        boxShadow: tilt.hovered
          ? `0 16px 30px -14px ${tool.accentColor}4D, 0 4px 10px -4px rgba(79, 25, 25, 0.12)`
          : '0 1px 2px rgba(79, 25, 25, 0.04)',
      }}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border bg-[#FFFFFF] text-left transition-[transform,border-color,box-shadow] duration-200 ease-out"
    >
      {/* Crisp 4px top accent bar */}
      <div className="h-1 w-full shrink-0" style={{ backgroundColor: tool.accentColor }} />

      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
        <div>
          <div className="flex items-center justify-between gap-3">
            <span
              className="flex h-10 w-10 items-center justify-center rounded-xl text-white"
              style={{ backgroundColor: tool.accentColor }}
            >
              <Icon className="h-5 w-5" />
            </span>

            <span
              className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
              style={{
                backgroundColor: `${tool.accentColor}14`,
                color: tool.accentColor,
                border: `1px solid ${tool.accentColor}38`,
              }}
            >
              {tool.category}
            </span>
          </div>

          <h2 className="mt-3.5 text-base font-semibold tracking-tight text-[#4F1919]">
            {tool.name}
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[#6E4747]">{tool.description}</p>
        </div>

        <div className="mt-4 pt-1">
          <span
            className="inline-flex w-full items-center justify-between rounded-xl px-3.5 py-2 text-xs font-semibold text-white transition-opacity duration-200 group-hover:opacity-95"
            style={{ backgroundColor: tool.accentColor }}
          >
            <span>Open tool</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </span>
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
      className="relative min-h-[calc(100vh-3.5rem)] w-full bg-[#FFEFEF]"
    >
      <div className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-5xl flex-col justify-center px-4 py-4 sm:px-6 sm:py-5">
        {/* Split Hero */}
        <section className="grid items-center gap-6 lg:grid-cols-12">
          {/* Left: Headline & Tagline */}
          <div className="space-y-3 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#D2B7B7] bg-[#FFFFFF] px-3 py-1 text-xs font-medium text-[#6E4747]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#4F1919]" />
              <span>100% Local • Zero Uploads</span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-[#4F1919] sm:text-3xl lg:text-[38px] lg:leading-[1.12]">
              Private utilities, kept inside your browser.
            </h1>

            <p className="max-w-lg text-sm leading-relaxed text-[#6E4747]">
              Resize images, convert PDFs, and generate QR codes with zero cloud processing,
              tracking, or storage.
            </p>

            <div className="pt-0.5">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#D2B7B7] bg-[#FFFFFF] px-3.5 py-1.5 text-xs text-[#6E4747]">
                <Upload className="h-3.5 w-3.5 text-[#4F1919]" />
                <span>
                  Drop an <span className="font-semibold text-[#4F1919]">image</span> or{' '}
                  <span className="font-semibold text-[#4F1919]">PDF</span> anywhere to launch
                </span>
              </div>
            </div>
          </div>

          {/* Right: Seamless floating 3D sculpture */}
          <div className="lg:col-span-6">
            <div ref={stageRef} className="relative h-[215px] w-full sm:h-[250px]">
              <CanvasErrorBoundary>
                <Canvas
                  shadows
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
          <div className="mt-4 rounded-xl border border-[#7F1D1D] bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#7F1D1D]">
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
        <div className="fixed inset-0 top-14 z-30 flex items-center justify-center bg-[#FFEFEF]/95 p-6">
          <div className="flex w-full max-w-lg flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#4F1919] bg-[#FFFFFF] px-8 py-14 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#4F1919] text-white">
              <Upload className="h-6 w-6" />
            </span>
            <p className="mt-4 text-base font-semibold text-[#4F1919]">Drop file to launch tool</p>
            <p className="mt-1.5 text-xs text-[#6E4747]">
              Images open in Image Resizer • PDFs open in PDF Converter
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
