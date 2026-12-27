import VolgogradMap from './VolgogradMap'

export default function MapReferencePage() {
  return (
    <div style={{ position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column', background: '#101410', color: '#f2ead8', fontFamily: 'Georgia, serif' }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '10px 16px', borderBottom: '1px solid #3a423a' }}>
        <a href="/" style={{ color: '#e8c96a', textDecoration: 'none', border: '1px solid #e8c96a', padding: '6px 12px', borderRadius: 4 }}>← Back to Game</a>
        <div>
          <div style={{ fontSize: 18, letterSpacing: 1 }}>VOLGOGRAD — GEOGRAPHIC REFERENCE</div>
          <div style={{ fontSize: 12, opacity: 0.8 }}>
            Modern Volgograd (Stalingrad 1942) · 48.708, 44.513 · Drag to pan · Scroll to zoom · Right-drag to rotate/pitch
          </div>
        </div>
      </header>
      <main style={{ flex: 1, minHeight: 0 }}>
        <VolgogradMap />
      </main>
      <footer style={{ padding: '6px 16px', fontSize: 12, opacity: 0.85, borderTop: '1px solid #3a423a' }}>
        Map data © OpenStreetMap contributors (ODbL) · Tiles © OpenFreeMap · Reference only — modern city is not the 1942 battlefield.
      </footer>
    </div>
  )
}
