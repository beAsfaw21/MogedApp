import type { EngineeringApplication } from '../../types/curriculum';
import { ResilientImage } from '../ui/ResilientImage';

interface ApplicationHeroVisualProps {
  application: EngineeringApplication;
  className?: string;
}

export function ApplicationHeroVisual({
  application,
  className = 'aspect-[16/9] w-full',
}: ApplicationHeroVisualProps) {
  if (application.imageUrl) {
    return (
      <div className={`relative overflow-hidden bg-slate-900 ${className}`}>
        <ResilientImage
          src={application.imageUrl}
          alt={application.title}
          fallbackTitle={application.domain}
          className="h-full w-full"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060913]/65 via-transparent to-transparent"
          aria-hidden="true"
        />
      </div>
    );
  }

  if (application.id === 'app-am-fm-broadcast') {
    return (
      <div className={`relative overflow-hidden bg-[#070b16] ${className}`}>
        <svg
          viewBox="0 0 640 360"
          className="h-full w-full"
          role="img"
          aria-label="Illustration of a broadcast tower transmitting AM and FM radio waves to home and vehicle receivers"
        >
          <defs>
            <radialGradient id="brdGlow" cx="30%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#070b16" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="640" height="360" fill="#070b16" />
          <rect width="640" height="360" fill="url(#brdGlow)" />

          {/* Broadcast tower */}
          <line x1="150" y1="74" x2="115" y2="290" stroke="#64748b" strokeWidth="4" />
          <line x1="150" y1="74" x2="185" y2="290" stroke="#64748b" strokeWidth="4" />
          <line x1="132" y1="180" x2="168" y2="180" stroke="#475569" strokeWidth="3" />
          <line x1="123" y1="236" x2="177" y2="236" stroke="#475569" strokeWidth="3" />
          <circle cx="150" cy="68" r="10" fill="#22d3ee" />

          {/* Expanding radio arcs */}
          <path d="M 192 46 A 55 55 0 0 1 192 122" fill="none" stroke="#22d3ee" strokeWidth="3" opacity="0.9" />
          <path d="M 222 24 A 95 95 0 0 1 222 146" fill="none" stroke="#38bdf8" strokeWidth="2.5" opacity="0.65" />
          <path d="M 254 6 A 135 135 0 0 1 254 170" fill="none" stroke="#38bdf8" strokeWidth="2" opacity="0.35" />

          {/* AM Envelope comparison wave */}
          <rect x="295" y="48" width="305" height="114" rx="12" fill="#0b1120" stroke="#1e293b" strokeWidth="1.5" />
          <text x="315" y="76" fill="#67e8f9" fontSize="15" fontWeight="700">
            AM: Wave Height Carries Audio
          </text>
          <path
            d="M 315 118 Q 355 86 395 118 T 475 118 T 555 118"
            fill="none"
            stroke="#22d3ee"
            strokeWidth="2.8"
          />
          <path
            d="M 315 118 Q 355 150 395 118 T 475 118 T 555 118"
            fill="none"
            stroke="#22d3ee"
            strokeWidth="2.8"
            strokeDasharray="4 4"
          />

          {/* FM Wave comparison */}
          <rect x="295" y="182" width="305" height="114" rx="12" fill="#0b1120" stroke="#1e293b" strokeWidth="1.5" />
          <text x="315" y="210" fill="#34d399" fontSize="15" fontWeight="700">
            FM: Wave Spacing Carries Audio
          </text>
          <path
            d="M 315 248 Q 325 220 335 248 T 355 248 T 370 248 T 380 248 T 390 248 T 402 248 T 422 248 T 448 248 T 476 248 T 498 248 T 516 248 T 532 248 T 558 248"
            fill="none"
            stroke="#34d399"
            strokeWidth="2.8"
          />

          {/* Ground baseline */}
          <line x1="36" y1="290" x2="250" y2="290" stroke="#334155" strokeWidth="2" />
          <text x="150" y="324" textAnchor="middle" fill="#94a3b8" fontSize="14">
            AM (10 kHz) · FM (200 kHz)
          </text>
        </svg>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#070b16] ${className}`}>
      <svg
        viewBox="0 0 640 360"
        className="h-full w-full"
        role="img"
        aria-label="Illustration of a Software-Defined Radio converting antenna radio waves via an ADC microchip into a live computer spectrum waterfall"
      >
        <defs>
          <radialGradient id="sdrGlow" cx="72%" cy="40%" r="60%">
            <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#070b16" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="640" height="360" fill="#070b16" />
        <rect width="640" height="360" fill="url(#sdrGlow)" />

        {/* Antenna + RF input */}
        <line x1="78" y1="54" x2="78" y2="178" stroke="#22d3ee" strokeWidth="3.5" />
        <line x1="48" y1="84" x2="78" y2="112" stroke="#22d3ee" strokeWidth="3" />
        <line x1="108" y1="84" x2="78" y2="112" stroke="#22d3ee" strokeWidth="3" />
        <text x="78" y="205" textAnchor="middle" fill="#cbd5e1" fontSize="14" fontWeight="600">
          Antenna
        </text>

        {/* Arrow to ADC */}
        <line x1="112" y1="150" x2="162" y2="150" stroke="#38bdf8" strokeWidth="2.5" />
        <polygon points="164,150 153,144 153,156" fill="#38bdf8" />

        {/* ADC Chip */}
        <rect x="170" y="106" width="112" height="88" rx="10" fill="#0b1120" stroke="#06b6d4" strokeWidth="2" />
        <text x="226" y="144" textAnchor="middle" fill="#ffffff" fontSize="16" fontWeight="700">
          ADC
        </text>
        <text x="226" y="168" textAnchor="middle" fill="#67e8f9" fontSize="13">
          Waves → Bits
        </text>

        {/* Arrow to Software Screen */}
        <line x1="286" y1="150" x2="332" y2="150" stroke="#38bdf8" strokeWidth="2.5" />
        <polygon points="334,150 323,144 323,156" fill="#38bdf8" />

        {/* Software Spectrum Analyzer Window */}
        <rect x="340" y="54" width="260" height="248" rx="14" fill="#0b1120" stroke="#334155" strokeWidth="2" />
        <text x="362" y="84" fill="#67e8f9" fontSize="14" fontWeight="700">
          Software Tuner &amp; Spectrum
        </text>
        {/* Spectrum trace */}
        <polyline
          points="362,175 385,172 405,168 422,126 436,166 462,170 488,104 506,168 534,142 552,172 580,174"
          fill="none"
          stroke="#22d3ee"
          strokeWidth="2.8"
        />
        {/* Tuned filter highlight */}
        <rect x="472" y="96" width="44" height="86" fill="#06b6d4" opacity="0.16" stroke="#22d3ee" strokeDasharray="3 3" />

        {/* Waterfall rows */}
        <rect x="362" y="200" width="218" height="16" rx="3" fill="#0f172a" />
        <rect x="480" y="200" width="26" height="16" rx="2" fill="#22d3ee" opacity="0.85" />
        <rect x="362" y="222" width="218" height="16" rx="3" fill="#0f172a" />
        <rect x="480" y="222" width="26" height="16" rx="2" fill="#38bdf8" opacity="0.7" />
        <rect x="362" y="244" width="218" height="16" rx="3" fill="#0f172a" />
        <rect x="480" y="244" width="26" height="16" rx="2" fill="#06b6d4" opacity="0.55" />
        <text x="471" y="286" textAnchor="middle" fill="#94a3b8" fontSize="13">
          One click tunes AM, FM, or Digital
        </text>
      </svg>
    </div>
  );
}
