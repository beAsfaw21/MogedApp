import { useMemo } from 'react';
import type { QuizVisualKind, QuizVisualSpec } from '../../types/quiz';

interface QuizVisualFigureProps {
  visual: QuizVisualSpec;
}

function buildPolyline(points: Array<[number, number]>): string {
  return points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
}

function renderDiagram(kind: QuizVisualKind) {
  switch (kind) {
    case 'impulse-response-causal': {
      const pts: Array<[number, number]> = [[20, 108], [130, 108], [130, 26]];
      for (let i = 1; i <= 40; i++) {
        const u = i / 40;
        const x = 130 + u * 230;
        const y = 108 - 82 * Math.exp(-3.4 * u);
        pts.push([x, y]);
      }
      return (
        <>
          <line x1="20" y1="108" x2="375" y2="108" stroke="var(--ml-border-strong)" strokeWidth="1.2" />
          <line x1="130" y1="16" x2="130" y2="122" stroke="var(--ml-border-strong)" strokeWidth="1.2" />
          <polyline fill="none" stroke="var(--ml-accent)" strokeWidth="2.5" strokeLinejoin="round" points={buildPolyline(pts)} />
          <circle cx="130" cy="26" r="3.5" fill="var(--ml-accent)" />
          <text x="137" y="25" fontSize="11" fill="var(--ml-text-secondary)" fontFamily="var(--font-mono)">h(0+) = 1</text>
          <text x="58" y="100" fontSize="10.5" fill="var(--ml-text-muted)" fontFamily="var(--font-mono)">h(t) = 0</text>
          <text x="358" y="124" fontSize="11" fill="var(--ml-text-muted)" fontFamily="var(--font-mono)">t</text>
          <text x="122" y="124" fontSize="11" fill="var(--ml-text-muted)" fontFamily="var(--font-mono)">0</text>
        </>
      );
    }

    case 'square-gibbs': {
      const ideal: Array<[number, number]> = [
        [20, 96], [110, 96], [110, 34], [270, 34], [270, 96], [360, 96],
      ];
      const approx: Array<[number, number]> = [];
      for (let i = 0; i <= 180; i++) {
        const t = i / 180;
        const x = 20 + t * 340;
        const phase = (t - 0.265) * 2 * Math.PI / 0.94;
        let sum = 0;
        for (let k = 1; k <= 15; k += 2) {
          sum += Math.sin(k * phase) / k;
        }
        const val = (4 / Math.PI) * sum;
        const y = 65 - val * 30;
        approx.push([x, y]);
      }
      return (
        <>
          <line x1="20" y1="65" x2="375" y2="65" stroke="var(--ml-border)" strokeDasharray="3 3" strokeWidth="1" />
          <polyline fill="none" stroke="var(--ml-text-muted)" strokeWidth="1.5" strokeDasharray="4 3" points={buildPolyline(ideal)} />
          <polyline fill="none" stroke="var(--ml-accent)" strokeWidth="2.2" points={buildPolyline(approx)} />
          <circle cx="118" cy="27" r="9" fill="none" stroke="#f59e0b" strokeWidth="1.8" strokeDasharray="2 2" />
          <text x="132" y="24" fontSize="10.5" fill="#f59e0b" fontFamily="var(--font-mono)" fontWeight="600">~9% overshoot</text>
          <text x="24" y="24" fontSize="10" fill="var(--ml-text-muted)" fontFamily="var(--font-mono)">Ideal vs. N-harmonic sum</text>
        </>
      );
    }

    case 'rect-sinc-spectrum': {
      const pts: Array<[number, number]> = [];
      for (let i = 0; i <= 200; i++) {
        const u = (i / 200) * 6 - 3; // -3 to +3 (in units of 1/tau)
        const sinc = Math.abs(u) < 1e-4 ? 1 : Math.abs(Math.sin(Math.PI * u) / (Math.PI * u));
        const x = 20 + (i / 200) * 340;
        const y = 104 - sinc * 78;
        pts.push([x, y]);
      }
      return (
        <>
          <line x1="20" y1="104" x2="370" y2="104" stroke="var(--ml-border-strong)" strokeWidth="1.2" />
          <line x1="190" y1="16" x2="190" y2="114" stroke="var(--ml-border)" strokeDasharray="3 3" strokeWidth="1" />
          <polyline fill="none" stroke="var(--ml-accent)" strokeWidth="2.4" points={buildPolyline(pts)} />
          <circle cx="246.7" cy="104" r="3.2" fill="#f59e0b" />
          <circle cx="133.3" cy="104" r="3.2" fill="#f59e0b" />
          <text x="186" y="121" fontSize="10.5" fill="var(--ml-text-muted)" fontFamily="var(--font-mono)">0</text>
          <text x="234" y="121" fontSize="10.5" fill="#f59e0b" fontFamily="var(--font-mono)">+1/τ</text>
          <text x="117" y="121" fontSize="10.5" fill="#f59e0b" fontFamily="var(--font-mono)">−1/τ</text>
          <text x="348" y="121" fontSize="10.5" fill="var(--ml-text-muted)" fontFamily="var(--font-mono)">f</text>
          <text x="198" y="27" fontSize="10.5" fill="var(--ml-text-secondary)" fontFamily="var(--font-mono)">|X(f)|</text>
        </>
      );
    }

    case 'hilbert-quadrature': {
      return (
        <>
          {/* Left: Real X(f) */}
          <text x="58" y="20" fontSize="10.5" fill="var(--ml-text-secondary)" fontFamily="var(--font-mono)" fontWeight="600">Real |X(f)|</text>
          <line x1="20" y1="98" x2="175" y2="98" stroke="var(--ml-border-strong)" strokeWidth="1.2" />
          <line x1="97" y1="28" x2="97" y2="104" stroke="var(--ml-border)" strokeDasharray="3 3" strokeWidth="1" />
          <line x1="57" y1="98" x2="57" y2="56" stroke="var(--ml-indigo)" strokeWidth="3" />
          <polygon points="53,58 57,49 61,58" fill="var(--ml-indigo)" />
          <line x1="137" y1="98" x2="137" y2="56" stroke="var(--ml-indigo)" strokeWidth="3" />
          <polygon points="133,58 137,49 141,58" fill="var(--ml-indigo)" />
          <text x="45" y="114" fontSize="10" fill="var(--ml-text-muted)" fontFamily="var(--font-mono)">−fm</text>
          <text x="93" y="114" fontSize="10" fill="var(--ml-text-muted)" fontFamily="var(--font-mono)">0</text>
          <text x="126" y="114" fontSize="10" fill="var(--ml-text-muted)" fontFamily="var(--font-mono)">+fm</text>
          <text x="143" y="54" fontSize="9.5" fill="var(--ml-indigo-text)" fontFamily="var(--font-mono)">A/2</text>
          <text x="27" y="54" fontSize="9.5" fill="var(--ml-indigo-text)" fontFamily="var(--font-mono)">A/2</text>

          {/* Divider arrow */}
          <text x="184" y="68" fontSize="14" fill="var(--ml-text-muted)">→</text>

          {/* Right: Analytic Z(f) */}
          <text x="235" y="20" fontSize="10.5" fill="var(--ml-accent-text)" fontFamily="var(--font-mono)" fontWeight="600">Analytic |Z(f)|</text>
          <line x1="210" y1="98" x2="368" y2="98" stroke="var(--ml-border-strong)" strokeWidth="1.2" />
          <line x1="289" y1="28" x2="289" y2="104" stroke="var(--ml-border)" strokeDasharray="3 3" strokeWidth="1" />
          <line x1="329" y1="98" x2="329" y2="34" stroke="var(--ml-accent)" strokeWidth="3" />
          <polygon points="325,36 329,27 333,36" fill="var(--ml-accent)" />
          <text x="236" y="114" fontSize="10" fill="var(--ml-text-muted)" fontFamily="var(--font-mono)">−fm</text>
          <text x="285" y="114" fontSize="10" fill="var(--ml-text-muted)" fontFamily="var(--font-mono)">0</text>
          <text x="318" y="114" fontSize="10" fill="var(--ml-text-muted)" fontFamily="var(--font-mono)">+fm</text>
          <text x="336" y="42" fontSize="9.5" fill="var(--ml-accent-text)" fontFamily="var(--font-mono)" fontWeight="600">A</text>
          <text x="241" y="90" fontSize="9.5" fill="var(--ml-text-muted)" fontFamily="var(--font-mono)">0</text>
        </>
      );
    }

    case 'am-overmod-envelope': {
      const wave: Array<[number, number]> = [];
      const envTop: Array<[number, number]> = [];
      for (let i = 0; i <= 240; i++) {
        const u = i / 240;
        const x = 18 + u * 344;
        const env = 1 + 1.45 * Math.cos(2 * Math.PI * 1.5 * u);
        const carrier = Math.cos(2 * Math.PI * 22 * u);
        wave.push([x, 66 - env * carrier * 20]);
        envTop.push([x, 66 - Math.abs(env) * 20]);
      }
      return (
        <>
          <line x1="18" y1="66" x2="364" y2="66" stroke="var(--ml-border)" strokeDasharray="3 3" strokeWidth="1" />
          <polyline fill="none" stroke="var(--ml-accent)" strokeWidth="1.5" opacity="0.88" points={buildPolyline(wave)} />
          <polyline fill="none" stroke="#f59e0b" strokeWidth="2.1" strokeDasharray="4 2" points={buildPolyline(envTop)} />
          <text x="20" y="20" fontSize="10" fill="#f59e0b" fontFamily="var(--font-mono)" fontWeight="600">Rectifier output |1 + μ·m(t)| folds upward</text>
          <text x="19" y="122" fontSize="10" fill="var(--ml-text-muted)" fontFamily="var(--font-mono)">Zero-crossing phase reversals occur when μ &gt; 1.0</text>
        </>
      );
    }

    case 'am-normal-envelope':
    case 'am-vs-fm-envelope': {
      const amWave: Array<[number, number]> = [];
      const fmWave: Array<[number, number]> = [];
      for (let i = 0; i <= 240; i++) {
        const u = i / 240;
        const x = 20 + u * 340;
        const m = Math.cos(2 * Math.PI * 2 * u);
        const am = (1 + 0.72 * m) * Math.cos(2 * Math.PI * 20 * u);
        const fm = Math.cos(2 * Math.PI * 18 * u + 4.0 * Math.sin(2 * Math.PI * 2 * u));
        amWave.push([x, 34 - am * 12]);
        fmWave.push([x, 96 - fm * 19]);
      }
      return (
        <>
          <text x="20" y="16" fontSize="10" fill="var(--ml-indigo-text)" fontFamily="var(--font-mono)" fontWeight="600">AM (varying envelope)</text>
          <polyline fill="none" stroke="var(--ml-indigo)" strokeWidth="1.6" points={buildPolyline(amWave)} />
          <line x1="20" y1="62" x2="360" y2="62" stroke="var(--ml-border-subtle)" strokeWidth="1" />
          <text x="20" y="75" fontSize="10" fill="var(--ml-accent-text)" fontFamily="var(--font-mono)" fontWeight="600">FM (constant envelope, varying frequency)</text>
          <line x1="20" y1="77" x2="360" y2="77" stroke="var(--ml-accent)" strokeDasharray="3 3" strokeWidth="1" opacity="0.55" />
          <line x1="20" y1="115" x2="360" y2="115" stroke="var(--ml-accent)" strokeDasharray="3 3" strokeWidth="1" opacity="0.55" />
          <polyline fill="none" stroke="var(--ml-accent)" strokeWidth="1.8" points={buildPolyline(fmWave)} />
        </>
      );
    }

    case 'dsb-sc-spectrum': {
      return (
        <>
          <line x1="24" y1="100" x2="360" y2="100" stroke="var(--ml-border-strong)" strokeWidth="1.2" />
          <polygon points="105,100 185,38 185,100" fill="var(--ml-accent)" opacity="0.28" stroke="var(--ml-accent)" strokeWidth="2" />
          <polygon points="195,100 195,38 275,100" fill="var(--ml-accent)" opacity="0.28" stroke="var(--ml-accent)" strokeWidth="2" />
          <line x1="190" y1="100" x2="190" y2="28" stroke="var(--ml-text-muted)" strokeDasharray="3 3" strokeWidth="1.2" />
          <text x="128" y="88" fontSize="10" fill="var(--ml-accent-text)" fontFamily="var(--font-mono)" fontWeight="600">LSB</text>
          <text x="218" y="88" fontSize="10" fill="var(--ml-accent-text)" fontFamily="var(--font-mono)" fontWeight="600">USB</text>
          <text x="166" y="23" fontSize="10" fill="var(--ml-text-muted)" fontFamily="var(--font-mono)">No carrier</text>
          <text x="88" y="118" fontSize="10" fill="var(--ml-text-muted)" fontFamily="var(--font-mono)">fc−W</text>
          <text x="184" y="118" fontSize="10" fill="var(--ml-text-secondary)" fontFamily="var(--font-mono)">fc</text>
          <text x="262" y="118" fontSize="10" fill="var(--ml-text-muted)" fontFamily="var(--font-mono)">fc+W</text>
        </>
      );
    }

    case 'ssb-usb-spectrum': {
      return (
        <>
          <line x1="24" y1="100" x2="360" y2="100" stroke="var(--ml-border-strong)" strokeWidth="1.2" />
          <line x1="190" y1="100" x2="190" y2="28" stroke="var(--ml-border)" strokeDasharray="3 3" strokeWidth="1.2" />
          <polygon points="190,100 190,34 275,100" fill="var(--ml-accent)" opacity="0.32" stroke="var(--ml-accent)" strokeWidth="2.2" />
          <text x="208" y="86" fontSize="10.5" fill="var(--ml-accent-text)" fontFamily="var(--font-mono)" fontWeight="600">USB only</text>
          <text x="90" y="90" fontSize="10" fill="var(--ml-text-muted)" fontFamily="var(--font-mono)">Suppressed</text>
          <text x="184" y="118" fontSize="10" fill="var(--ml-text-secondary)" fontFamily="var(--font-mono)">fc</text>
          <text x="261" y="118" fontSize="10" fill="var(--ml-text-muted)" fontFamily="var(--font-mono)">fc+W</text>
          <text x="195" y="25" fontSize="10" fill="var(--ml-text-muted)" fontFamily="var(--font-mono)">B_T = W</text>
        </>
      );
    }

    case 'vsb-filter-shape': {
      const shape: Array<[number, number]> = [
        [30, 102], [130, 102], [190, 62], [240, 28], [320, 28], [350, 102],
      ];
      return (
        <>
          <line x1="20" y1="102" x2="368" y2="102" stroke="var(--ml-border-strong)" strokeWidth="1.2" />
          <line x1="185" y1="18" x2="185" y2="108" stroke="var(--ml-border)" strokeDasharray="3 3" strokeWidth="1.2" />
          <polyline fill="none" stroke="var(--ml-accent)" strokeWidth="2.5" strokeLinejoin="round" points={buildPolyline(shape)} />
          <circle cx="185" cy="65" r="3.8" fill="#f59e0b" />
          <text x="135" y="61" fontSize="10" fill="#f59e0b" fontFamily="var(--font-mono)" fontWeight="600">H(fc)=0.5</text>
          <text x="112" y="119" fontSize="10" fill="var(--ml-text-muted)" fontFamily="var(--font-mono)">fc−fv</text>
          <text x="178" y="119" fontSize="10" fill="var(--ml-text-secondary)" fontFamily="var(--font-mono)">fc</text>
          <text x="225" y="119" fontSize="10" fill="var(--ml-text-muted)" fontFamily="var(--font-mono)">fc+fv</text>
          <text x="307" y="119" fontSize="10" fill="var(--ml-text-muted)" fontFamily="var(--font-mono)">fc+W</text>
          <text x="25" y="34" fontSize="10" fill="var(--ml-text-muted)" fontFamily="var(--font-mono)">1.0</text>
          <line x1="20" y1="28" x2="236" y2="28" stroke="var(--ml-border-subtle)" strokeDasharray="2 2" strokeWidth="1" />
        </>
      );
    }

    case 'fm-bessel-null': {
      const bars = [
        { x: 64, h: 14, label: '−4fm' },
        { x: 96, h: 28, label: '−3fm' },
        { x: 128, h: 58, label: '−2fm' },
        { x: 160, h: 74, label: '−fm' },
        { x: 190, h: 0, label: 'fc' },
        { x: 220, h: 74, label: '+fm' },
        { x: 252, h: 58, label: '+2fm' },
        { x: 284, h: 28, label: '+3fm' },
        { x: 316, h: 14, label: '+4fm' },
      ];
      return (
        <>
          <line x1="26" y1="100" x2="354" y2="100" stroke="var(--ml-border-strong)" strokeWidth="1.2" />
          {bars.map((b) =>
            b.h > 0 ? (
              <g key={b.label}>
                <line x1={b.x} y1="100" x2={b.x} y2={100 - b.h} stroke="var(--ml-accent)" strokeWidth="5" strokeLinecap="round" />
                <text x={b.x} y="116" textAnchor="middle" fontSize="9.5" fill="var(--ml-text-muted)" fontFamily="var(--font-mono)">{b.label}</text>
              </g>
            ) : (
              <g key={b.label}>
                <circle cx={b.x} cy="100" r="4" fill="#f59e0b" />
                <text x={b.x} y="88" textAnchor="middle" fontSize="10" fill="#f59e0b" fontFamily="var(--font-mono)" fontWeight="600">J₀(β)≈0</text>
                <text x={b.x} y="116" textAnchor="middle" fontSize="9.5" fill="var(--ml-text-secondary)" fontFamily="var(--font-mono)" fontWeight="600">{b.label}</text>
              </g>
            )
          )}
        </>
      );
    }

    case 'superhet-image-spectrum': {
      return (
        <>
          <line x1="26" y1="100" x2="356" y2="100" stroke="var(--ml-border-strong)" strokeWidth="1.2" />
          {/* Desired fc */}
          <rect x="78" y="42" width="24" height="58" rx="3" fill="var(--ml-accent)" opacity="0.35" stroke="var(--ml-accent)" strokeWidth="2" />
          <text x="90" y="116" textAnchor="middle" fontSize="10" fill="var(--ml-accent-text)" fontFamily="var(--font-mono)" fontWeight="600">fc</text>
          <text x="90" y="34" textAnchor="middle" fontSize="9.5" fill="var(--ml-accent-text)" fontFamily="var(--font-mono)">Desired</text>
          {/* LO */}
          <line x1="190" y1="100" x2="190" y2="30" stroke="var(--ml-indigo)" strokeWidth="2.8" />
          <polygon points="186,33 190,23 194,33" fill="var(--ml-indigo)" />
          <text x="190" y="116" textAnchor="middle" fontSize="10" fill="var(--ml-indigo-text)" fontFamily="var(--font-mono)" fontWeight="600">f_LO</text>
          {/* Image */}
          <rect x="278" y="48" width="24" height="52" rx="3" fill="#f59e0b" opacity="0.28" stroke="#f59e0b" strokeWidth="2" />
          <text x="290" y="116" textAnchor="middle" fontSize="10" fill="#f59e0b" fontFamily="var(--font-mono)" fontWeight="600">f_img</text>
          <text x="290" y="40" textAnchor="middle" fontSize="9.5" fill="#f59e0b" fontFamily="var(--font-mono)">Image</text>
          {/* Spacing annotations */}
          <text x="140" y="68" textAnchor="middle" fontSize="9.5" fill="var(--ml-text-muted)" fontFamily="var(--font-mono)">← f_IF →</text>
          <text x="240" y="68" textAnchor="middle" fontSize="9.5" fill="var(--ml-text-muted)" fontFamily="var(--font-mono)">← f_IF →</text>
        </>
      );
    }

    case 'awgn-psd-bandpass': {
      return (
        <>
          <line x1="20" y1="100" x2="365" y2="100" stroke="var(--ml-border-strong)" strokeWidth="1.2" />
          <line x1="192" y1="16" x2="192" y2="112" stroke="var(--ml-border)" strokeDasharray="3 3" strokeWidth="1" />
          <rect x="64" y="54" width="66" height="46" fill="var(--ml-accent)" opacity="0.3" stroke="var(--ml-accent)" strokeWidth="2" />
          <rect x="254" y="54" width="66" height="46" fill="var(--ml-accent)" opacity="0.3" stroke="var(--ml-accent)" strokeWidth="2" />
          <line x1="20" y1="54" x2="365" y2="54" stroke="var(--ml-text-muted)" strokeDasharray="3 3" strokeWidth="1" opacity="0.5" />
          <text x="197" y="48" fontSize="10" fill="var(--ml-text-secondary)" fontFamily="var(--font-mono)">N₀/2</text>
          <text x="97" y="81" textAnchor="middle" fontSize="10" fill="var(--ml-accent-text)" fontFamily="var(--font-mono)" fontWeight="600">width B</text>
          <text x="287" y="81" textAnchor="middle" fontSize="10" fill="var(--ml-accent-text)" fontFamily="var(--font-mono)" fontWeight="600">width B</text>
          <text x="97" y="116" textAnchor="middle" fontSize="10" fill="var(--ml-text-muted)" fontFamily="var(--font-mono)">−fc</text>
          <text x="192" y="116" textAnchor="middle" fontSize="10" fill="var(--ml-text-muted)" fontFamily="var(--font-mono)">0</text>
          <text x="287" y="116" textAnchor="middle" fontSize="10" fill="var(--ml-text-muted)" fontFamily="var(--font-mono)">+fc</text>
        </>
      );
    }

    case 'fm-threshold-knee': {
      const pts: Array<[number, number]> = [
        [45, 108], [95, 99], [130, 82], [156, 56], [190, 44], [260, 31], [340, 18],
      ];
      return (
        <>
          <line x1="36" y1="108" x2="358" y2="108" stroke="var(--ml-border-strong)" strokeWidth="1.2" />
          <line x1="36" y1="16" x2="36" y2="108" stroke="var(--ml-border-strong)" strokeWidth="1.2" />
          <line x1="156" y1="16" x2="156" y2="108" stroke="#f59e0b" strokeDasharray="3 3" strokeWidth="1.5" />
          <polyline fill="none" stroke="var(--ml-accent)" strokeWidth="2.5" strokeLinejoin="round" points={buildPolyline(pts)} />
          <circle cx="156" cy="56" r="4.5" fill="#f59e0b" />
          <text x="163" y="29" fontSize="10" fill="#f59e0b" fontFamily="var(--font-mono)" fontWeight="600">Threshold (~10 dB)</text>
          <text x="242" y="62" fontSize="9.5" fill="var(--ml-accent-text)" fontFamily="var(--font-mono)">Linear FM gain</text>
          <text x="48" y="90" fontSize="9.5" fill="var(--ml-text-muted)" fontFamily="var(--font-mono)">Click collapse</text>
          <text x="305" y="122" fontSize="10" fill="var(--ml-text-muted)" fontFamily="var(--font-mono)">CNR (dB)</text>
          <text x="42" y="25" fontSize="10" fill="var(--ml-text-muted)" fontFamily="var(--font-mono)">SNR_o</text>
        </>
      );
    }

    case 'pre-emphasis-curve': {
      const pre: Array<[number, number]> = [];
      const de: Array<[number, number]> = [];
      for (let i = 0; i <= 100; i++) {
        const u = i / 100;
        const x = 36 + u * 316;
        const ratio = u * 4.2;
        const db = 10 * Math.log10(1 + ratio * ratio); // 0 to ~12.7 dB
        pre.push([x, 62 - db * 2.8]);
        de.push([x, 62 + db * 2.8]);
      }
      return (
        <>
          <line x1="36" y1="62" x2="356" y2="62" stroke="var(--ml-border)" strokeDasharray="3 3" strokeWidth="1.2" />
          <line x1="36" y1="16" x2="36" y2="108" stroke="var(--ml-border-strong)" strokeWidth="1.2" />
          <polyline fill="none" stroke="var(--ml-accent)" strokeWidth="2.3" points={buildPolyline(pre)} />
          <polyline fill="none" stroke="var(--ml-indigo)" strokeWidth="2.3" points={buildPolyline(de)} />
          <text x="230" y="26" fontSize="10" fill="var(--ml-accent-text)" fontFamily="var(--font-mono)" fontWeight="600">Pre-emphasis (Tx)</text>
          <text x="225" y="102" fontSize="10" fill="var(--ml-indigo-text)" fontFamily="var(--font-mono)" fontWeight="600">De-emphasis (Rx)</text>
          <text x="42" y="56" fontSize="9.5" fill="var(--ml-text-muted)" fontFamily="var(--font-mono)">0 dB net audio</text>
          <text x="115" y="119" fontSize="9.5" fill="var(--ml-text-muted)" fontFamily="var(--font-mono)">f₁ = 1/(2πτ)</text>
          <text x="335" y="119" fontSize="10" fill="var(--ml-text-muted)" fontFamily="var(--font-mono)">f</text>
        </>
      );
    }
  }
}

export function QuizVisualFigure({ visual }: QuizVisualFigureProps) {
  const diagram = useMemo(() => renderDiagram(visual.kind), [visual.kind]);

  return (
    <figure className="ml-plot rounded-xl border p-3 sm:p-4">
      <svg
        viewBox="0 0 380 130"
        className="w-full max-w-[460px] mx-auto h-auto block"
        role="img"
        aria-label={visual.altText}
      >
        {diagram}
      </svg>
      <figcaption className="mt-2 text-center font-mono text-[11px] sm:text-xs text-[var(--ml-text-muted)]">
        {visual.caption}
      </figcaption>
    </figure>
  );
}
