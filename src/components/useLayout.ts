import { useOutletContext } from 'react-router-dom'

export type LayoutContext = { collapsed: boolean }

/** Layout state (e.g. sidebar collapsed) for pages rendered inside AppLayout. */
export function useLayout() {
  return useOutletContext<LayoutContext>()
}
