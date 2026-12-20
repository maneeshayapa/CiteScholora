import { useCallback, useState } from 'react'

/** Callback ref plus the element's current content width. */
export function useElementWidth<T extends HTMLElement>() {
  const [width, setWidth] = useState(0)
  const [observer] = useState(
    () => new ResizeObserver(([entry]) => entry && setWidth(entry.contentRect.width)),
  )
  const ref = useCallback(
    (node: T | null) => {
      observer.disconnect()
      if (node) observer.observe(node)
    },
    [observer],
  )
  return [ref, width] as const
}
