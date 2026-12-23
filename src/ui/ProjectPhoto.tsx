/**
 * Picture of a project, taken in the 3D scene at golden hour and at night (public/projects).
 * The page theme decides which one shows. Swap in real photographs under the same names.
 */
export default function ProjectPhoto({ id, name, wide = false, className = '' }: { id: string; name: string; wide?: boolean; className?: string }) {
  const img = 'absolute inset-0 h-full w-full object-cover transition-[opacity,transform] duration-[900ms] ease-(--ease-arch) group-hover:scale-[1.035]'
  return (
    <span className={`block overflow-hidden bg-paper-deep ${className}`}>
      <img src={`/projects/${id}${wide ? '-wide' : ''}-day.jpg`} alt={name} width={960} height={720} loading="lazy" className={`photo-day ${img}`} />
      <img src={`/projects/${id}${wide ? '-wide' : ''}-night.jpg`} alt="" width={960} height={720} loading="lazy" className={`photo-night ${img}`} />
    </span>
  )
}
