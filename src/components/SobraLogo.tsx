'use client';

interface SobraMarkProps {
  className?: string;
}

export function SobraMark({ className = 'h-9 w-9' }: SobraMarkProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sobraMarkBg" x1="0" y1="0" x2="512" y2="512" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#111827" />
          <stop offset="100%" stopColor="#070b14" />
        </linearGradient>
        <linearGradient
          id="sobraMarkRibbon"
          x1="120"
          y1="112"
          x2="392"
          y2="400"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#059669" />
          <stop offset="50%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#34d399" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="116" fill="url(#sobraMarkBg)" />
      <rect x="10" y="10" width="492" height="492" rx="106" stroke="#1e293b" strokeWidth="14" />
      <path
        d="M368 136 H224 C172 136 136 170 136 216 C136 260 170 288 220 288 H282 C298 288 308 278 308 264 C308 250 298 240 282 240 H224 C204 240 190 229 190 214 C190 198 204 188 226 188 H344 C362 188 374 176 382 152 C384 143 378 136 368 136 Z"
        fill="url(#sobraMarkRibbon)"
      />
      <path
        d="M144 376 H288 C340 376 376 342 376 296 C376 252 342 224 292 224 H230 C214 224 204 234 204 248 C204 262 214 272 230 272 H288 C308 272 322 283 322 298 C322 314 308 324 286 324 H168 C150 324 138 336 130 360 C128 369 134 376 144 376 Z"
        fill="url(#sobraMarkRibbon)"
      />
    </svg>
  );
}
