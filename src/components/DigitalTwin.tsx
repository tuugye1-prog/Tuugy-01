import { useRef, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Text } from '@react-three/drei';
import * as THREE from 'three';

/* ═══════════════════════════════════════════════════════════════
   INDUSTRIAL PIPE WITH CONTINUOUS WATER FLOW
   ═══════════════════════════════════════════════════════════════ */
function IndustrialPipe({ points, flowActive = true, flowSpeed = 0.8 }: {
  points: [number, number, number][];
  flowActive?: boolean;
  flowSpeed?: number;
}) {
  const curve = useMemo(() => new THREE.CatmullRomCurve3(
    points.map((p) => new THREE.Vector3(...p))
  ), [points]);

  const materialRef = useRef<THREE.ShaderMaterial>(null);

  const pipeGeometry = useMemo(() => {
    return new THREE.TubeGeometry(curve, 64, 0.12, 16, false);
  }, [curve]);

  const shaderData = useMemo(() => ({
    uniforms: {
      uTime: { value: 0 },
      uFlowSpeed: { value: flowSpeed },
      uColor: { value: new THREE.Color('#00a8e8') },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uFlowSpeed;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying vec3 vNormal;

      void main() {
        float fresnel = pow(1.0 - abs(dot(vNormal, vec3(0.0, 0.0, 1.0))), 2.0);
        float flow = sin((vUv.x * 20.0) - (uTime * uFlowSpeed * 5.0)) * 0.5 + 0.5;
        float flow2 = sin((vUv.x * 35.0) - (uTime * uFlowSpeed * 8.0) + 1.5) * 0.3 + 0.7;
        vec3 waterColor = uColor * (flow * flow2);
        waterColor += vec3(0.1, 0.3, 0.5) * fresnel;
        float alpha = 0.25 + (flow * 0.15) + (fresnel * 0.2);
        gl_FragColor = vec4(waterColor, alpha);
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  }), [flowSpeed]);

  useFrame((state) => {
    if (materialRef.current && flowActive) {
      materialRef.current.uniforms.uTime.value = state.clock.elapsedTime;
    }
  });

  return (
    <mesh geometry={pipeGeometry}>
      <shaderMaterial ref={materialRef} attach="material" {...shaderData} />
    </mesh>
  );
}

/* ═══════════════════════════════════════════════════════════════
   PIPE FLANGE CONNECTORS
   ═══════════════════════════════════════════════════════════════ */
function PipeFlange({ position, rotation = [0, 0, 0] as [number, number, number] }: {
  position: [number, number, number];
  rotation?: [number, number, number];
}) {
  return (
    <group position={position} rotation={rotation}>
      <mesh>
        <cylinderGeometry args={[0.22, 0.22, 0.08, 16]} />
        <meshStandardMaterial color="#5a6b7c" metalness={0.9} roughness={0.3} />
      </mesh>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <mesh key={i} position={[Math.cos((i / 6) * Math.PI * 2) * 0.18, 0.05, Math.sin((i / 6) * Math.PI * 2) * 0.18]}>
          <cylinderGeometry args={[0.015, 0.015, 0.04, 6]} />
          <meshStandardMaterial color="#8a9aac" metalness={0.95} roughness={0.2} />
        </mesh>
      ))}
    </group>
  );
}

/* ═══════════════════════════════════════════════════════════════
   MECHANICAL SCREEN SC-101
   ═══════════════════════════════════════════════════════════════ */
function MechanicalScreen({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh>
        <boxGeometry args={[1.6, 1.8, 0.15]} />
        <meshStandardMaterial color="#4a5568" metalness={0.8} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0, 0.02]}>
        <planeGeometry args={[1.4, 1.6, 14, 16]} />
        <meshStandardMaterial color="#718096" wireframe metalness={0.6} roughness={0.4} />
      </mesh>
      <mesh position={[-0.6, -1.0, -0.2]} rotation={[0.3, 0, 0]}>
        <cylinderGeometry args={[0.04, 0.04, 1.2, 8]} />
        <meshStandardMaterial color="#4a5568" metalness={0.7} roughness={0.4} />
      </mesh>
      <mesh position={[0.6, -1.0, -0.2]} rotation={[0.3, 0, 0]}>
        <cylinderGeometry args={[0.04, 0.04, 1.2, 8]} />
        <meshStandardMaterial color="#4a5568" metalness={0.7} roughness={0.4} />
      </mesh>
      <mesh position={[-1.2, 0.3, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.12, 0.12, 0.8, 16]} />
        <meshStandardMaterial color="#5a6b7c" metalness={0.85} roughness={0.25} />
      </mesh>
      <Text position={[0, 1.2, 0.2]} fontSize={0.24} color="#e2e8f0" anchorX="center">SC-101</Text>
      <Text position={[0, -1.4, 0]} fontSize={0.14} color="#94a3b8" anchorX="center">2mm Mesh Screen</Text>
    </group>
  );
}

/* ═══════════════════════════════════════════════════════════════
   EQUALIZATION TANK TK-101
   ═══════════════════════════════════════════════════════════════ */
function EqualizationTank({ position, capacity, current, label }: {
  position: [number, number, number];
  capacity: number;
  current: number;
  label: string;
}) {
  const height = Math.max(1.4, capacity / 4.5);
  const radius = Math.max(0.7, Math.sqrt(capacity / 8));
  const fluidHeight = Math.min(height * 0.88, Math.max(0.1, (current / Math.max(capacity, 0.1)) * height * 0.88));
  const fluidRatio = current / Math.max(capacity, 0.1);

  return (
    <group position={position}>
      <mesh position={[0, -height / 2 - 0.05, 0]}>
        <cylinderGeometry args={[radius + 0.15, radius + 0.2, 0.15, 32]} />
        <meshStandardMaterial color="#6b7280" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0, 0]} castShadow>
        <cylinderGeometry args={[radius, radius, height, 32]} />
        <meshPhysicalMaterial
          color="#e8e4dc"
          transmission={0.85}
          opacity={1}
          roughness={0.15}
          thickness={2.0}
          ior={1.4}
          transparent
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh position={[0, -height / 2 + fluidHeight / 2 + 0.03, 0]}>
        <cylinderGeometry args={[radius * 0.88, radius * 0.88, fluidHeight, 32]} />
        <meshStandardMaterial 
          color={fluidRatio > 0.9 ? '#ef4444' : fluidRatio > 0.7 ? '#f59e0b' : '#0ea5e9'} 
          transparent 
          opacity={0.8} 
        />
      </mesh>
      <mesh position={[radius + 0.02, 0, 0]}>
        <boxGeometry args={[0.04, height * 0.9, 0.15]} />
        <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.5} />
      </mesh>
      <mesh position={[radius + 0.04, -height / 2 + fluidHeight, 0]}>
        <boxGeometry args={[0.08, 0.06, 0.2]} />
        <meshStandardMaterial color="#fbbf24" emissive="#fbbf24" emissiveIntensity={0.8} />
      </mesh>
      <mesh position={[0, height / 2 + 0.02, 0]}>
        <torusGeometry args={[radius, 0.06, 8, 32]} />
        <meshStandardMaterial color="#4a5568" metalness={0.8} roughness={0.3} />
      </mesh>
      <mesh position={[-radius - 0.15, height / 3, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.1, 0.1, 0.4, 16]} />
        <meshStandardMaterial color="#5a6b7c" metalness={0.85} roughness={0.25} />
      </mesh>
      <mesh position={[radius + 0.15, -height / 3, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.1, 0.1, 0.4, 16]} />
        <meshStandardMaterial color="#5a6b7c" metalness={0.85} roughness={0.25} />
      </mesh>
      <Text position={[0, height / 2 + 0.9, 0]} fontSize={0.26} color="#f8fafc" anchorX="center">{label}</Text>
      <Text position={[0, -height / 2 - 0.7, 0]} fontSize={0.16} color="#94a3b8" anchorX="center">
        {capacity}m&sup3; / {current.toFixed(1)}m&sup3;
      </Text>
    </group>
  );
}

/* ═══════════════════════════════════════════════════════════════
   PRESSURE SAND FILTER F-101
   ═══════════════════════════════════════════════════════════════ */
function PressureSandFilter({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh castShadow>
        <cylinderGeometry args={[0.85, 0.85, 2.6, 32]} />
        <meshStandardMaterial color="#4a5568" metalness={0.9} roughness={0.15} />
      </mesh>
      <mesh position={[0, 1.3, 0]}>
        <sphereGeometry args={[0.85, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#4a5568" metalness={0.9} roughness={0.15} />
      </mesh>
      <mesh position={[0, -1.3, 0]} rotation={[Math.PI, 0, 0]}>
        <sphereGeometry args={[0.85, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#4a5568" metalness={0.9} roughness={0.15} />
      </mesh>
      <mesh position={[0.88, 0.8, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.18, 0.18, 0.12, 16]} />
        <meshStandardMaterial color="#5a6b7c" metalness={0.85} roughness={0.2} />
      </mesh>
      <mesh position={[0.88, -0.5, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.18, 0.18, 0.12, 16]} />
        <meshStandardMaterial color="#5a6b7c" metalness={0.85} roughness={0.2} />
      </mesh>
      <mesh position={[0, -1.6, 0]}>
        <cylinderGeometry args={[0.5, 0.7, 0.5, 16]} />
        <meshStandardMaterial color="#4a5568" metalness={0.8} roughness={0.3} />
      </mesh>
      <mesh position={[-1.0, 0.9, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.1, 0.1, 0.5, 16]} />
        <meshStandardMaterial color="#5a6b7c" metalness={0.85} roughness={0.25} />
      </mesh>
      <mesh position={[1.0, -0.9, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.1, 0.1, 0.5, 16]} />
        <meshStandardMaterial color="#5a6b7c" metalness={0.85} roughness={0.25} />
      </mesh>
      <mesh position={[0.9, 1.1, 0.3]}>
        <cylinderGeometry args={[0.12, 0.12, 0.08, 16]} />
        <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.4} />
      </mesh>
      <mesh position={[0.9, 1.2, 0.3]}>
        <cylinderGeometry args={[0.06, 0.06, 0.15, 16]} />
        <meshStandardMaterial color="#f8fafc" metalness={0.5} roughness={0.3} />
      </mesh>
      <Text position={[0, 2.0, 0]} fontSize={0.24} color="#e2e8f0" anchorX="center">F-101</Text>
      <Text position={[0, -2.3, 0]} fontSize={0.14} color="#94a3b8" anchorX="center">Pressure Sand Filter</Text>
    </group>
  );
}

/* ═══════════════════════════════════════════════════════════════
   UV REACTOR UV-101
   ═══════════════════════════════════════════════════════════════ */
function UVReactor({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.6, 0.6, 2.4, 32]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.95} roughness={0.1} />
      </mesh>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.35, 0.35, 2.0, 32]} />
        <meshStandardMaterial 
          color="#00ffff" 
          emissive="#00ffff" 
          emissiveIntensity={6} 
          transparent 
          opacity={0.6}
          toneMapped={false}
        />
      </mesh>
      <mesh rotation={[0, 0, Math.PI / 2]} position={[0, 0, 0]}>
        <cylinderGeometry args={[0.05, 0.05, 1.8, 8]} />
        <meshStandardMaterial color="#ffffff" emissive="#ccffff" emissiveIntensity={8} />
      </mesh>
      <mesh position={[-1.25, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.7, 0.7, 0.15, 32]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.2} />
      </mesh>
      <mesh position={[1.25, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.7, 0.7, 0.15, 32]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.2} />
      </mesh>
      <mesh position={[0, -0.75, 0]}>
        <boxGeometry args={[0.3, 0.25, 0.6]} />
        <meshStandardMaterial color="#4a5568" metalness={0.7} roughness={0.4} />
      </mesh>
      <mesh position={[-0.8, -0.75, 0]}>
        <boxGeometry args={[0.3, 0.25, 0.6]} />
        <meshStandardMaterial color="#4a5568" metalness={0.7} roughness={0.4} />
      </mesh>
      <mesh position={[0.8, -0.75, 0]}>
        <boxGeometry args={[0.3, 0.25, 0.6]} />
        <meshStandardMaterial color="#4a5568" metalness={0.7} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.65, 0.62]}>
        <planeGeometry args={[0.8, 0.2]} />
        <meshStandardMaterial color="#fbbf24" emissive="#fbbf24" emissiveIntensity={0.3} />
      </mesh>
      <pointLight position={[0, -1.5, 0]} color="#00ffff" intensity={25} distance={6} decay={1.5} />
      <pointLight position={[0, 0, 0.5]} color="#00ffff" intensity={15} distance={4} decay={2} />
      <Text position={[0, 1.0, 0]} fontSize={0.24} color="#00ffff" anchorX="center">UV-101</Text>
      <Text position={[0, -1.2, 0]} fontSize={0.14} color="#94a3b8" anchorX="center">UV Disinfection 254nm</Text>
    </group>
  );
}

/* ═══════════════════════════════════════════════════════════════
   TREATED WATER STORAGE TK-102
   ═══════════════════════════════════════════════════════════════ */
function TreatedStorageTank({ position, capacity, current, label }: {
  position: [number, number, number];
  capacity: number;
  current: number;
  label: string;
}) {
  const height = Math.max(1.4, capacity / 4.5);
  const radius = Math.max(0.7, Math.sqrt(capacity / 8));
  const fluidHeight = Math.min(height * 0.88, Math.max(0.1, (current / Math.max(capacity, 0.1)) * height * 0.88));
  const fluidRatio = current / Math.max(capacity, 0.1);

  return (
    <group position={position}>
      <mesh position={[0, -height / 2 - 0.05, 0]}>
        <cylinderGeometry args={[radius + 0.15, radius + 0.2, 0.15, 32]} />
        <meshStandardMaterial color="#6b7280" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0, 0]} castShadow>
        <cylinderGeometry args={[radius, radius, height, 32]} />
        <meshPhysicalMaterial
          color="#dbeafe"
          transmission={0.88}
          opacity={1}
          roughness={0.12}
          thickness={2.0}
          ior={1.4}
          transparent
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh position={[0, -height / 2 + fluidHeight / 2 + 0.03, 0]}>
        <cylinderGeometry args={[radius * 0.88, radius * 0.88, fluidHeight, 32]} />
        <meshStandardMaterial 
          color={fluidRatio > 0.9 ? '#22d3ee' : '#0ea5e9'} 
          transparent 
          opacity={0.85} 
        />
      </mesh>
      <mesh position={[radius + 0.02, 0, 0]}>
        <boxGeometry args={[0.04, height * 0.9, 0.15]} />
        <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.5} />
      </mesh>
      <mesh position={[radius + 0.04, -height / 2 + fluidHeight, 0]}>
        <boxGeometry args={[0.08, 0.06, 0.2]} />
        <meshStandardMaterial color="#fbbf24" emissive="#fbbf24" emissiveIntensity={0.8} />
      </mesh>
      <mesh position={[0, height / 2 + 0.02, 0]}>
        <torusGeometry args={[radius, 0.06, 8, 32]} />
        <meshStandardMaterial color="#4a5568" metalness={0.8} roughness={0.3} />
      </mesh>
      <mesh position={[-radius - 0.15, 0.3, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.1, 0.1, 0.4, 16]} />
        <meshStandardMaterial color="#5a6b7c" metalness={0.85} roughness={0.25} />
      </mesh>
      <mesh position={[radius + 0.2, -0.5, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.1, 0.1, 0.5, 16]} />
        <meshStandardMaterial color="#5a6b7c" metalness={0.85} roughness={0.25} />
      </mesh>
      <Text position={[0, height / 2 + 0.9, 0]} fontSize={0.26} color="#f8fafc" anchorX="center">{label}</Text>
      <Text position={[0, -height / 2 - 0.7, 0]} fontSize={0.16} color="#94a3b8" anchorX="center">
        {capacity}m&sup3; / {current.toFixed(1)}m&sup3;
      </Text>
    </group>
  );
}

/* ═══════════════════════════════════════════════════════════════
   LEVEL TRANSMITTER (ISA standard)
   ═══════════════════════════════════════════════════════════════ */
function LevelTransmitter({ position, label, tag }: {
  position: [number, number, number];
  label: string;
  tag: string;
}) {
  return (
    <group position={position}>
      <mesh>
        <circleGeometry args={[0.25, 32]} />
        <meshStandardMaterial color="#f8fafc" />
      </mesh>
      <mesh position={[0, 0, 0.01]}>
        <ringGeometry args={[0.22, 0.25, 32]} />
        <meshStandardMaterial color="#1e293b" />
      </mesh>
      <Text position={[0, 0, 0.02]} fontSize={0.12} color="#1e293b" anchorX="center" anchorY="middle">
        {tag}
      </Text>
      <mesh position={[-0.35, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.015, 0.015, 0.5, 8]} />
        <meshStandardMaterial color="#475569" />
      </mesh>
      <Text position={[0.4, 0, 0]} fontSize={0.14} color="#fbbf24" anchorX="left">{label}</Text>
    </group>
  );
}

/* ═══════════════════════════════════════════════════════════════
   INDUSTRIAL BACKGROUND - Building interior
   ═══════════════════════════════════════════════════════════════ */
function IndustrialBackground() {
  return (
    <group>
      {/* Floor - concrete */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.5, 0]} receiveShadow>
        <planeGeometry args={[40, 40]} />
        <meshStandardMaterial color="#334155" roughness={0.95} metalness={0.1} />
      </mesh>

      {/* Yellow safety lines */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.48, 2]}>
        <planeGeometry args={[30, 0.15]} />
        <meshStandardMaterial color="#fbbf24" roughness={0.8} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[-8, -2.48, 0]}>
        <planeGeometry args={[20, 0.15]} />
        <meshStandardMaterial color="#fbbf24" roughness={0.8} />
      </mesh>

      {/* Back wall */}
      <mesh position={[0, 2, -8]}>
        <planeGeometry args={[40, 12]} />
        <meshStandardMaterial color="#1e293b" roughness={0.9} />
      </mesh>

      {/* I-beams */}
      {[-12, -6, 0, 6, 12].map((x, i) => (
        <group key={i} position={[x, 2, -7.9]}>
          <mesh>
            <boxGeometry args={[0.3, 10, 0.2]} />
            <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.4} />
          </mesh>
          <mesh position={[0, 3, 0.15]}>
            <boxGeometry args={[3, 0.25, 0.15]} />
            <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.4} />
          </mesh>
        </group>
      ))}

      {/* Ceiling pipes */}
      {[-10, -5, 0, 5, 10].map((x, i) => (
        <mesh key={i} position={[x, 6, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.15 + (i % 2) * 0.1, 0.15 + (i % 2) * 0.1, 16, 16]} />
          <meshStandardMaterial color="#5a6b7c" metalness={0.8} roughness={0.3} />
        </mesh>
      ))}

      {/* Support columns */}
      {[-10, 10].map((x, i) => (
        <mesh key={i} position={[x, 2, -5]}>
          <boxGeometry args={[0.5, 10, 0.5]} />
          <meshStandardMaterial color="#4a5568" metalness={0.6} roughness={0.5} />
        </mesh>
      ))}

      {/* Background pump skid */}
      <group position={[-12, -1.5, -4]}>
        <mesh>
          <boxGeometry args={[1.5, 1.2, 1]} />
          <meshStandardMaterial color="#4a5568" metalness={0.7} roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.8, 0]}>
          <cylinderGeometry args={[0.3, 0.3, 0.6, 16]} />
          <meshStandardMaterial color="#5a6b7c" metalness={0.8} roughness={0.3} />
        </mesh>
      </group>

      {/* Electrical panel */}
      <group position={[12, 0, -7]}>
        <mesh>
          <boxGeometry args={[1.2, 2, 0.3]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.5} metalness={0.3} />
        </mesh>
        <mesh position={[0, 0, 0.16]}>
          <planeGeometry args={[1.0, 1.8]} />
          <meshStandardMaterial color="#1e293b" roughness={0.6} />
        </mesh>
      </group>

      {/* Ambient lights */}
      <pointLight position={[0, 8, 0]} color="#fef3c7" intensity={0.3} distance={20} />
      <pointLight position={[-8, 5, -5]} color="#dbeafe" intensity={0.2} distance={15} />
    </group>
  );
}

/* ═══════════════════════════════════════════════════════════════
   MAIN SCENE
   ═══════════════════════════════════════════════════════════════ */
function Scene({ currentEQ, maxEQ, currentTR, maxTR, isRunning }: {
  currentEQ: number; maxEQ: number; currentTR: number; maxTR: number; isRunning: boolean;
}) {
  const pipePath1: [number, number, number][] = [[-7.5, 0.3, 0], [-6.2, 0.5, 0], [-5.5, 0.3, 0]];
  const pipePath2: [number, number, number][] = [[-2.5, 0.3, 0], [-1.5, 0.5, 0], [-0.9, 0.3, 0]];
  const pipePath3: [number, number, number][] = [[0.9, -1.0, 0], [2.0, -1.3, 0], [3.0, -1.0, 0]];
  const pipePath4: [number, number, number][] = [[5.0, 0.3, 0], [6.2, 0.5, 0], [7.1, 0.3, 0]];
  const pipePath5: [number, number, number][] = [[9.0, 0.3, 0], [10.5, 0.3, 0], [11.5, 0.3, 0]];

  return (
    <>
      <ambientLight intensity={0.4} />
      <directionalLight position={[10, 15, 8]} intensity={1.0} castShadow color="#f8fafc" />
      <directionalLight position={[-5, 8, -5]} intensity={0.3} color="#cbd5e1" />
      <directionalLight position={[0, 5, 10]} intensity={0.2} color="#e2e8f0" />

      <IndustrialBackground />

      <MechanicalScreen position={[-8, -0.5, 0]} />

      <EqualizationTank 
        position={[-4, -0.3, 0]} 
        capacity={maxEQ} 
        current={currentEQ} 
        label="TK-101" 
      />

      <PressureSandFilter position={[0, -0.3, 0]} />

      <UVReactor position={[4, -0.3, 0]} />

      <TreatedStorageTank 
        position={[8, -0.3, 0]} 
        capacity={maxTR} 
        current={currentTR} 
        label="TK-102" 
      />

      <LevelTransmitter position={[-3.0, 1.5, 0.8]} label="LT-101" tag="LT" />
      <LevelTransmitter position={[9.0, 1.5, 0.8]} label="LT-102" tag="LT" />

      <IndustrialPipe points={pipePath1} flowActive={isRunning} flowSpeed={0.6} />
      <IndustrialPipe points={pipePath2} flowActive={isRunning} flowSpeed={0.6} />
      <IndustrialPipe points={pipePath3} flowActive={isRunning} flowSpeed={0.5} />
      <IndustrialPipe points={pipePath4} flowActive={isRunning} flowSpeed={0.5} />
      <IndustrialPipe points={pipePath5} flowActive={isRunning} flowSpeed={0.4} />

      <PipeFlange position={[-5.5, 0.3, 0]} />
      <PipeFlange position={[-2.5, 0.3, 0]} />
      <PipeFlange position={[-0.9, 0.3, 0]} />
      <PipeFlange position={[0.9, -1.0, 0]} rotation={[Math.PI / 2, 0, 0]} />
      <PipeFlange position={[3.0, -1.0, 0]} rotation={[Math.PI / 2, 0, 0]} />
      <PipeFlange position={[5.0, 0.3, 0]} />
      <PipeFlange position={[7.1, 0.3, 0]} />
      <PipeFlange position={[9.0, 0.3, 0]} />

      <Text position={[-6.8, -0.8, 0]} fontSize={0.18} color="#64748b" anchorX="center">
        &rarr; P-101 &rarr;
      </Text>
      <Text position={[-1.8, -0.8, 0]} fontSize={0.18} color="#64748b" anchorX="center">
        &rarr; P-102 &rarr;
      </Text>
      <Text position={[1.8, -1.6, 0]} fontSize={0.18} color="#64748b" anchorX="center">
        &rarr; P-103 &rarr;
      </Text>
      <Text position={[6.2, -0.8, 0]} fontSize={0.18} color="#64748b" anchorX="center">
        &rarr; P-104 &rarr;
      </Text>
    </>
  );
}

/* ═══════════════════════════════════════════════════════════════
   EXPORTED CANVAS
   ═══════════════════════════════════════════════════════════════ */
export default function DigitalTwin({ currentEQ, maxEQ, currentTR, maxTR, isRunning }: {
  currentEQ: number; maxEQ: number; currentTR: number; maxTR: number; isRunning: boolean;
}) {
  return (
    <div className="w-full h-[500px] rounded-xl overflow-hidden border border-slate-700 shadow-2xl">
      <Canvas 
        shadows 
        camera={{ position: [2, 5, 20], fov: 40 }} 
        gl={{ alpha: false, antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}
      >
        <Scene 
          currentEQ={currentEQ} 
          maxEQ={maxEQ} 
          currentTR={currentTR} 
          maxTR={maxTR} 
          isRunning={isRunning} 
        />
        <OrbitControls 
          enablePan={true} 
          enableZoom={true} 
          minDistance={10} 
          maxDistance={35}
          maxPolarAngle={Math.PI / 2.1}
          target={[2, 0, 0]}
        />
      </Canvas>
    </div>
  );
}