import { useCallback, useEffect, useState } from 'react'

// Responses kept for the session, so a page opened again shows its data at once and refreshes in the background
const cache = new Map()
export const clearLoadCache = () => cache.clear()

// Loads data from the API; returns { data, loading, error, reload, setData }.
// `load` must return an api promise ({ ok, ...data } or { ok: false, message }).
// `key` (optional) turns on the cache for this data: pass the same key wherever the same data is loaded.
export default function useLoad(load, deps = [], key) {
  const [state, setState] = useState(() => {
    const hit = key && cache.get(key)
    return { data: hit || null, loading: !hit, error: '' }
  })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(load, deps)

  const apply = useCallback(
    (res) => {
      if (res.ok && key) cache.set(key, res)
      setState((s) => ({ data: res.ok ? res : s.data, loading: false, error: res.ok ? '' : res.message }))
    },
    [key],
  )

  const reload = useCallback(async () => {
    setState((s) => ({ ...s, loading: true }))
    const res = await run()
    apply(res)
    return res
  }, [run, apply])

  useEffect(() => {
    let live = true
    const hit = key && cache.get(key)
    // Cached data shows straight away; the request below quietly refreshes it
    setState((s) => (hit ? { data: hit, loading: false, error: '' } : { ...s, loading: true }))
    run().then((res) => live && apply(res))
    return () => {
      live = false
    }
  }, [run, apply, key])

  // Local edits (after a save) also update the cache, so other pages see them
  const setData = useCallback(
    (fn) =>
      setState((s) => {
        const data = fn(s.data)
        if (key && data) cache.set(key, data)
        return { ...s, data }
      }),
    [key],
  )
  return { ...state, reload, setData }
}
