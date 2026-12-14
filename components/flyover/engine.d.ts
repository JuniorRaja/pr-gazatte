export function htmlInCanvasSupport(): 'v1' | 'v2' | null

export interface Flyover {
  destroy(): void
  readonly fps: number
}

export function createFlyover(opts: {
  root: HTMLElement
  THREE: typeof import('three')
  homeHref?: string
  onEvent?: (name: string, data?: Record<string, string | number | boolean>, key?: string) => void
}): Flyover
