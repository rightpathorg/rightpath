'use client';

export default function DynamicLighting() {
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      {/* Top-Right Saffron Ambient Glow */}
      <div
        className="aurora-orb-1 absolute -top-28 -right-28 w-[36rem] h-[36rem] rounded-full opacity-45"
        style={{
          background: 'radial-gradient(circle, rgba(255, 153, 51, 0.28) 0%, rgba(255, 153, 51, 0.1) 45%, transparent 72%)',
        }}
      />

      {/* Center-Left White / Ashoka Navy Whisper Glow */}
      <div
        className="aurora-orb-2 absolute top-1/3 -left-32 w-[34rem] h-[34rem] rounded-full opacity-45"
        style={{
          background: 'radial-gradient(circle, rgba(255, 255, 255, 0.55) 0%, rgba(0, 0, 128, 0.06) 50%, transparent 74%)',
        }}
      />

      {/* Bottom-Right India Green Ambient Glow */}
      <div
        className="aurora-orb-3 absolute -bottom-24 right-0 w-[38rem] h-[38rem] rounded-full opacity-40"
        style={{
          background: 'radial-gradient(circle, rgba(19, 136, 8, 0.24) 0%, rgba(0, 81, 52, 0.12) 48%, transparent 74%)',
        }}
      />
    </div>
  );
}
