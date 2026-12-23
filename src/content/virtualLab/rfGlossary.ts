export type RfGlossaryCategory = 'transmission-line' | 'two-port';

export interface RfGlossaryEntry {
  id: string;
  term: string;
  symbol?: string;
  category: RfGlossaryCategory;
  plainDefinition: string;
  physicalExplanation: string;
  equation?: string;
  units?: string;
  practicalInterpretation: string;
  commonMisconception: string;
  tags: string[];
}

/**
 * Pure educational RF glossary covering Transmission-Line and Two-Port S-Parameter terms.
 * Strictly decoupled from React UI and numerical RF solvers.
 */
export const RF_GLOSSARY_ENTRIES: readonly RfGlossaryEntry[] = [
  // ── Transmission Line (9 entries) ──────────────────────────────────
  {
    id: 'characteristic-impedance',
    term: 'Characteristic Impedance',
    symbol: 'Z₀',
    category: 'transmission-line',
    plainDefinition:
      'The natural voltage-to-current ratio of a wave traveling forward along an infinitely long cable or trace.',
    physicalExplanation:
      'Set by the line geometry and dielectric material (distributed inductance L′ and capacitance C′), not by the length of the cable. A uniform lossless line looks like a constant resistance Z₀ to a single traveling wave.',
    equation: 'Z₀ = √((R′ + jωL′) / (G′ + jωC′))  →  √(L′/C′) when lossless',
    units: 'Ω (ohms)',
    practicalInterpretation:
      'Most RF lab equipment and coax cables use 50 Ω (75 Ω for video/TV). Matching your load to Z₀ prevents reflections.',
    commonMisconception:
      'Z₀ is not a DC resistance you can measure with an ohmmeter across an open piece of coax.',
    tags: ['z0', 'impedance', 'coax', 'tem', '50 ohm', 'line'],
  },
  {
    id: 'reflection-coefficient',
    term: 'Reflection Coefficient',
    symbol: 'Γ',
    category: 'transmission-line',
    plainDefinition:
      'Measures what fraction of a wave bounces back from a mismatched load compared with the wave sent toward it.',
    physicalExplanation:
      'It is a complex number with both magnitude |Γ| (strength of bounce-back) and angle ∠Γ (phase shift upon reflection). For passive loads with real Z₀, |Γ| always lies between 0 and 1.',
    equation: 'Γ_L = (Z_L − Z₀) / (Z_L + Z₀) = V⁻ / V⁺',
    units: 'Dimensionless (complex)',
    practicalInterpretation:
      'Γ = 0 (center of Smith chart) means a perfect match with zero reflection. |Γ| = 1 (outer circle) means 100% reflection (open, short, or pure reactance).',
    commonMisconception:
      'Reflected power is |Γ|², not |Γ|. So |Γ| = 0.5 reflects 25% of the power, not 50%.',
    tags: ['gamma', 'reflection', 'smith', 'mismatch', 'bounce'],
  },
  {
    id: 'incident-reflected-waves',
    term: 'Incident and Reflected Waves',
    symbol: 'V⁺, V⁻',
    category: 'transmission-line',
    plainDefinition:
      'The forward-traveling wave heading toward the load (incident) and the backward-traveling wave bouncing back toward the source (reflected).',
    physicalExplanation:
      'At any spot along a transmission line, the total voltage is the sum of V⁺ and V⁻ while the current is the difference divided by Z₀. When the load differs from Z₀, a reflected wave must appear to satisfy Ohm’s law at the load.',
    equation: 'V(z) = V⁺ e^(−γz) + V⁻ e^(+γz)',
    units: 'V (phasor amplitude)',
    practicalInterpretation:
      'Zero reflected wave (V⁻ = 0) means all energy moves cleanly forward to the load.',
    commonMisconception:
      'The forward and backward waves are not separate wires—they coexist and interfere on the same conductor.',
    tags: ['forward', 'backward', 'traveling wave', 'v+', 'v-'],
  },
  {
    id: 'standing-waves',
    term: 'Standing Waves',
    symbol: '|V(z)|',
    category: 'transmission-line',
    plainDefinition:
      'A stationary ripple pattern of voltage highs and lows along the cable caused when forward and reflected waves interfere.',
    physicalExplanation:
      'Where V⁺ and V⁻ add in phase you get a voltage maximum (antinode); where they cancel out of phase you get a minimum (node). Adjacent maxima are spaced exactly half a wavelength (λ/2) apart.',
    equation: 'Spacing between adjacent maxima = λ / 2',
    units: 'V (magnitude profile vs position)',
    practicalInterpretation:
      'A flat standing-wave line means a matched load; tall peaks and deep valleys warn of a strong mismatch and possible high-voltage stress.',
    commonMisconception:
      'A standing wave does not mean energy stopped moving entirely—it shows interference between opposite-moving waves.',
    tags: ['swr', 'node', 'antinode', 'interference', 'wavelength'],
  },
  {
    id: 'vswr',
    term: 'VSWR (Voltage Standing Wave Ratio)',
    symbol: 'VSWR',
    category: 'transmission-line',
    plainDefinition:
      'The ratio of the highest voltage peak to the lowest voltage valley along a transmission line.',
    physicalExplanation:
      'Quantifies how severe the standing-wave pattern is using a single positive real number between 1 and ∞.',
    equation: 'VSWR = |V|max / |V|min = (1 + |Γ|) / (1 − |Γ|)',
    units: 'Dimensionless (≥ 1 : 1)',
    practicalInterpretation:
      'VSWR = 1.0 is a perfect match. Values below 1.5–2.0 are commonly acceptable for many RF antennas and feedlines.',
    commonMisconception:
      'Lower is better—VSWR can never be less than 1 for passive loads.',
    tags: ['swr', 'standing wave ratio', 'mismatch', 'antenna'],
  },
  {
    id: 'return-loss',
    term: 'Return Loss',
    symbol: 'RL',
    category: 'transmission-line',
    plainDefinition:
      'Measures how many decibels weaker the reflected wave is than the incoming wave—larger numbers mean a better match.',
    physicalExplanation:
      'Expresses |Γ| on a logarithmic power scale so small reflections remain easy to read.',
    equation: 'RL = −20 log₁₀(|Γ|)  (dB)',
    units: 'dB (positive for passive loads)',
    practicalInterpretation:
      'RL = 10 dB means 10% of power reflects (VSWR ≈ 1.92). RL = 20 dB means only 1% reflects (VSWR ≈ 1.22).',
    commonMisconception:
      'Do not confuse a high return loss with high loss in the device—high return loss means almost NO power came back!',
    tags: ['rl', 'db', 'reflection', 'match', 's11'],
  },
  {
    id: 'electrical-length',
    term: 'Electrical Length',
    symbol: 'βl',
    category: 'transmission-line',
    plainDefinition:
      'How long a cable or trace looks in terms of signal wavelengths (or degrees/radians) rather than centimeters or inches.',
    physicalExplanation:
      'A short cable at 1 MHz acts like a tiny wire, while the same physical length at 1 GHz spans multiple wavelengths and rotates impedance strongly around the Smith chart.',
    equation: 'βl = (2π / λ) · l = (2π f / v_p) · l',
    units: 'Radians, degrees, or wavelengths (λ)',
    practicalInterpretation:
      'Every λ/2 (180°) returns you to the same impedance on a lossless line; a λ/4 (90°) section inverts impedance relative to Z₀².',
    commonMisconception:
      'Signal speed inside a cable is slower than light in vacuum (v_p = v_f · c), so electrical length depends on the dielectric material.',
    tags: ['wavelength', 'phase', 'beta', 'lambda', 'quarter-wave'],
  },
  {
    id: 'propagation-constant',
    term: 'Propagation Constant',
    symbol: 'γ',
    category: 'transmission-line',
    plainDefinition:
      'A complex number describing both how fast a wave fades with distance (attenuation) and how fast its phase shifts.',
    physicalExplanation:
      'Splits into a real attenuation constant α (loss per meter) and an imaginary phase constant β (radians per meter).',
    equation: 'γ = α + jβ = √((R′ + jωL′)(G′ + jωC′))',
    units: 'Np/m (real α), rad/m (imag β)',
    practicalInterpretation:
      'On an ideal lossless line, α = 0 so wave amplitude stays constant and only phase rotates with βl.',
    commonMisconception:
      'Attenuation α is in Nepers/meter in the exponential formula e^(−αz); multiply by 8.686 to convert Np/m to dB/m.',
    tags: ['gamma', 'alpha', 'beta', 'attenuation', 'phase constant'],
  },
  {
    id: 'input-impedance',
    term: 'Input Impedance',
    symbol: 'Z_in',
    category: 'transmission-line',
    plainDefinition:
      'The effective impedance a source sees looking into the start of a transmission line connected to a load.',
    physicalExplanation:
      'Because the line adds phase delay (and possibly loss) between the source and the load, the load impedance transforms smoothly as electrical length changes.',
    equation: 'Z_in = Z₀ · (Z_L + Z₀ tanh(γl)) / (Z₀ + Z_L tanh(γl))',
    units: 'Ω (ohms, complex)',
    practicalInterpretation:
      'A quarter-wave (λ/4) lossless line transforms a short circuit into an open circuit, and matches Z_in = Z₀² / Z_L.',
    commonMisconception:
      'Z_in equals Z_L only when the line is matched (Z_L = Z₀), electrically tiny (l ≪ λ), or an exact multiple of λ/2 (lossless).',
    tags: ['zin', 'transformed', 'quarter-wave', 'smith'],
  },

  // ── Two-Port Analysis (12 entries) ─────────────────────────────────
  {
    id: 's-parameters',
    term: 'S-Parameters (Scattering Matrix)',
    symbol: 'S',
    category: 'two-port',
    plainDefinition:
      'A table of four complex ratios describing how RF waves bounce off and pass through a two-port network.',
    physicalExplanation:
      'Measured using traveling power waves (a, b) with matched Z₀ terminations rather than open/short circuits, which makes them safe and accurate at high frequencies.',
    equation: 'b₁ = S₁₁a₁ + S₁₂a₂,   b₂ = S₂₁a₁ + S₂₂a₂',
    units: 'Dimensionless ratios (often displayed in dB & degrees)',
    practicalInterpretation:
      'Diagonal terms (S₁₁, S₂₂) measure reflections; off-diagonal terms (S₂₁, S₁₂) measure transmission.',
    commonMisconception:
      'S-parameters always depend on the chosen reference impedance Z₀ (typically 50 Ω) and frequency.',
    tags: ['scattering', 'matrix', 'two-port', 'vna', 'rf'],
  },
  {
    id: 's11',
    term: 'S₁₁ (Input Reflection Coefficient)',
    symbol: 'S₁₁',
    category: 'two-port',
    plainDefinition:
      'How much of the wave sent into Port 1 reflects straight back out of Port 1 when Port 2 is terminated in Z₀.',
    physicalExplanation:
      'Equals the input reflection coefficient Γ_in under a matched load on Port 2.',
    equation: 'S₁₁ = b₁ / a₁ |_(a₂ = 0)',
    units: 'Linear magnitude/phase or dB (20 log₁₀|S₁₁|)',
    practicalInterpretation:
      'Smaller |S₁₁| (more negative in dB, like −15 dB or −20 dB) means a better input match.',
    commonMisconception:
      'S₁₁ in dB is negative for passive networks; Return Loss is the positive magnitude (−S₁₁ dB).',
    tags: ['reflection', 'port 1', 'input match', 'return loss'],
  },
  {
    id: 's21',
    term: 'S₂₁ (Forward Transmission)',
    symbol: 'S₂₁',
    category: 'two-port',
    plainDefinition:
      'How much of the wave entering Port 1 makes it out of Port 2 when Port 2 is terminated in Z₀.',
    physicalExplanation:
      'Captures both amplitude gain/loss and phase delay through the network in the forward direction.',
    equation: 'S₂₁ = b₂ / a₁ |_(a₂ = 0)',
    units: 'Linear ratio or dB (20 log₁₀|S₂₁|)',
    practicalInterpretation:
      'An amplifier has |S₂₁| > 1 (> 0 dB); a passive cable, filter, or attenuator has |S₂₁| ≤ 1 (≤ 0 dB).',
    commonMisconception:
      '|S₂₁| is only exact transducer gain when both source and load equal Z₀; mismatches alter delivered gain.',
    tags: ['gain', 'forward', 'transmission', 'insertion loss'],
  },
  {
    id: 's12',
    term: 'S₁₂ (Reverse Transmission / Isolation)',
    symbol: 'S₁₂',
    category: 'two-port',
    plainDefinition:
      'How much of a wave sent backward into Port 2 leaks back out of Port 1 when Port 1 is matched to Z₀.',
    physicalExplanation:
      'Measures reverse coupling or isolation. In passive reciprocal parts (cables, resistors), S₁₂ = S₂₁.',
    equation: 'S₁₂ = b₁ / a₂ |_(a₁ = 0)',
    units: 'Linear ratio or dB (20 log₁₀|S₁₂|)',
    practicalInterpretation:
      'In amplifiers and isolators, a very small |S₁₂| (high reverse isolation) keeps output signals from feeding back to the input.',
    commonMisconception:
      'Assuming S₁₂ = S₂₁ always holds—amplifiers and isolators are non-reciprocal so S₁₂ ≠ S₂₁.',
    tags: ['reverse', 'isolation', 'feedback', 'port 2'],
  },
  {
    id: 's22',
    term: 'S₂₂ (Output Reflection Coefficient)',
    symbol: 'S₂₂',
    category: 'two-port',
    plainDefinition:
      'How much of a wave entering Port 2 reflects back out of Port 2 when Port 1 is terminated in Z₀.',
    physicalExplanation:
      'Tells you how well the output port is matched to the system reference impedance Z₀.',
    equation: 'S₂₂ = b₂ / a₂ |_(a₁ = 0)',
    units: 'Linear magnitude/phase or dB (20 log₁₀|S₂₂|)',
    practicalInterpretation:
      'More negative S₂₂ (dB) means fewer reflections bouncing back from the next stage into the output.',
    commonMisconception:
      'Even a symmetrical-looking amplifier rarely has S₂₂ equal to S₁₁—measure both separately.',
    tags: ['reflection', 'port 2', 'output match'],
  },
  {
    id: 'reference-impedance',
    term: 'Reference Impedance',
    symbol: 'Z₀',
    category: 'two-port',
    plainDefinition:
      'The agreed baseline impedance (usually 50 Ω) used to define S-parameter waves and connect instruments consistently.',
    physicalExplanation:
      'All traveling wave definitions (a, b) normalize voltage and current against Z₀. Changing Z₀ changes the numerical S-matrix values of the exact same physical circuit.',
    equation: 'a_i = (V_i + Z₀ I_i) / (2√Z₀),   b_i = (V_i − Z₀ I_i) / (2√Z₀)',
    units: 'Ω (ohms, positive real in standard S-params)',
    practicalInterpretation:
      'Always verify both Touchstone files and cascaded blocks share the same Z₀ before comparing or cascading.',
    commonMisconception:
      'Cascading a 75 Ω dataset directly with a 50 Ω dataset without renormalizing produces incorrect results.',
    tags: ['z0', '50 ohm', 'normalization', 'touchstone'],
  },
  {
    id: 'insertion-loss',
    term: 'Insertion Loss',
    symbol: 'IL',
    category: 'two-port',
    plainDefinition:
      'How much power (in dB) is lost when you insert a passive component into a matched signal path.',
    physicalExplanation:
      'Combines both power lost to heat inside the device and power reflected away due to impedance mismatch.',
    equation: 'IL = −20 log₁₀(|S₂₁|)  (dB)',
    units: 'dB (positive for lossy passive networks)',
    practicalInterpretation:
      'IL = 3 dB means half the input power reaches the output. Lower IL means less signal wasted.',
    commonMisconception:
      'Total cascaded insertion loss is NOT simply IL₁ + IL₂ when interstage reflections exist—matrix/ABCD cascading accounts for mismatch ripple.',
    tags: ['il', 'loss', 'attenuation', 's21', 'db'],
  },
  {
    id: 'reciprocity',
    term: 'Reciprocity',
    symbol: 'S = Sᵀ',
    category: 'two-port',
    plainDefinition:
      'A network behaves identically in forward and reverse transmission (S₂₁ equals S₁₂).',
    physicalExplanation:
      'Passive networks built only from ordinary resistors, capacitors, inductors, and isotropic transmission lines are reciprocal.',
    equation: 'S₂₁ = S₁₂  (equivalently AD − BC = 1 in ABCD)',
    units: 'Property check (boolean / residual error)',
    practicalInterpretation:
      'Flipping a passive filter or cable backward does not change its transmission ratio.',
    commonMisconception:
      'Reciprocity is NOT symmetry (S₁₁ = S₂₂). An asymmetric passive network can be reciprocal without being symmetric.',
    tags: ['reciprocal', 's12', 's21', 'symmetry'],
  },
  {
    id: 'passivity',
    term: 'Passivity',
    symbol: 'I − S†S ≥ 0',
    category: 'two-port',
    plainDefinition:
      'A network cannot create extra power—total output power never exceeds total input power.',
    physicalExplanation:
      'Mathematically checked by ensuring all eigenvalues of I − S†S are non-negative (equivalently singular values of S are ≤ 1).',
    equation: 'I − S†S is positive semidefinite (σ_max(S) ≤ 1)',
    units: 'Matrix eigenvalue check',
    practicalInterpretation:
      'Cables, attenuators, and filters must be passive; amplifiers are active (non-passive) because they add DC supply power.',
    commonMisconception:
      'Passivity is distinct from RF stability! A passive network is stable with passive loads, whereas an active amplifier can still be unconditionally stable.',
    tags: ['passive', 'active', 'energy', 'eigenvalue'],
  },
  {
    id: 'losslessness',
    term: 'Losslessness',
    symbol: 'S†S = I',
    category: 'two-port',
    plainDefinition:
      'Zero power is turned into heat—every bit of power entering either leaves the other port or reflects back.',
    physicalExplanation:
      'A special ideal case of passivity where S is unitary: |S₁₁|² + |S₂₁|² = 1 for a lossless two-port.',
    equation: 'S†S = I   ⇒   |S₁₁|² + |S₂₁|² = 1',
    units: 'Matrix unitarity check',
    practicalInterpretation:
      'Ideal inductors, capacitors, and lossless transmission lines conserve power exactly.',
    commonMisconception:
      'A real-world filter or coax cable is never truly lossless—copper resistance and dielectric loss always convert some power to heat.',
    tags: ['lossless', 'unitary', 'conservation', 'ideal'],
  },
  {
    id: 'stability',
    term: 'RF Stability (Rollett K / μ)',
    symbol: 'K, |Δ|, μ',
    category: 'two-port',
    plainDefinition:
      'Whether an RF network stays well-behaved or can burst into unwanted oscillation when connected to source and load impedances.',
    physicalExplanation:
      'Evaluated using Rollett’s stability factor K and |Δ| (or Edwards–Sinsky μ factor). Unconditional stability means no passive source or load can produce |Γ_in| ≥ 1 or |Γ_out| ≥ 1.',
    equation: 'Unconditional stability:  K > 1 and |Δ| < 1   (or μ > 1)',
    units: 'Dimensionless',
    practicalInterpretation:
      'If a network is only conditionally stable, stability circles on the Smith chart show which impedances are safe and which risk oscillation.',
    commonMisconception:
      'Checking K > 1 alone is NOT enough—you must also verify |Δ| < 1 (or use the single-parameter μ > 1 test).',
    tags: ['rollett', 'mu factor', 'oscillation', 'stability circle'],
  },
  {
    id: 'port-matching',
    term: 'Port Matching',
    symbol: 'Z_L = Z_S*',
    category: 'two-port',
    plainDefinition:
      'Adjusting impedances between stages so maximum power transfers forward with minimal reflection.',
    physicalExplanation:
      'For complex source impedances, maximum power transfer occurs with a conjugate match (same resistance, opposite reactance). For a real Z₀ system, simply Z_L = Z₀.',
    equation: 'Z_L = Z_S*   (equivalently Γ_L = Γ_S*)',
    units: 'Ω (ohms) or Γ plane',
    practicalInterpretation:
      'L-networks, π-networks, and stubs move an unmatched load toward the center of the Smith chart (or toward Γ_opt for low-noise amplifiers).',
    commonMisconception:
      'Maximum gain match and minimum noise-figure match are usually NOT the same point on the Smith chart.',
    tags: ['matching', 'conjugate', 'smith', 'maximum power'],
  },
];

export function filterRfGlossary(
  query: string,
  category: RfGlossaryCategory | 'all'
): RfGlossaryEntry[] {
  const scoped =
    category === 'all'
      ? [...RF_GLOSSARY_ENTRIES]
      : RF_GLOSSARY_ENTRIES.filter((entry) => entry.category === category);
  const q = query.trim().toLowerCase();
  if (!q) return scoped;
  return scoped.filter((entry) => {
    return (
      entry.term.toLowerCase().includes(q) ||
      (entry.symbol?.toLowerCase().includes(q) ?? false) ||
      entry.plainDefinition.toLowerCase().includes(q) ||
      entry.physicalExplanation.toLowerCase().includes(q) ||
      entry.tags.some((t) => t.toLowerCase().includes(q))
    );
  });
}
