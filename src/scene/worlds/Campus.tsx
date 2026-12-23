import { memo, type ComponentType } from 'react'
import { projects } from '@/data/projects'
import type { ProjectKind } from '@/data/types'
import { models } from '@/data/models'
import { city } from '@/data/city'
import Tower from '../objects/Tower'
import Residential from '../objects/Residential'
import Commercial from '../objects/Commercial'
import ConstructionSite from '../objects/ConstructionSite'
import Pavilion from '../objects/Pavilion'
import TowerConstruction from '../objects/TowerConstruction'
import Lobby from '../objects/Lobby'
import Residences from '../objects/Residences'
import LevelPicker from '../objects/LevelPicker'
import { Block, materials } from '../objects/shared'

const byKind: Record<ProjectKind, ComponentType<{ shadows: boolean }>> = {
  tower: Tower,
  residential: Residential,
  commercial: Commercial,
  construction: ConstructionSite,
  headquarters: Pavilion,
}

/** VistaGreen's own projects, each on its city block, at real scale. */
function Campus({ shadows }: { shadows: boolean }) {
  return (
    <group>
      {projects.map((p) => {
        const Building = byKind[p.kind]
        const placeholder = <Building shadows={shadows} />
        return (
          <group key={p.id} position={p.position as [number, number, number]} rotation={[0, p.rotationY, 0]}>
            {p.kind === 'tower' ? (
              <>
                {/* Turned 180° so the crane works from the back, out of the intro camera's path. */}
                <group rotation={[0, Math.PI, 0]}>
                  <TowerConstruction url={models.towerBuild} shadows={shadows} fallback={placeholder} />
                </group>
                <Lobby />
                <LevelPicker />
                <Residences />
              </>
            ) : (
              <group position={[0, city.curb, 0]}>{placeholder}</group>
            )}
          </group>
        )
      })}

      {/* Partners gateway on the plaza north of the tower */}
      <group position={[0, city.curb, 180]}>
        <Block size={[1.4, 20, 1.4]} at={[-13, 0, 0]} material={materials.brass} shadows={shadows} />
        <Block size={[1.4, 20, 1.4]} at={[13, 0, 0]} material={materials.brass} shadows={shadows} />
        <Block size={[27.4, 1.4, 1.4]} at={[0, 20, 0]} material={materials.brass} shadows={shadows} />
        <Block size={[34, 0.2, 10]} at={[0, 0, 22]} material={materials.water} shadows={false} />
      </group>
    </group>
  )
}

export default memo(Campus)
