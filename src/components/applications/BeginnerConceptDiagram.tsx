import { useChartTheme } from '../../context/ThemeContext';

interface BeginnerConceptDiagramProps {
  applicationId: string;
  slantRangeKm?: number;
  targetRangeKm?: number;
  fiberLengthKm?: number;
  antennaCount?: number;
  amModulationIndex?: number;
  adcBits?: number;
}

export function BeginnerConceptDiagram({
  applicationId,
  slantRangeKm = 2400,
  targetRangeKm = 18,
  fiberLengthKm = 80,
  antennaCount = 16,
  amModulationIndex = 0.85,
  adcBits = 12,
}: BeginnerConceptDiagramProps) {
  const palette = useChartTheme();
  const isLight = palette.mode === 'light';
  const canvasBg = isLight ? '#eef3fa' : '#070b16';
  const earthFill = isLight ? '#dce7f3' : '#0f172a';
  const boxFill = isLight ? '#ffffff' : '#1e293b';
  const boxStroke = isLight ? '#94a3b8' : '#475569';
  const primaryText = palette.textPrimary;
  const mutedText = palette.textSecondary;
  const cyanLabel = palette.traceCyanLabel;
  const amberColor = palette.traceDemod;
  const dangerColor = isLight ? '#e11d48' : '#fb7185';

  if (applicationId === 'app-satellite-comms') {
    const orbitLabel =
      slantRangeKm > 20000
        ? 'GEO-scale distance'
        : slantRangeKm <= 1350
          ? 'Near overhead pass'
          : 'Diagonal pass (~21° elev)';

    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-5 min-w-0 shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-xs sm:text-sm uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
            Visual Geometry · Altitude vs. Slant Range
          </span>
          <span className="font-mono text-xs sm:text-sm text-slate-700 dark:text-slate-300 tabular-nums">
            d = {slantRangeKm.toLocaleString()} km ({orbitLabel})
          </span>
        </div>
        <svg
          viewBox="0 0 540 205"
          className="w-full h-auto"
          role="img"
          aria-label="Diagram showing Earth curvature, straight-down satellite altitude h, and longer diagonal slant range d to a ground dish"
        >
          {/* Space background */}
          <rect x="0" y="0" width="540" height="205" rx="8" fill={canvasBg} />
          {/* Curved Earth */}
          <path
            d="M 20 195 Q 270 115 520 195 L 520 205 L 20 205 Z"
            fill={earthFill}
            stroke={boxStroke}
            strokeWidth="1.5"
          />
          <text x="270" y="187" textAnchor="middle" fill={mutedText} fontSize="12">
            Earth&apos;s Curved Surface (Radius R_E ≈ 6,371 km)
          </text>

          {/* Ground dish on left */}
          <path d="M 88 164 L 106 164 L 97 148 Z" fill={palette.tick} />
          <path
            d="M 88 139 Q 99 151 111 144"
            fill="none"
            stroke={palette.tracePrimary}
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <text x="97" y="180" textAnchor="middle" fill={primaryText} fontSize="12" fontWeight="600">
            Ground Dish
          </text>

          {/* Satellite on upper right */}
          <rect x="404" y="28" width="24" height="16" rx="3" fill={palette.tracePrimary} />
          <rect x="380" y="31" width="20" height="10" rx="1.5" fill={palette.traceSecondary} opacity="0.75" />
          <rect x="432" y="31" width="20" height="10" rx="1.5" fill={palette.traceSecondary} opacity="0.75" />
          <text x="416" y="19" textAnchor="middle" fill={primaryText} fontSize="12" fontWeight="600">
            Orbiting Satellite
          </text>

          {/* Straight-down Altitude h */}
          <line
            x1="416"
            y1="48"
            x2="416"
            y2="165"
            stroke={palette.tick}
            strokeWidth="1.5"
            strokeDasharray="4 4"
          />
          <text x="424" y="109" fill={primaryText} fontSize="12" fontWeight="600">
            Altitude h
          </text>
          <text x="424" y="124" fill={mutedText} fontSize="11">
            (straight down)
          </text>

          {/* Diagonal Slant Range d */}
          <line
            x1="104"
            y1="143"
            x2="404"
            y2="40"
            stroke={palette.tracePrimary}
            strokeWidth="2.5"
          />
          <text
            x="248"
            y="81"
            textAnchor="middle"
            fill={cyanLabel}
            fontSize="12.5"
            fontWeight="700"
            transform="rotate(-19 248 81)"
          >
            Slant Range d = {slantRangeKm.toLocaleString()} km (longer diagonal path)
          </text>

          {/* Local horizon line & elevation angle */}
          <line
            x1="104"
            y1="143"
            x2="215"
            y2="143"
            stroke={boxStroke}
            strokeWidth="1.2"
            strokeDasharray="3 3"
          />
          <path
            d="M 150 143 A 46 46 0 0 0 144 129"
            fill="none"
            stroke={amberColor}
            strokeWidth="1.8"
          />
          <text x="160" y="137" fill={amberColor} fontSize="11.5" fontWeight="600">
            Elevation ε
          </text>
        </svg>
      </div>
    );
  }

  if (applicationId === 'app-radar-systems') {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-5 min-w-0 shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-xs sm:text-sm uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
            Visual Geometry · Round-Trip Echo Timing
          </span>
          <span className="font-mono text-xs sm:text-sm text-slate-700 dark:text-slate-300 tabular-nums">
            Target R = {targetRangeKm} km
          </span>
        </div>
        <svg
          viewBox="0 0 540 165"
          className="w-full h-auto"
          role="img"
          aria-label="Diagram showing radar pulse traveling to target and returning as an echo in total time t, so distance is c times t divided by 2"
        >
          <rect x="0" y="0" width="540" height="165" rx="8" fill={canvasBg} />
          {/* Radar Station */}
          <rect x="34" y="92" width="38" height="36" rx="4" fill={boxFill} stroke={boxStroke} />
          <path d="M 48 92 Q 66 70 76 92" fill="none" stroke={palette.tracePrimary} strokeWidth="2.5" />
          <text x="53" y="146" textAnchor="middle" fill={primaryText} fontSize="12" fontWeight="600">
            Radar Dish
          </text>

          {/* Target Airplane */}
          <polygon points="452,66 490,74 452,82 460,74" fill={palette.traceSecondary} />
          <text x="464" y="104" textAnchor="middle" fill={primaryText} fontSize="12" fontWeight="600">
            Target ({targetRangeKm} km)
          </text>

          {/* Outgoing pulse */}
          <line x1="88" y1="62" x2="438" y2="62" stroke={palette.tracePrimary} strokeWidth="2.4" />
          <polygon points="438,62 428,57 428,67" fill={palette.tracePrimary} />
          <text x="263" y="50" textAnchor="middle" fill={cyanLabel} fontSize="12" fontWeight="600">
            1. Outgoing pulse travels distance R (half of total time t)
          </text>

          {/* Returning echo */}
          <line
            x1="438"
            y1="92"
            x2="88"
            y2="92"
            stroke={amberColor}
            strokeWidth="2.4"
            strokeDasharray="5 3"
          />
          <polygon points="88,92 98,87 98,97" fill={amberColor} />
          <text x="263" y="114" textAnchor="middle" fill={amberColor} fontSize="12" fontWeight="600">
            2. Echo bounces back distance R → R = (c × t) ÷ 2
          </text>
        </svg>
      </div>
    );
  }

  if (applicationId === 'app-optical-fiber') {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-5 min-w-0 shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-xs sm:text-sm uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
            Visual Concept · Light Dimming Along Glass Fiber
          </span>
          <span className="font-mono text-xs sm:text-sm text-slate-700 dark:text-slate-300 tabular-nums">
            Span L = {fiberLengthKm} km
          </span>
        </div>
        <svg
          viewBox="0 0 540 160"
          className="w-full h-auto"
          role="img"
          aria-label="Diagram showing laser power launching at 0 dBm, dimming gradually along the glass fiber span, and entering the optical receiver"
        >
          <rect x="0" y="0" width="540" height="160" rx="8" fill={canvasBg} />
          {/* Fiber core */}
          <rect x="85" y="68" width="350" height="22" rx="11" fill={earthFill} stroke={boxStroke} />
          {/* Decreasing light beam intensity */}
          <line x1="92" y1="79" x2="210" y2="79" stroke={palette.tracePrimary} strokeWidth="5" opacity="0.95" />
          <line x1="210" y1="79" x2="330" y2="79" stroke={palette.tracePrimary} strokeWidth="3.5" opacity="0.55" />
          <line x1="330" y1="79" x2="428" y2="79" stroke={palette.tracePrimary} strokeWidth="2" opacity="0.3" />

          <rect x="20" y="60" width="60" height="38" rx="6" fill={isLight ? '#0369a1' : '#0e7490'} />
          <text x="50" y="83" textAnchor="middle" fill="#ffffff" fontSize="12" fontWeight="600">
            Laser
          </text>
          <text x="50" y="116" textAnchor="middle" fill={mutedText} fontSize="11.5">
            0 dBm
          </text>

          <rect x="442" y="60" width="78" height="38" rx="6" fill={boxFill} stroke={boxStroke} />
          <text x="481" y="83" textAnchor="middle" fill={primaryText} fontSize="12" fontWeight="600">
            Receiver
          </text>
          <text x="481" y="116" textAnchor="middle" fill={mutedText} fontSize="11.5">
            Boost &amp; Read
          </text>

          <text x="260" y="44" textAnchor="middle" fill={cyanLabel} fontSize="12" fontWeight="600">
            Total Fiber Loss = Attenuation (dB/km) × {fiberLengthKm} km
          </text>
          <text x="260" y="138" textAnchor="middle" fill={mutedText} fontSize="12">
            Longer span dims the light beam → lowers Optical Signal-to-Noise Ratio (OSNR)
          </text>
        </svg>
      </div>
    );
  }

  if (applicationId === 'app-wireless-mimo') {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-5 min-w-0 shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-xs sm:text-sm uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
            Visual Concept · Focused Array Beam &amp; Building Echoes
          </span>
          <span className="font-mono text-xs sm:text-sm text-slate-700 dark:text-slate-300 tabular-nums">
            {antennaCount} Antennas
          </span>
        </div>
        <svg
          viewBox="0 0 540 165"
          className="w-full h-auto"
          role="img"
          aria-label="Diagram showing cell tower focusing a directional beam toward a phone while a building reflects a delayed multipath echo"
        >
          <rect x="0" y="0" width="540" height="165" rx="8" fill={canvasBg} />
          {/* Tower */}
          <line x1="60" y1="35" x2="48" y2="140" stroke={palette.tick} strokeWidth="2.5" />
          <line x1="60" y1="35" x2="72" y2="140" stroke={palette.tick} strokeWidth="2.5" />
          <rect x="46" y="26" width="28" height="14" rx="2" fill={palette.tracePrimary} />
          <text x="60" y="155" textAnchor="middle" fill={primaryText} fontSize="11.5" fontWeight="600">
            {antennaCount}-Ant Tower
          </text>

          {/* Focused Beam */}
          <polygon points="74,33 438,85 438,118" fill={palette.tracePrimary} opacity={isLight ? '0.16' : '0.22'} />
          <line x1="74" y1="33" x2="438" y2="102" stroke={palette.tracePrimary} strokeWidth="2.4" />
          <text x="255" y="54" textAnchor="middle" fill={cyanLabel} fontSize="12" fontWeight="600">
            Focused Array Beam (+10·log10({antennaCount}) dB gain)
          </text>

          {/* Building & Multipath */}
          <rect x="230" y="106" width="58" height="44" fill={boxFill} stroke={boxStroke} />
          <text x="259" y="132" textAnchor="middle" fill={mutedText} fontSize="11.5">
            Building
          </text>
          <polyline
            points="74,38 230,112 438,105"
            fill="none"
            stroke={amberColor}
            strokeWidth="1.8"
            strokeDasharray="4 4"
          />
          <text x="354" y="148" textAnchor="middle" fill={amberColor} fontSize="11.5" fontWeight="600">
            Delayed Multipath Echo (τ_rms)
          </text>

          {/* Phone */}
          <rect x="444" y="86" width="22" height="36" rx="4" fill={palette.traceSecondary} />
          <text x="455" y="138" textAnchor="middle" fill={primaryText} fontSize="12" fontWeight="600">
            Phone
          </text>
        </svg>
      </div>
    );
  }

  if (applicationId === 'app-am-fm-broadcast') {
    const overMod = amModulationIndex > 1;
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-5 min-w-0 shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-xs sm:text-sm uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
            Visual Concept · AM Envelope Height vs. FM Constant Height
          </span>
          <span className="font-mono text-xs sm:text-sm text-slate-700 dark:text-slate-300 tabular-nums">
            AM μ = {amModulationIndex.toFixed(2)} {overMod ? '(Over-modulated!)' : '(Clean envelope)'}
          </span>
        </div>
        <svg
          viewBox="0 0 540 145"
          className="w-full h-auto"
          role="img"
          aria-label="Comparison diagram showing AM changing carrier wave height while FM keeps height constant and varies wave spacing"
        >
          <rect x="0" y="0" width="540" height="145" rx="8" fill={canvasBg} />
          <text x="20" y="27" fill={cyanLabel} fontSize="12" fontWeight="600">
            AM: Audio controls outer wave height (μ = Am / Ac)
          </text>
          <path
            d="M 20 58 Q 80 30 140 58 T 260 58"
            fill="none"
            stroke={overMod ? dangerColor : palette.tracePrimary}
            strokeWidth="2.2"
          />
          <path
            d="M 20 58 Q 80 86 140 58 T 260 58"
            fill="none"
            stroke={overMod ? dangerColor : palette.tracePrimary}
            strokeWidth="2.2"
            strokeDasharray="3 3"
          />
          <text x="20" y="114" fill={palette.traceMessage} fontSize="12" fontWeight="600">
            FM: Wave height stays constant; spacing squeezes &amp; stretches
          </text>
          <path
            d="M 285 75 Q 295 45 305 75 T 325 75 T 340 75 T 350 75 T 360 75 T 370 75 T 388 75 T 412 75 T 440 75 T 465 75 T 485 75 T 505 75"
            fill="none"
            stroke={palette.traceMessage}
            strokeWidth="2.4"
          />
          <line x1="285" y1="59" x2="515" y2="59" stroke={palette.axis} strokeDasharray="3 3" />
          <line x1="285" y1="91" x2="515" y2="91" stroke={palette.axis} strokeDasharray="3 3" />
        </svg>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-5 min-w-0 shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-xs sm:text-sm uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
          Visual Concept · Analog Wave to Digital Steps (ADC)
        </span>
        <span className="font-mono text-xs sm:text-sm text-slate-700 dark:text-slate-300 tabular-nums">
          {adcBits}-bit ADC ({Math.pow(2, adcBits).toLocaleString()} steps)
        </span>
      </div>
      <svg
        viewBox="0 0 540 150"
        className="w-full h-auto"
        role="img"
        aria-label="Diagram showing a smooth incoming radio wave being snapped into discrete stair-steps by an Analog-to-Digital Converter"
      >
        <rect x="0" y="0" width="540" height="150" rx="8" fill={canvasBg} />
        <path
          d="M 30 95 C 90 25, 160 25, 220 95 C 280 140, 350 140, 410 75"
          fill="none"
          stroke={palette.tick}
          strokeWidth="2.2"
          strokeDasharray="4 4"
        />
        <polyline
          points="30,95 60,95 60,65 95,65 95,45 140,45 140,65 180,65 180,95 220,95 220,115 265,115 265,125 320,125 320,110 365,110 365,85 410,85"
          fill="none"
          stroke={palette.tracePrimary}
          strokeWidth="2.6"
        />
        <text x="270" y="25" textAnchor="middle" fill={cyanLabel} fontSize="12" fontWeight="600">
          Dashed = Smooth Radio Wave · Solid = {adcBits}-bit Quantized Steps
        </text>
        <text x="270" y="140" textAnchor="middle" fill={mutedText} fontSize="11.5">
          More bits = smaller stair-steps = lower digital rounding noise (SQNR = 6.02·N + 1.76 dB)
        </text>
      </svg>
    </div>
  );
}
