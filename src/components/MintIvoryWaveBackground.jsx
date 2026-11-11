import React from 'react';

/**
 * MintIvoryWaveBackground — Signature AyuSwar Ambient Medical Canvas
 * 
 * Implements the authentic healthcare & cultural background artwork
 * (ayuswar-background-source.jpg) with ivory wash overlay masking the upper hospital,
 * preserving warm center, lower saffron/white/green ribbons, and monument skyline.
 */
export default function MintIvoryWaveBackground() {
  return (
    <div
      className="mint-ivory-wave-background"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: -1,
        pointerEvents: 'none',
        overflow: 'hidden',
        backgroundColor: '#FAF8F5'
      }}
      aria-hidden="true"
    >
      {/* Authentic Cultural & Healthcare Background Layer */}
      <div
        className="ayuswar-artwork-bg-layer"
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: "url('/assets/ayuswar-background-source.jpg')",
          backgroundPosition: 'center center',
          backgroundRepeat: 'no-repeat',
          backgroundSize: 'cover',
          opacity: 0.95
        }}
      />
      {/* Ivory Wash Upper Mask: opaque through 34% viewport height, clear by 46% so hospital appears only in hero banner */}
      <div
        className="ayuswar-artwork-upper-mask"
        style={{
          position: 'absolute',
          inset: 0,
          background: 'linear-gradient(to bottom, #FAF8F5 0%, #FAF8F5 34%, rgba(250, 248, 245, 0) 46%)',
          pointerEvents: 'none'
        }}
      />
    </div>
  );
}
