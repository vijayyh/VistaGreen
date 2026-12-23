import { Component, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Html, useGLTF, useTexture } from '@react-three/drei'
import { BoxGeometry, Color, CustomBlending, FrontSide, OneFactor, OneMinusSrcAlphaFactor, Mesh, MeshStandardMaterial, PMREMGenerator, Scene, ShaderChunk, SRGBColorSpace, Vector3, WebGLRenderTarget, type Group, type Object3D, type Texture } from 'three'
import { dracoPath, models } from '@/data/models'
import { getRoom, homeIds, homeTurn, levelBase, residences, roomAt, rooms, toLocal, toWorld, type HomeId } from '@/data/residences'
import { walkTo } from '@/state/transitions'
import { useStore } from '@/state/useStore'
import { transient } from '@/state/transient'
import { palette } from '../palette'
import { drawOnce, nextFrame, prepareShaders } from '../warmUp'
import VanityMirror from './VanityMirror'
import { timeUniforms } from '../timeOfDay'

/** LIGHT_RANGE in blender/build_apartment.py: the bake stores 0…3 in 8 bits. */
const LIGHT_RANGE = 3
const REFLECTION_SIZE = 256
const EXPOSURE = 1.1
/** The homes next door stay visible in the floor view, but step back. */
const NEIGHBOUR = 0.34

/** How far the camera opens up in the rooms without windows, as an eye would. */
const eye = { value: 1 }
const dim: Record<string, number> = { ensuite: 1.45, 'shower-room': 1.45, hall: 1.12 }

/** The box a room's reflections are projected onto (world space), updated on entering a room. */
const reflection = { uBoxMin: { value: new Vector3() }, uBoxMax: { value: new Vector3() }, uBoxPos: { value: new Vector3() } }

const boxReflections = ShaderChunk.envmap_physical_pars_fragment.replace(
  'reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );',
  /* glsl */ `reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
  {
    vec3 at = cameraPosition + transformDirectionByInverseViewMatrix(-vViewPosition, viewMatrix) * length(vViewPosition);
    vec3 far3 = max((uBoxMax - at) / reflectVec, (uBoxMin - at) / reflectVec);
    float hit = min(min(far3.x, far3.y), far3.z);
    if (hit > 0.0) reflectVec = normalize(at + reflectVec * hit - uBoxPos);
  }`,
)

type Part = 'Lower' | 'Upper' | 'Shell' | 'ShellTop' | 'Plants' | 'Glass' | 'Core'

/**
 * Baked-light material: colour × light map, plus a sky sheen on polished surfaces.
 * The live sun and sky are switched off here, they are already in the bake.
 */
function baked(src: MeshStandardMaterial, light: Texture | null, level: number) {
  const m = src.clone()
  // Metals mirror the lit room: brushed and a little darker, so they read as metal and not as a lamp.
  if (src.name === 'VGI_Steel') {
    m.color.set('#8d9192')
    m.roughness = 0.3
  } else if (src.name === 'VGI_Brass') {
    m.color.set('#c9ad7c')
    m.roughness = 0.22
  }
  // Lampshades glow like lit cloth: brightest where they face you, the weave and pleats showing.
  const pale = src.name === 'VGI_Linen' || src.name === 'VGI_White'
  const cloth = ['VGI_Teal', 'VGI_Navy', 'VGI_Gold', 'VGI_Boucle', 'VGI_Linen', 'VGI_Rug'].includes(src.name)
  const lampshade = src.name === 'VGI_Shade'
  for (const t of [m.map, m.normalMap]) if (t) t.anisotropy = 8
  const polished = src.name === 'VGI_Oak' || src.name === 'VGI_Stone'
  if (light) {
    m.lightMap = light
    m.lightMapIntensity = LIGHT_RANGE * Math.PI * EXPOSURE * level
  }
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, reflection)
    shader.uniforms.uNight = timeUniforms.uNight
    shader.uniforms.uEye = eye
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <envmap_physical_pars_fragment>',
      `uniform float uEye;\nuniform float uNight;\nuniform vec3 uBoxMin;\nuniform vec3 uBoxMax;\nuniform vec3 uBoxPos;\n${boxReflections}`,
    )
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_maps>',
      /* glsl */ `
      reflectedLight.directDiffuse = vec3(0.0);
      reflectedLight.directSpecular = vec3(0.0);
      irradiance = vec3(${light ? '0.0' : (1.25 * level).toFixed(2)});
      #include <lights_fragment_maps>
      // Exposed for the furniture, not the corners: shadows stay, sun patches and lamps roll off before pale walls turn blank.
      {
        float lum = dot(irradiance, vec3(0.2126, 0.7152, 0.0722)) + 1e-4;${pale ? '\n        // Hems and piping are finer than the light map, which can miss them: pale cloth never drops to black.\n        float least = 0.3;\n        if (lum < least) { irradiance = mix(vec3(least), irradiance * least / lum, 0.3); lum = least; }' : ''}
        float open = 2.0 * uEye * pow(lum, 0.96);
        // White balance: the lamps stay warm without turning pale walls yellow.
        irradiance = mix(vec3(1.0), irradiance / lum, 0.38) * open;
        irradiance /= 1.0 + irradiance * 0.2;
      }
      // After dark the sun patches sink into the level of the lamps, and everything turns warmer.
      irradiance = mix(irradiance, irradiance / (1.0 + irradiance * 0.55) * vec3(1.12, 1.05, 0.96), uNight);${src.name === 'VGI_Curtain' ? '\n      irradiance = mix(irradiance, vec3(1.75, 1.7, 1.6) * mix(1.0, 0.6, uNight), 0.75); // folds are finer than the light map' : ''}${src.name === 'VGI_Trim' ? `
      {
        // Skirting boards are thinner than a light-map pixel: keep their brightness, in the colour of the room.
        vec3 at = cameraPosition + transformDirectionByInverseViewMatrix(-vViewPosition, viewMatrix) * length(vViewPosition);
        if (at.y - uBoxMin.y < 0.075) irradiance = mix(vec3(1.0, 0.96, 0.9), vec3(1.0, 0.85, 0.68), uNight) * min(dot(irradiance, vec3(0.3, 0.5, 0.2)), 0.62);
      }` : ''}
      iblIrradiance = vec3(0.0);
      // Weave, grain and joints catch the light (the bake only knows flat surfaces).
      vec3 lean = normalize((viewMatrix * vec4(0.45, 0.75, 0.48, 0.0)).xyz);
      irradiance *= clamp(1.0 + dot(normal - nonPerturbedNormal, lean) * ${cloth ? '2.4' : '1.3'}, 0.35, 1.7);
      // Lamps are far brighter than the room: held back in the reflections, or they lay a haze over dark fabrics and make brass glow.
      radiance /= 1.0 + max(radiance.r, max(radiance.g, radiance.b)) * 0.55;
      ${polished ? 'radiance *= 0.12; // the floor has a true reflection laid over it (VanityMirror.tsx)' : 'radiance *= mix(mix(clamp(0.3 + dot(irradiance, vec3(0.333)) * 0.15, 0.0, 0.7), 0.12, smoothstep(0.45, 0.65, roughnessFactor)), 1.0, metalnessFactor);'}`,
    )
    if (lampshade)
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
        {
          float facing = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
          float weave = dot(diffuseColor.rgb, vec3(0.333)) * 1.25;
          totalEmissiveRadiance = vec3(1.0, 0.8, 0.56) * weave * weave * (0.35 + 0.85 * facing * facing);
        }`,
      )
    if (cloth)
      // Fine fibres catch the light at the edges of a cushion.
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        /* glsl */ `{
          float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
          outgoingLight += (diffuseColor.rgb * 0.7 + 0.05) * irradiance * rim * 0.3;
        }
        #include <opaque_fragment>`,
      )
  }
  m.customProgramCacheKey = () => `vg-baked-v17-${pale}-${cloth}-${lampshade}-${polished}-${light ? 'map' : level}-${src.name === 'VGI_Curtain' || src.name === 'VGI_Trim' ? src.name : ''}`
  return m
}

/**
 * Window glass seen from inside: clear, with the lit room mirrored in it. Faint by day,
 * strong after dark, when the glass outshines the city behind it.
 */
function innerGlass(src: MeshStandardMaterial) {
  const m = src.clone()
  m.color.set('#dfecea')
  m.roughness = 0.02
  m.metalness = 0
  m.side = FrontSide
  m.transparent = true
  m.depthWrite = false
  m.envMapIntensity = 1
  m.blending = CustomBlending
  m.blendSrc = OneFactor
  m.blendDst = OneMinusSrcAlphaFactor
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, reflection)
    shader.uniforms.uNight = timeUniforms.uNight
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <envmap_physical_pars_fragment>', `uniform float uNight;\nuniform vec3 uBoxMin;\nuniform vec3 uBoxMax;\nuniform vec3 uBoxPos;\n${boxReflections}`)
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `
        {
          vec3 eye = normalize(vViewPosition);
          float f = 0.06 + 0.8 * pow(1.0 - abs(dot(eye, normal)), 5.0);
          #ifdef USE_ENVMAP
            vec3 room = min(getIBLRadiance(eye, faceforward(normal, -eye, normal), 0.03), vec3(1.4));
          #else
            vec3 room = vec3(0.0);
          #endif
          gl_FragColor = vec4(room * f * mix(0.4, 0.8, uNight), clamp(0.03 + f * 0.6, 0.0, 0.8));
        }`,
      )
  }
  m.customProgramCacheKey = () => 'vg-inner-glass-v4'
  return m
}

const block = new BoxGeometry(1, 1, 1)
const seam = new MeshStandardMaterial({ color: '#16181a', roughness: 0.6, envMapIntensity: 0.2 })
const handle = new MeshStandardMaterial({ color: '#3a3b3a', roughness: 0.4, metalness: 0.6, envMapIntensity: 0.5 })

/** Joint and handles on the steel fridge front (home-local metres; the front itself is in the model). */
function FridgeDoors() {
  return (
    <group position={[-6.99, 0, 5.52]}>
      <mesh geometry={block} material={seam} position={[0, 0.82, -0.004]} scale={[0.74, 0.008, 0.016]} />
      <mesh geometry={block} material={handle} position={[0.29, 1.32, 0.03]} scale={[0.018, 0.7, 0.022]} />
      <mesh geometry={block} material={handle} position={[0.29, 0.58, 0.03]} scale={[0.018, 0.32, 0.022]} />
    </group>
  )
}

function Home({ parts, id, active, level }: { parts: Record<Part, Object3D>; id: HomeId; active: boolean; level: number }) {
  const root = useRef<Group>(null)
  const top = useRef<Group>(null)
  const caps = useMemo(() => {
    const found: Mesh[] = []
    let wall: MeshStandardMaterial | null = null
    parts.Lower.traverse((o) => {
      if (!(o instanceof Mesh)) return
      const name = (o.material as MeshStandardMaterial).name
      if (name === 'VGI_Cap') found.push(o)
      else if (name === 'VGI_Wall') wall = o.material as MeshStandardMaterial
    })
    return found.map((mesh) => ({ mesh, cut: mesh.material as MeshStandardMaterial, wall: wall ?? (mesh.material as MeshStandardMaterial) }))
  }, [parts])

  useFrame(({ camera }) => {
    const indoors = camera.position.y < levelBase(level) + residences.ceiling
    // Ceiling and upper facade: there while the storey is still closed, gone in the floor view, back once inside.
    const covered = transient.lift < 0.18 || (indoors && active)
    if (top.current) top.current.visible = covered
    // The dark cut line on the walls belongs to the floor view only.
    // Indoors the same sliver is plain wall, which closes the seam.
    for (const c of caps) c.mesh.material = covered ? c.wall : c.cut
    if (root.current) root.current.visible = active || !indoors || transient.lift < 0.18
  })

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    const s = useStore.getState()
    if (e.delta > 6 || (s.mode !== 'FLOOR' && s.mode !== 'ROOM')) return
    e.stopPropagation()
    if (s.mode === 'FLOOR') {
      if (!active) return s.viewFloor(level, id)
      const [x, z] = toLocal(id, e.point.x, e.point.z)
      s.enterRoom(roomAt(x, z).id)
      return
    }
    const onFloor = (e.face?.normal.y ?? 0) > 0.9 && e.point.y < levelBase(level) + 0.12
    if (onFloor) walkTo(e.point)
  }

  return (
    <group ref={root} rotation={[0, homeTurn(id), 0]}>
      <primitive object={parts.Lower} onClick={onClick} />
      <primitive object={parts.Shell} />
      <primitive object={parts.Plants} />
      {active && <VanityMirror />}
      {active && <FridgeDoors />}
      <group ref={top}>
        <primitive object={parts.ShellTop} />
        <primitive object={parts.Glass} />
        {/* A hair lower, so no light shows through the join at the cut. */}
        {active && <primitive object={parts.Upper} position={[0, -0.0015, 0]} />}
      </group>
    </group>
  )
}

/** Numbered room markers over the opened floor. */
function RoomMarkers({ home }: { home: HomeId }) {
  const show = useStore((s) => s.mode === 'FLOOR')
  if (!show) return null
  return (
    <group rotation={[0, homeTurn(home), 0]}>
      {rooms.map((r, i) => (
        <Html key={r.id} position={[r.marker[0], 1.3, r.marker[1]]} center zIndexRange={[5, 0]}>
          <button type="button" tabIndex={-1} className="room-dot group" onClick={() => useStore.getState().enterRoom(r.id)}>
            <span className="room-dot-num">{i + 1}</span>
            <span className="room-dot-name">{r.name}</span>
          </button>
        </Html>
      ))}
    </group>
  )
}

function Interior() {
  const { scene } = useGLTF(models.apartment, dracoPath)
  const light = useTexture(models.apartmentLight)
  const level = useStore((s) => s.level)
  const home = useStore((s) => s.home)

  const kits = useMemo(() => {
    light.flipY = false
    light.channel = 1
    light.colorSpace = SRGBColorSpace
    light.anisotropy = 4
    light.needsUpdate = true
    const glass: Record<string, MeshStandardMaterial> = {}
    const make = (brightness: number) => {
      const cache = new Map<string, MeshStandardMaterial>()
      const dress = (name: Part) => {
        const o = scene.getObjectByName(name)!.clone(true)
        const live = name === 'Shell' || name === 'ShellTop' || name === 'Glass'
        o.traverse((c) => {
          if (!(c instanceof Mesh)) return
          const src = c.material as MeshStandardMaterial
          c.castShadow = false
          c.receiveShadow = name === 'Shell' || name === 'ShellTop'
          if (live) {
            if (name === 'Glass') {
              c.material = brightness === 1 ? (glass[src.name] ??= innerGlass(src)) : src
              src.depthWrite = false
              c.renderOrder = 2
            }
            return
          }
          const upper = name === 'Upper'
          const key = `${src.name}|${name === 'Plants'}|${upper}`
          let m = cache.get(key)
          if (!m) {
            cache.set(key, (m = baked(src, name === 'Plants' ? null : light, brightness)))
            // Upper and lower walls overlap by a hair: the lower one always wins, so the join never flickers.
            m.polygonOffset = upper
            m.polygonOffsetFactor = 1
            m.polygonOffsetUnits = 4
          }
          c.material = m
        })
        return o
      }
      return () =>
        Object.fromEntries((['Lower', 'Upper', 'Shell', 'ShellTop', 'Plants', 'Glass', 'Core'] as const).map((n) => [n, dress(n)])) as Record<Part, Object3D>
    }
    const bright = make(1)
    const quiet = make(NEIGHBOUR)
    return Object.fromEntries(homeIds.map((h) => [h, { bright: bright(), quiet: quiet() }])) as Record<HomeId, Record<'bright' | 'quiet', Record<Part, Object3D>>>
  }, [scene, light])

  const root = useRef<Group>(null)
  const reflect = useRef<WebGLRenderTarget | null>(null)
  const roomId = useStore((s) => s.roomId)
  // Follows the switch once dusk has finished falling, so reflections match the new light.
  const time = useStore((s) => s.time)
  const [settled, setSettled] = useState(time)
  useEffect(() => {
    const id = window.setTimeout(() => setSettled(time), 3200)
    return () => window.clearTimeout(id)
  }, [time])
  const gl = useThree((s) => s.gl)
  const scene3d = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)

  useFrame((_, dt) => {
    const s = useStore.getState()
    const wanted = (s.level !== null && s.roomId && dim[s.roomId]) || 1
    eye.value += (wanted - eye.value) * Math.min(1, dt * 2.5)
  })

  const pictured = useRef('')
  const show = (next: WebGLRenderTarget) => {
    for (const h of homeIds) for (const kit of [kits[h].bright, kits[h].quiet]) applyReflection(kit, next)
    reflect.current?.dispose()
    reflect.current = next
  }

  // Shaders and textures are prepared while the visitor is still choosing a floor.
  useLayoutEffect(() => {
    let alive = true
    const g = root.current!
    // One small step per frame, so the view outside keeps moving while the homes are made ready.
    const run = async () => {
      // An empty picture first: the materials then already have their reflective shaders.
      reflect.current = reflectionCamera(gl).fromScene(new Scene(), 0, 0.1, 1, { size: REFLECTION_SIZE })
      for (const h of homeIds) for (const kit of [kits[h].bright, kits[h].quiet]) applyReflection(kit, reflect.current)
      await prepareShaders(gl, g, camera, scene3d)
      // Once more without sun and sky, as the reflection pictures are taken.
      if (alive) await prepareShaders(gl, g, camera)
      const textures = new Set<Texture>([light])
      g.traverse((o) => {
        if (!(o instanceof Mesh)) return
        const m = o.material as MeshStandardMaterial
        for (const t of [m.map, m.normalMap, m.roughnessMap, m.metalnessMap]) if (t) textures.add(t)
      })
      for (const t of textures) {
        if (!alive) return
        gl.initTexture(t)
        await nextFrame()
      }
      if (!alive) return
      const s = useStore.getState()
      show(capture(gl, g, s.home, s.level ?? residences.last, s.roomId ?? 'living'))
      pictured.current = [s.level ?? residences.last, s.home, s.roomId ?? 'living', s.time].join()
      await nextFrame()
      if (!alive) return
      drawOnce(gl, scene3d as Scene, camera, g)
      transient.interiorReady = true
    }
    void run()
    return () => {
      alive = false
      transient.interiorReady = false
    }
  }, [gl, scene3d, camera, light, kits])

  // Take a fresh picture from the middle of each room as the visitor heads there.
  useEffect(() => {
    if (level === null || !root.current || !transient.interiorReady) return
    // Walking into the living room from the floor view: that picture is already there.
    const wanted = [level, home, roomId ?? 'living', settled].join()
    if (wanted === pictured.current) return
    pictured.current = wanted
    show(capture(gl, root.current, home, level, roomId ?? 'living'))
  }, [gl, kits, level, home, roomId, settled])
  useEffect(() => () => reflect.current?.dispose(), [])

  const shown = level ?? residences.last
  return (
    <group ref={root} position={[0, levelBase(shown), 0]} visible={level !== null} userData={{ storey: true }}>
      {homeIds.map((h) => (
        <Home key={h} id={h} level={shown} active={h === home} parts={h === home ? kits[h].bright : kits[h].quiet} />
      ))}
      <primitive object={kits.A.quiet.Core} />
      <RoomMarkers home={home} />
    </group>
  )
}

let camera360: { gl: unknown; pmrem: PMREMGenerator } | null = null
/** One reflection camera for the whole visit: a new one would rebuild its shaders for every room. */
function reflectionCamera(gl: import('three').WebGLRenderer) {
  if (camera360?.gl !== gl) camera360 = { gl, pmrem: new PMREMGenerator(gl) }
  return camera360.pmrem
}

/** Photographs a room from its centre for reflections. Only the interior is drawn, so it is cheap. */
function capture(gl: import('three').WebGLRenderer, group: Group, home: HomeId, level: number, roomId: string) {
  const [x0, z0, x1, z1] = getRoom(roomId)!.bounds
  const open = roomId === 'living' || roomId === 'kitchen'
  // Living and kitchen are one space; other rooms reach a little past their walking area.
  const [ax, az, bx, bz] = open ? [-13.4, 4.8, -5.06, 13.4] : [x0 - 0.4, z0 - 0.4, x1 + 0.4, z1 + 0.4]
  const a = toWorld(level, home, [ax, 0.05, az])
  const b = toWorld(level, home, [bx, residences.ceiling, bz])
  reflection.uBoxMin.value.set(Math.min(a[0], b[0]), a[1], Math.min(a[2], b[2]))
  reflection.uBoxMax.value.set(Math.max(a[0], b[0]), b[1], Math.max(a[2], b[2]))
  const centre = reflection.uBoxPos.value.addVectors(reflection.uBoxMin.value, reflection.uBoxMax.value).multiplyScalar(0.5)
  centre.y = a[1] + 1.5

  // Everything on for the picture: ceiling, lamps, windows. The sky outside is a plain evening tone.
  const hidden: Object3D[] = []
  const mirrors: Object3D[] = []
  group.traverse((o) => {
    if (o.type === 'Reflector') {
      if (o.visible) mirrors.push(o)
      o.visible = false
      return
    }
    if (!o.visible && !(o instanceof Mesh && (o.material as MeshStandardMaterial).name === 'VGI_Cap')) {
      hidden.push(o)
      o.visible = true
    }
  })
  const y = group.position.y
  group.position.y = levelBase(level)
  group.updateMatrixWorld(true)
  const clear = gl.getClearColor(new Color())
  const alpha = gl.getClearAlpha()
  gl.setClearColor(new Color(palette.sky).multiplyScalar(1.1).lerp(new Color(palette.nightHaze), timeUniforms.uNight.value), 1)
  const shadows = gl.shadowMap.needsUpdate
  gl.shadowMap.needsUpdate = false
  const target = reflectionCamera(gl).fromScene(group as never, 0, 0.1, 60, { size: REFLECTION_SIZE, position: centre })
  gl.shadowMap.needsUpdate = shadows
  gl.setClearColor(clear, alpha)
  for (const o of hidden) o.visible = false
  for (const o of mirrors) o.visible = true
  group.position.y = y
  return target
}

function applyReflection(kit: Record<Part, Object3D>, target: WebGLRenderTarget) {
  for (const name of ['Lower', 'Upper', 'Core', 'Plants', 'Glass'] as const)
    kit[name].traverse((o) => {
      if (o instanceof Mesh && (name !== 'Glass' || (o.material as MeshStandardMaterial).blending === CustomBlending)) (o.material as MeshStandardMaterial).envMap = target.texture
    })
}

class Quiet extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: unknown) {
    console.warn('[residences] interior failed to load:', error)
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

/** Furnished homes of Vista One. Downloaded once someone enters the 3D city, ready before they pick a floor. */
export default function Residences() {
  const wanted = useStore((s) => s.level !== null || s.mode === 'EXPLORE' || (s.activeId === residences.projectId && s.mode !== 'SCROLL_INTRO'))
  const [load, setLoad] = useState(false)
  useEffect(() => {
    if (wanted) setLoad(true)
  }, [wanted])
  if (!load) return null
  return (
    <Quiet>
      <Suspense fallback={null}>
        <Interior />
      </Suspense>
    </Quiet>
  )
}
