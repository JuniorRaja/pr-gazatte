import type { ReactNode } from 'react'

type Prop =
  | 'press'
  | 'quill'
  | 'chart'
  | 'terminal'
  | 'office'
  | 'coins'
  | 'rack'
  | 'briefcase'
  | 'flask'
  | 'camera'
  | 'books'
  | 'globe'
  | 'airliner'
  | 'cup'
  | 'envelope'

/** Tags a Gazette section with what the 3D world should show beside it. */
export default function FlySection({
  title,
  kicker,
  dek,
  object,
  accent,
  children,
}: {
  title: string
  kicker: string
  dek: string
  object?: Prop
  accent: string
  children: ReactNode
}) {
  return (
    <div
      data-fly-section=""
      data-title={title}
      data-kicker={kicker}
      data-dek={dek}
      data-object={object}
      data-accent={accent}
    >
      {children}
    </div>
  )
}
