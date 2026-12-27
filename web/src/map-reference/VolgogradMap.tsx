import { useEffect, useRef, useState } from 'react'
import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
maplibregl.setWorkerUrl(workerUrl)
import { MAP_ATTRIBUTION, MAP_STYLE_URL, VOLGOGRAD_CENTER } from './mapConfig'

export default function VolgogradMap() {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!containerRef.current) return
    let cancelled = false
    let map: maplibregl.Map
    try {
      map = new maplibregl.Map({
      container: containerRef.current,
      style: MAP_STYLE_URL,
      center: VOLGOGRAD_CENTER,
      zoom: 11,
      pitch: 45,
      bearing: -10,
      attributionControl: { compact: false, customAttribution: MAP_ATTRIBUTION },
    })
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right')
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left')
    map.addControl(new maplibregl.FullscreenControl(), 'top-right')
    new maplibregl.Marker({ color: '#c62828' })
      .setLngLat(VOLGOGRAD_CENTER)
      .setPopup(new maplibregl.Popup().setText('Volgograd (Stalingrad) — 48.708, 44.513'))
      .addTo(map)
    map.on('load', () => { if (!cancelled) setStatus('ready') })
    map.on('error', (e) => {
      if (!cancelled && status !== 'ready') {
        setStatus('error')
        setError(e.error?.message ?? 'Map failed to load')
      }
    })
    } catch (err) {
      setStatus('error')
      setError(err instanceof Error ? err.message : 'WebGL2 is required to display this map.')
      return
    }
    return () => { cancelled = true; map.remove() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <div ref={containerRef} data-testid="volgograd-map" style={{ position: 'absolute', inset: 0 }} />
      {status === 'loading' && (
        <div style={overlayStyle}>Loading Volgograd map…</div>
      )}
      {status === 'error' && (
        <div style={overlayStyle}>
          Map could not load. Check your internet connection, then reload.
          {error && <div style={{ fontSize: 12, opacity: 0.8, marginTop: 6 }}>{error}</div>}
        </div>
      )}
    </div>
  )
}

const overlayStyle: React.CSSProperties = {
  position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column',
  alignItems: 'center', justifyContent: 'center', background: 'rgba(10,12,10,0.55)',
  color: '#f2ead8', fontFamily: 'Georgia, serif', zIndex: 5, textAlign: 'center', padding: 20,
}
