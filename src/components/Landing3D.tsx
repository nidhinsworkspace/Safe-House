import { Component, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { ArrowUpRight, Upload } from 'lucide-react'
import * as THREE from 'three'
import type { ToolDefinition } from '../types/tool'

interface Landing3DProps {
  tools: ToolDefinition[]
  onSelectTool: (id: string) => void
  onDropFile: (file: File) => void
  dropError: string | null
}

type ShapeKind = 'icosahedron' | 'torus' | 'dodecahedron' | 'box' | 'octahedron' | 'cylinder'

interface ClayShapeConfig {
  id: string
  kind: ShapeKind
  position: [number, number, number]
  scale: number
  color: string
  speed: number
  phase: number
  rotation: [number, number, number]
}

const CLAY_SHAPES: ClayShapeConfig[] = [
  {
    id: 'ico-top-left',
    kind: 'icosahedron',
    position: [-4.4, 2.3, -1.5],
    scale: 1.05,
    color: '#252522',
    speed: 0.22,
    phase: 0.4,
    rotation: [0.4, 0.2, 0.1],
  },
  {
    id: 'torus-top-right',
    kind: 'torus',
    position: [4.3, 2.1, -2.2],
    scale: 0.95,
    color: '#2A2925',
    speed: 0.18,
    phase: 1.7,
    rotation: [0.6, -0.4, 0.2],
  },
  {
    id: 'dodeca-bottom-left',
    kind: 'dodecahedron',
    position: [-3.9, -2.2, -1.0],
    scale: 0.9,
    color: '#22221F',
    speed: 0.2,
    phase: 2.8,
    rotation: [-0.3, 0.5, 0.2],
  },
  {
    id: 'sand-accent-orb',
    kind: 'octahedron',
    position: [3.6, -1.9, -0.6],
    scale: 0.62,
    color: '#E5D07B',
    speed: 0.26,
    phase: 4.1,
    rotation: [0.2, 0.7, -0.3],
  },
  {
    id: 'box-far-left',
    kind: 'box',
    position: [-5.6, -0.2, -3.5],
    scale: 1.1,
    color: '#1F1F1D',
    speed: 0.14,
    phase: 5.0,
    rotation: [0.5, 0.5, 0.2],
  },
  {
    id: 'cylinder-far-right',
    kind: 'cylinder',
    position: [5.4, 0.2, -3.2],
    scale: 0.85,
    color: '#272622',
    speed: 0.16,
    phase: 3.3,
    rotation: [0.7, 0.1, 0.4],
  },
  {
    id: 'sand-accent-ring',
    kind: 'torus',
    position: [-1.4, 3.0, -3.8],
    scale: 0.58,
    color: '#B8A661',
    speed: 0.21,
    phase: 0.9,
    rotation: [1.1, 0.2, 0.3],
  },
]

function ClayShape({
  config,
}: {
  config: ClayShapeConfig
}) {
  const meshRef = useRef<THREE.Mesh>(null)

  useFrame((state, delta) => {
    const mesh = meshRef.current
    if (!mesh) return

    const t = state.clock.elapsedTime * config.speed + config.phase
    mesh.position.y = config.position[1] + Math.sin(t) * 0.28
    mesh.position.x = config.position[0] + Math.cos(t * 0.7) * 0.14
    mesh.rotation.x += delta * 0.08 * (config.speed * 4)
    mesh.rotation.y += delta * 0.11 * (config.speed * 4)
  })

  return (
    <mesh
      ref={meshRef}
      position={config.position}
      rotation={config.rotation}
      scale={config.scale}
    >
      {config.kind === 'icosahedron' && <icosahedronGeometry args={[0.9, 0]} />}
      {config.kind === 'torus' && <torusGeometry args={[0.75, 0.26, 20, 48]} />}
      {config.kind === 'dodecahedron' && <dodecahedronGeometry args={[0.85, 0]} />}
      {config.kind === 'box' && <boxGeometry args={[1.15, 1.15, 1.15]} />}
      {config.kind === 'octahedron' && <octahedronGeometry args={[0.85, 0]} />}
      {config.kind === 'cylinder' && <cylinderGeometry args={[0.55, 0.55, 1.35, 24]} />}
      <meshStandardMaterial
        color={config.color}
        roughness={0.9}
        metalness={0}
        flatShading={config.kind === 'icosahedron' || config.kind === 'dodecahedron'}
      />
    </mesh>
  )
}

function MatteClayScene({
  pointerRef,
}: {
  pointerRef: React.RefObject<{ x: number; y: number }>
}) {
  const groupRef = useRef<THREE.Group>(null)

  useFrame((_, delta) => {
    const group = groupRef.current
    if (!group) return

    const targetRotY = pointerRef.current.x * 0.16
    const targetRotX = -pointerRef.current.y * 0.11
    const targetPosX = pointerRef.current.x * 0.35
    const targetPosY = pointerRef.current.y * 0.25

    const smoothing = 1 - Math.exp(-3.2 * delta)
    group.rotation.y = THREE.MathUtils.lerp(group.rotation.y, targetRotY, smoothing)
    group.rotation.x = THREE.MathUtils.lerp(group.rotation.x, targetRotX, smoothing)
    group.position.x = THREE.MathUtils.lerp(group.position.x, targetPosX, smoothing)
    group.position.y = THREE.MathUtils.lerp(group.position.y, targetPosY, smoothing)
  })

  return (
    <>
      <color attach="background" args={['#141413']} />
      <fog attach="fog" args={['#141413', 9, 22]} />

      <ambientLight intensity={0.6} color="#ECEBE4" />
      <directionalLight position={[6, 8, 6]} intensity={1.1} color="#F5EFE0" />
      <directionalLight position={[-6, -5, 4]} intensity={0.35} color="#B8B5AA" />

      <group ref={groupRef}>
        {CLAY_SHAPES.map((shape) => (
          <ClayShape key={shape.id} config={shape} />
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
      return <div className="h-full w-full bg-[#141413]" />
    }
    return this.props.children
  }
}

function TiltToolCard({
  tool,
  onSelect,
}: {
  tool: ToolDefinition
  onSelect: () => void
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
      rx: -py * 7,
      ry: px * 7,
      hovered: true,
    })
  }

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0, hovered: false })
  }

  return (
    <button
      ref={cardRef}
      type="button"
      onClick={onSelect}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        transform: `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateY(${tilt.hovered ? -2 : 0}px)`,
      }}
      className="group flex flex-col justify-between rounded-2xl border border-[#2B2B28] bg-[#1C1C1A] p-6 text-left transition-[transform,border-color,background-color] duration-200 ease-out hover:border-[#E5D07B] hover:bg-[#21211E]"
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#2B2B28] bg-[#141413] text-[#E5D07B]">
            <Icon className="h-5 w-5" />
          </span>
          <ArrowUpRight className="h-4 w-4 text-[#8A8880] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#E5D07B]" />
        </div>

        <h2 className="mt-5 text-lg font-medium tracking-tight text-[#ECEBE4]">{tool.name}</h2>
        <p className="mt-2 text-sm leading-relaxed text-[#8A8880]">{tool.description}</p>
      </div>

      <div className="mt-6 flex items-center justify-between border-t border-[#2B2B28] pt-3.5 text-xs">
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
  const [isDraggingFile, setIsDraggingFile] = useState(false)

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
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
      className="relative min-h-[calc(100vh-3.5rem)] w-full overflow-hidden bg-[#141413]"
    >
      {/* Full-bleed matte 3D clay canvas */}
      <div className="pointer-events-none fixed inset-0 top-14 z-0">
        <CanvasErrorBoundary>
          <Canvas
            dpr={[1, 1.5]}
            camera={{ position: [0, 0, 9.2], fov: 42 }}
            gl={{ antialias: true, powerPreference: 'low-power' }}
          >
            <MatteClayScene pointerRef={pointerRef} />
          </Canvas>
        </CanvasErrorBoundary>
      </div>

      {/* Centered HTML overlay */}
      <div className="relative z-10 mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-4xl flex-col items-center justify-center px-4 py-12 sm:px-6">
        <div className="text-center">
          <h1 className="text-3xl font-semibold tracking-tight text-[#ECEBE4] sm:text-4xl">
            Local File Utilities
          </h1>
          <p className="mt-2.5 text-sm text-[#8A8880] sm:text-base">
            Fast, private browser tools. Choose a workspace or drop a file anywhere.
          </p>
        </div>

        {dropError && (
          <div className="mt-6 rounded-xl border border-[#E5D07B]/50 bg-[#1C1C1A] px-4 py-2.5 text-xs text-[#E5D07B]">
            {dropError}
          </div>
        )}

        <div
          className={`mt-10 grid w-full gap-5 ${
            tools.length >= 3
              ? 'max-w-4xl sm:grid-cols-2 lg:grid-cols-3'
              : 'max-w-2xl sm:grid-cols-2'
          }`}
        >
          {tools.map((tool) => (
            <TiltToolCard
              key={tool.id}
              tool={tool}
              onSelect={() => onSelectTool(tool.id)}
            />
          ))}
        </div>

        <div className="mt-8 inline-flex items-center gap-2 rounded-full border border-[#2B2B28] bg-[#1C1C1A] px-4 py-2 text-xs text-[#8A8880]">
          <Upload className="h-3.5 w-3.5 text-[#E5D07B]" />
          <span>
            Drop an <span className="text-[#ECEBE4]">image</span> or{' '}
            <span className="text-[#ECEBE4]">PDF</span> anywhere to open its tool directly
          </span>
        </div>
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
