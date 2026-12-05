/**
 * App logo: a pick (riff) with strings and three fretted dots (Griff).
 * Colours come from CSS: --logo-pick (default currentColor) and --logo-dot (default --accent),
 * so every theme gets the same mark in its own colours.
 */
export function Logo({ size = 24 }: { size?: number }) {
  return (
    <svg class="logo" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <mask id="logo-strings">
        <rect width="32" height="32" fill="#fff" />
        <path d="M10.5 9.5v15M16 9.5v17M21.5 9.5v15" stroke="#000" stroke-width="1.5" stroke-linecap="round" />
      </mask>
      <path
        class="logo-pick"
        d="M16 30.5C10.5 25 3 15.8 3 9.8 3 4.6 8.8 2 16 2s13 2.6 13 7.8c0 6-7.5 15.2-13 20.7z"
        mask="url(#logo-strings)"
      />
      <g class="logo-dots">
        <circle cx="10.5" cy="9.5" r="2.8" />
        <circle cx="16" cy="15" r="2.8" />
        <circle cx="21.5" cy="9.5" r="2.8" />
      </g>
    </svg>
  );
}

/** Secondary icon for sections ("Griffe"): a chord box with three fretted dots, simplified to read at 16px. */
export function ChordIcon({ size = 16 }: { size?: number }) {
  return (
    <svg class="chord-icon" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect x="4" y="3" width="24" height="5" rx="1.2" fill="currentColor" />
      <g stroke="currentColor" fill="none" stroke-width="2.4">
        <path d="M6 8v22M16 8v22M26 8v22" />
        <path d="M6 18.5h20M6 29h20" />
      </g>
      <g class="chord-dots">
        <circle cx="16" cy="13.2" r="4" />
        <circle cx="6" cy="23.7" r="4" />
        <circle cx="26" cy="23.7" r="4" />
      </g>
    </svg>
  );
}
