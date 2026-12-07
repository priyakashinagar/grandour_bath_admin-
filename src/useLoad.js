import { useCallback, useEffect, useState } from 'react'

// Loads data from the API; returns { data, loading, error, reload, setData }.
// `load` must return an api promise ({ ok, ...data } or { ok: false, message }).
export default function useLoad(load, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: '' })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(load, deps)

  const reload = useCallback(async () => {
    setState((s) => ({ ...s, loading: true }))
    const res = await run()
    setState({ data: res.ok ? res : null, loading: false, error: res.ok ? '' : res.message })
    return res
  }, [run])

  useEffect(() => {
    let live = true
    run().then((res) => live && setState({ data: res.ok ? res : null, loading: false, error: res.ok ? '' : res.message }))
    return () => {
      live = false
    }
  }, [run])

  const setData = useCallback((fn) => setState((s) => ({ ...s, data: fn(s.data) })), [])
  return { ...state, reload, setData }
}
