export function htmlInCanvasSupport(): 'v1' | 'v2' | null

export interface Flyover {
  destroy(): void
  readonly fps: number
}

export function createFlyover(opts: {
  root: HTMLElement
  THREE: typeof import('three')
  homeHref?: string
  sfx?: typeof import('uisfx').createUISFX
}): Flyover
