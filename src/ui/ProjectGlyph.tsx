import type { ProjectKind } from '@/data/types'

/** Elevation line drawings standing in for photography until real images arrive. */
const drawings: Record<ProjectKind, string> = {
  tower:
    'M44 120V108H56V20H60V12H64V20H68V108H80V120 M56 30H68 M56 40H68 M56 50H68 M56 60H68 M56 70H68 M56 80H68 M56 90H68 M56 100H68 M60 20V108 M64 20V108',
  residential:
    'M14 120V64H50V120 M74 120V64H110V120 M14 72H50 M14 80H50 M14 88H50 M14 96H50 M14 104H50 M14 112H50 M74 72H110 M74 80H110 M74 88H110 M74 96H110 M74 104H110 M74 112H110 M50 116H74',
  commercial:
    'M8 120V92H116V120 M6 92H118 M14 92V120 M22 92V120 M30 92V120 M38 92V120 M46 92V120 M54 92V120 M62 92V120 M70 92V120 M78 92V120 M86 92V120 M94 92V120 M102 92V120 M110 92V120 M30 92V86H52V92',
  construction:
    'M34 120V60 M50 120V60 M66 120V60 M82 120V60 M30 108H86 M30 96H86 M30 84H86 M30 72H86 M54 120V48H62V120 M96 120V22 M40 22H112 M96 22V16 M44 22V44',
  headquarters: 'M10 120V117H114V120 M22 117V100H102V117 M12 100H112V97H12Z M30 100V117 M50 100V117 M74 100V117 M94 100V117',
}

export default function ProjectGlyph({ kind, className = '' }: { kind: ProjectKind; className?: string }) {
  return (
    <svg viewBox="0 0 124 124" fill="none" className={className} aria-hidden="true">
      <path d={drawings[kind]} stroke="currentColor" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      <path d="M0 120.5H124" stroke="currentColor" strokeWidth="1" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}
