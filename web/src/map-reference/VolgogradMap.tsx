import { useCallback, useEffect, useRef, useState } from 'react'
import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
maplibregl.setWorkerUrl(workerUrl)
import { HISTORICAL_FEATURES, verifiedFeatures, MISSION_MAP_METADATA } from './historical'
import { uncertaintyOf } from './spatialValidation'
import {
  BUILDING_3D_LAYER_ID, HISTORICAL_NOTE, LAYER_GROUPS, MAP_ATTRIBUTION,
  MAP_STYLE_URL, VOLGOGRAD_CENTER, VOLGOGRAD_ZOOM,
  classifyLayer, type LayerGroupId,
} from './mapConfig'

type GroupState = Record<LayerGroupId, boolean>
const ALL_ON: GroupState = { roads: true, buildings: true, water: true, railways: true, landuse: true }

interface Inspected {
  layerId: string
  sourceLayer: string
  group: LayerGroupId | null
  properties: [string, string][]
  lngLat: string
}

export default function VolgogradMap() {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const loadedRef = useRef(false) // avoids stale-closure status in error handler
  const groupsRef = useRef<GroupState>(ALL_ON)
  const buildings3dRef = useRef(true)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')
  const [tileWarning, setTileWarning] = useState('')
  const [groups, setGroups] = useState<GroupState>(ALL_ON)
  const [buildings3d, setBuildings3d] = useState(true)
  const [inspected, setInspected] = useState<Inspected | null>(null)
  const [layerCounts, setLayerCounts] = useState<Partial<Record<LayerGroupId, number>>>({})
  const [osmOverlay, setOsmOverlay] = useState(false)
  const [historical, setHistorical] = useState(false)
  const [missions, setMissions] = useState(false)
  const historicalMarkersRef = useRef<maplibregl.Marker[]>([])
  const missionMarkersRef = useRef<maplibregl.Marker[]>([])
  const osmOverlayRef = useRef(false)

  const applyVisibility = useCallback(() => {
    const map = mapRef.current
    if (!map || !loadedRef.current) return
    for (const layer of map.getStyle().layers ?? []) {
      const group = classifyLayer(layer)
      if (!group) continue
      let visible = groupsRef.current[group]
      if (layer.id === BUILDING_3D_LAYER_ID && !buildings3dRef.current) visible = false
      if (map.getLayer(layer.id)) {
        map.setLayoutProperty(layer.id, 'visibility', visible ? 'visible' : 'none')
      }
    }
  }, [])

  useEffect(() => {
    if (!containerRef.current) return
    let cancelled = false
    let map: maplibregl.Map
    try {
      map = new maplibregl.Map({
        container: containerRef.current,
        style: MAP_STYLE_URL,
        center: VOLGOGRAD_CENTER,
        zoom: VOLGOGRAD_ZOOM,
        pitch: 45,
        bearing: -10,
        attributionControl: { compact: false, customAttribution: MAP_ATTRIBUTION },
      })
    } catch (err) {
      setStatus('error')
      setError(err instanceof Error ? err.message : 'WebGL2 is required to display this map.')
      return
    }
    mapRef.current = map
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right')
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left')
    map.addControl(new maplibregl.FullscreenControl(), 'top-right')
    new maplibregl.Marker({ color: '#c62828' })
      .setLngLat(VOLGOGRAD_CENTER)
      .setPopup(new maplibregl.Popup().setText('Volgograd (Stalingrad) — 48.708, 44.513'))
      .addTo(map)

    map.on('load', () => {
      if (cancelled) return
      loadedRef.current = true
      setStatus('ready')
      const counts: Partial<Record<LayerGroupId, number>> = {}
      for (const layer of map.getStyle().layers ?? []) {
        const g = classifyLayer(layer)
        if (g) counts[g] = (counts[g] ?? 0) + 1
      }
      setLayerCounts(counts)
      // Phase 3: local OSM AOI GeoJSON overlay (public/assets/osm, ODbL).
      const osmCats: [string, string][] = [['buildings','#e8c96a'],['roads','#ffffff'],['railways','#ff7043'],['waterways','#42a5f5'],['landuse','#66bb6a']]
      for (const [cat, color] of osmCats) {
        map.addSource(`osm-${cat}`, { type: 'geojson', data: `/assets/osm/${cat}.geojson` })
        map.addLayer({ id: `osm-${cat}-fill`, type: 'fill', source: `osm-${cat}`,
          filter: ['==', ['geometry-type'], 'Polygon'],
          layout: { visibility: 'none' }, paint: { 'fill-color': color, 'fill-opacity': 0.35 } })
        map.addLayer({ id: `osm-${cat}-line`, type: 'line', source: `osm-${cat}`,
          layout: { visibility: 'none' }, paint: { 'line-color': color, 'line-width': 1.6 } })
      }
      applyVisibility()
      console.info('MAP_REFERENCE_READY', counts)
    })
    map.on('error', (e) => {
      if (cancelled) return
      const message = e.error?.message ?? 'Map error'
      if (!loadedRef.current) {
        // Fatal: style/source never loaded — full-screen error.
        setStatus('error')
        setError(message)
      } else {
        // Non-fatal after load (e.g. a tile failed): keep the map usable.
        setTileWarning(`Some map tiles failed to load (${message}). Pan/zoom to retry.`)
      }
    })
    map.on('click', (e) => {
      const features = map.queryRenderedFeatures(e.point)
      const feature = features.find((f) => classifyLayer(f.layer) !== null) ?? features[0]
      if (!feature) { setInspected(null); return }
      const props = Object.entries(feature.properties ?? {})
        .filter(([, v]) => v !== null && v !== undefined && String(v) !== '')
        .slice(0, 12)
        .map(([k, v]) => [k, String(v)] as [string, string])
      setInspected({
        layerId: feature.layer.id,
        sourceLayer: feature.sourceLayer ?? '',
        group: classifyLayer(feature.layer),
        properties: props,
        lngLat: `${e.lngLat.lat.toFixed(5)}, ${e.lngLat.lng.toFixed(5)}`,
      })
    })
    return () => { cancelled = true; loadedRef.current = false; mapRef.current = null; map.remove() }
  }, [applyVisibility])

  const toggleGroup = (id: LayerGroupId) => {
    const next = { ...groupsRef.current, [id]: !groupsRef.current[id] }
    groupsRef.current = next
    setGroups(next)
    applyVisibility()
  }
  const toggle3d = () => {
    buildings3dRef.current = !buildings3dRef.current
    setBuildings3d(buildings3dRef.current)
    applyVisibility()
  }
  const toggleOsmOverlay = () => {
    const next = !osmOverlayRef.current
    osmOverlayRef.current = next
    setOsmOverlay(next)
    const map = mapRef.current
    if (map && loadedRef.current) {
      for (const cat of ['buildings','roads','railways','waterways','landuse']) {
        for (const kind of ['fill','line']) {
          const id = `osm-${cat}-${kind}`
          if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', next ? 'visible' : 'none')
        }
      }
    }
  }
  const toggleHistorical = () => {
    const next = !historical; setHistorical(next)
    const map = mapRef.current; if (!map) return
    historicalMarkersRef.current.forEach(m=>m.remove()); historicalMarkersRef.current=[]
    if (next) for (const f of verifiedFeatures()) {
      historicalMarkersRef.current.push(new maplibregl.Marker({color:'#ff9800'})
        .setLngLat(f.lngLat!).setPopup(new maplibregl.Popup().setText(`${f.name} (±${uncertaintyOf(f)} m) — ${f.note}`)).addTo(map))
    }
  }
  const toggleMissions = () => {
    const next = !missions; setMissions(next)
    const map = mapRef.current; if (!map) return
    missionMarkersRef.current.forEach(m=>m.remove()); missionMarkersRef.current=[]
    if (next) for (const mm of MISSION_MAP_METADATA) {
      const el = document.createElement('div')
      el.textContent = `M${mm.missionId}`; el.title = mm.title
      el.style.cssText = 'background:#1565c0;color:#fff;font:bold 11px sans-serif;padding:3px 6px;border-radius:10px;border:2px solid #fff;cursor:pointer'
      missionMarkersRef.current.push(new maplibregl.Marker({element: el})
        .setLngLat(mm.lngLat)
        .setPopup(new maplibregl.Popup().setHTML(
          `<b>Mission ${mm.missionId}: ${mm.title}</b><br/>status: ${mm.status} · point: ${mm.pointKind}<br/>${mm.evidence}<br/>${mm.note}<br/><a href="/?mission=${mm.missionId}">▶ Play mission</a>`))
        .addTo(map))
    }
  }
  const returnToAoi = () => {
    mapRef.current?.flyTo({ center: VOLGOGRAD_CENTER, zoom: VOLGOGRAD_ZOOM, pitch: 45, bearing: -10 })
  }

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <div ref={containerRef} data-testid="volgograd-map" style={{ position: 'absolute', inset: 0 }} />

      {status === 'ready' && (
        <div style={panelStyle}>
          <div style={{ fontWeight: 'bold', marginBottom: 6 }}>Geographic layers</div>
          {LAYER_GROUPS.map(({ id, label }) => (
            <label key={id} style={rowStyle}>
              <input type="checkbox" checked={groups[id]} onChange={() => toggleGroup(id)} />
              {label}{layerCounts[id] ? ` (${layerCounts[id]})` : ''}
            </label>
          ))}
          <label style={rowStyle}>
            <input type="checkbox" checked={buildings3d} onChange={toggle3d} />
            3D buildings (zoom ≥14)
          </label>
          <label style={rowStyle}>
            <input type="checkbox" checked={osmOverlay} onChange={toggleOsmOverlay} />
            Phase 3 OSM AOI data overlay (local GeoJSON)
          </label>
          <label style={rowStyle}>
            <input type="checkbox" checked={historical} onChange={toggleHistorical} />
            Phase 4 historical landmarks (verified only)
          </label>
          {historical && (
            <div style={{ fontSize: 11, marginTop: 6, borderTop: '1px solid #3a423a', paddingTop: 6 }}>
              <div style={{ fontWeight: 'bold' }}>Historical legend (Phase 6)</div>
              <div>🟠 verified site point, uncertainty in popup</div>
              {verifiedFeatures().map(f => (
                <div key={f.id}>• {f.name} ±{uncertaintyOf(f)} m</div>
              ))}
              {HISTORICAL_FEATURES.filter(f => !f.lngLat).map(f => (
                <div key={f.id} style={{ opacity: 0.7 }}>• {f.name} — unlocated, not shown</div>
              ))}
              <div style={{ opacity: 0.85 }}>Georeferencing PARTIAL: no overlay, no RMSE claim (no check point).</div>
            </div>
          )}
          <label style={rowStyle}>
            <input type="checkbox" checked={missions} onChange={toggleMissions} />
            Mission markers M1–M5 + slice (status + point kind in popup)
          </label>
          {missions && (
            <div style={{ fontSize: 11, marginTop: 6 }}>
              {MISSION_MAP_METADATA.map(mm => (
                <div key={mm.missionId}>🔵 M{mm.missionId} {mm.title} [{mm.status}/{mm.pointKind}] — <a href={`/?mission=${mm.missionId}`}>play</a></div>
              ))}
            </div>
          )}
          <button onClick={returnToAoi} style={buttonStyle}>⌖ Return to Volgograd AOI</button>
          <div style={{ fontSize: 11, opacity: 0.85, marginTop: 8 }}>{HISTORICAL_NOTE}</div>
          <div style={{ fontSize: 11, opacity: 0.7, marginTop: 4 }}>Click a road, building, river… to inspect it.</div>
        </div>
      )}

      {tileWarning && status === 'ready' && (
        <div style={warningStyle}>
          {tileWarning}
          <button onClick={() => setTileWarning('')} style={{ marginLeft: 8 }}>✕</button>
        </div>
      )}

      {inspected && (
        <div style={inspectStyle}>
          <button onClick={() => setInspected(null)} style={{ float: 'right' }}>✕</button>
          <div style={{ fontWeight: 'bold' }}>{inspected.layerId}</div>
          <div style={{ fontSize: 12, opacity: 0.85 }}>
            group: {inspected.group ?? '—'} · source-layer: {inspected.sourceLayer || '—'} · {inspected.lngLat}
          </div>
          {inspected.properties.length === 0
            ? <div style={{ fontSize: 12 }}>No properties on this feature.</div>
            : (
              <table style={{ fontSize: 12, borderCollapse: 'collapse', marginTop: 6 }}>
                <tbody>
                  {inspected.properties.map(([k, v]) => (
                    <tr key={k}>
                      <td style={{ paddingRight: 10, opacity: 0.8 }}>{k}</td>
                      <td>{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
        </div>
      )}

      {status === 'loading' && <div style={overlayStyle}>Loading Volgograd map…</div>}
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
const panelStyle: React.CSSProperties = {
  position: 'absolute', top: 10, left: 10, zIndex: 4, maxWidth: 270,
  background: 'rgba(16,20,16,0.88)', color: '#f2ead8', fontFamily: 'Georgia, serif',
  border: '1px solid #3a423a', borderRadius: 6, padding: '10px 12px', fontSize: 13,
}
const rowStyle: React.CSSProperties = { display: 'flex', gap: 8, alignItems: 'center', padding: '2px 0', cursor: 'pointer' }
const buttonStyle: React.CSSProperties = {
  marginTop: 8, background: 'transparent', color: '#e8c96a',
  border: '1px solid #e8c96a', borderRadius: 4, padding: '5px 10px', cursor: 'pointer', fontFamily: 'inherit',
}
const warningStyle: React.CSSProperties = {
  position: 'absolute', bottom: 34, left: '50%', transform: 'translateX(-50%)', zIndex: 4,
  background: 'rgba(90,60,10,0.92)', color: '#ffe9b0', fontFamily: 'Georgia, serif',
  borderRadius: 6, padding: '6px 12px', fontSize: 12, maxWidth: '90%',
}
const inspectStyle: React.CSSProperties = {
  position: 'absolute', right: 10, bottom: 34, zIndex: 4, maxWidth: 330,
  background: 'rgba(16,20,16,0.92)', color: '#f2ead8', fontFamily: 'Georgia, serif',
  border: '1px solid #3a423a', borderRadius: 6, padding: '10px 12px', fontSize: 13,
}
