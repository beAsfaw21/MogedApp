import type { BeginnerApplicationGuide } from '../types/beginnerApplications';

export const beginnerApplicationGuides: BeginnerApplicationGuide[] = [
  {
    applicationId: 'app-satellite-comms',
    friendlyTagline:
      'Sending radio messages across thousands of kilometers of space between Earth dishes and orbiting satellites.',
    whatIsIt: [
      'Satellite communication is a wireless link that sends voices, pictures, weather maps, or spacecraft health measurements between antennas on Earth and satellites orbiting high above our atmosphere.',
      'Because a satellite can sit hundreds or even 36,000 kilometers above Earth, the radio signal becomes extraordinarily faint by the time it arrives. Engineers must balance transmit power, dish size, and orbit distance so the receiver can still pull a clean message out of background noise.',
    ],
    helpfulTerms: [
      {
        term: 'Carrier Wave',
        plainDefinition:
          'A fast, steady radio wave that acts like a delivery truck carrying your slower voice or sensor message across space.',
      },
      {
        term: 'Telemetry',
        plainDefinition:
          'Automatic health and sensor measurements—such as battery temperature, solar panel voltage, or speed—sent back from a spacecraft to engineers on Earth.',
      },
      {
        term: 'Decibel (dB)',
        plainDefinition:
          'A compressed logarithmic scale engineers use when numbers vary from tiny millionths to huge billions—every +10 dB means 10× more power, and −10 dB means 10× less power.',
      },
    ],
    whereUsedIntro:
      'You rely on satellite communication every day, often without realizing a signal bounced through space:',
    realWorldUses: [
      {
        place: 'Live Satellite Television & Rural Internet',
        explanation:
          'Reaches homes, ships, and airplanes in remote places where underground cables cannot easily go.',
      },
      {
        place: 'Weather Satellites & Storm Tracking',
        explanation:
          'Sends continuous cloud photographs and temperature readings back to weather forecasters on the ground.',
      },
      {
        place: 'Deep-Space Probes & Mars Rovers',
        explanation:
          'Lets space agencies steer distant spacecraft and receive science photos across millions of kilometers.',
      },
    ],
    howItWorksIntro:
      'Think of a satellite link as a long-distance relay race across space, from a ground dish up to orbit and back down again:',
    howItWorksSteps: [
      'A ground station or spacecraft sensor creates a slow electrical message (for example, a temperature reading or voice signal).',
      'A transmitter rides that message onto a fast radio carrier wave so it can travel efficiently from an antenna.',
      'The radio wave travels thousands of kilometers through the atmosphere and empty space, growing much weaker along the way.',
      'A sensitive curved dish antenna catches the faint wave and focuses it into a low-noise receiver.',
      'The receiver strips away the fast carrier wave and recovers the clean original message for computers or screens.',
    ],
    flowNodes: [
      { id: 'sat-1', label: 'Sensor / Audio', sublabel: 'Creates message' },
      { id: 'sat-2', label: 'FM Transmitter', sublabel: 'Rides message on wave' },
      { id: 'sat-3', label: 'Dish Antenna', sublabel: 'Beams into space' },
      { id: 'sat-4', label: 'Space Channel', sublabel: 'Signal spreads & weakens' },
      { id: 'sat-5', label: 'Ground Receiver', sublabel: 'Collects & boosts wave' },
      { id: 'sat-6', label: 'Clear Data', sublabel: 'Recovered message' },
    ],
    componentsIntro:
      'Every satellite link combines four essential building blocks working together:',
    components: [
      {
        name: 'Dish Antenna',
        plainRole:
          'A curved metal bowl that focuses outgoing radio energy into a tight beam—and gathers faint incoming waves like a funnel.',
      },
      {
        name: 'Spacecraft Power Amplifier',
        plainRole:
          'Boosts the outgoing signal using precious solar-panel electricity before it leaves the spacecraft.',
      },
      {
        name: 'Low-Noise Receiver Front End',
        plainRole:
          'Amplifies the tiny arriving signal on Earth while keeping electronic heat hiss as low as possible.',
      },
      {
        name: 'Modulator & Demodulator',
        plainRole:
          'Packs the message onto the radio wave at the start and unpacks it cleanly at the destination.',
      },
    ],
    parameterGuidesIntro:
      'In the satellite laboratory, three main numbers decide whether a signal arrives clearly or disappears into static. Click any parameter card below to see what it means, where its number comes from, and how the calculation works.',
    parameterGuides: [
      {
        id: 'sat-tx-power',
        fullName: 'Spacecraft Transmit Power',
        abbreviation: 'Tx Power',
        unit: 'Watts (W) or Decibel-Watts (dBW)',
        simpleMeaning:
          'How strongly the satellite pushes its radio signal out into space—similar to how bright a flashlight bulb shines.',
        whyItMatters:
          'Satellites run on solar panels and batteries, so they cannot transmit with huge power like ground TV towers. Every extra watt helps the faint signal survive the long trip back to Earth.',
        sourceType: 'Equipment Specification',
        howObtained:
          'Read directly from the spacecraft radio amplifier datasheet (given in watts), then converted into dBW so engineers can add and subtract link numbers easily.',
        formulaLatex: 'P(\\text{dBW}) = 10 \\log_{10}\\!\\big(P(\\text{W})\\big)',
        formulaVariables: [
          { symbol: 'P(dBW)', meaning: 'Transmit power on the logarithmic decibel-watt scale', unit: 'dBW' },
          { symbol: 'P(W)', meaning: 'Actual electrical radio output power', unit: 'Watts (W)' },
        ],
        numericalExampleSteps: [
          'Suppose a satellite transmitter is rated at P(W) = 6.31 watts (default lab setting).',
          'Take the base-10 logarithm: log10(6.31) ≈ 0.800.',
          'Multiply by 10: 10 × 0.800 = 8.0 dBW. (For comparison, 10 W equals 10 × log10(10) = 10.0 dBW.)',
        ],
        numericalExampleResult: '6.31 W = 8.0 dBW',
        effectIfIncreased:
          'Raising transmit power increases Effective Isotropic Radiated Power (EIRP), raises Received Power at the ground station, and improves Signal-to-Noise Ratio.',
        effectIfDecreased:
          'Lowering transmit power weakens the arriving signal and reduces Link Margin until static noise begins to corrupt reception.',
        simulationEffect:
          'Changes EIRP, Received Power (dBW), Pre-Detection SNR, and Post-Detection SNR directly in the Satellite simulation.',
      },
      {
        id: 'sat-rx-gain',
        fullName: 'Ground Dish Gain (Receiver Antenna Gain)',
        abbreviation: 'Rx Gain',
        unit: 'Decibels relative to an isotropic sphere (dBi)',
        simpleMeaning:
          'How effectively a curved ground dish collects and concentrates radio waves coming from the satellite’s direction—like a wide funnel catching raindrops compared to a tiny cup.',
        whyItMatters:
          'An antenna does not magically create energy; instead, a larger dish aimed carefully at the satellite gathers waves over a much wider area so the faint space signal becomes usable.',
        sourceType: 'Equipment Specification',
        howObtained:
          'Provided on the dish manufacturer’s datasheet, or estimated from the dish diameter, radio wavelength, and surface efficiency.',
        formulaLatex:
          'G = \\eta \\left(\\frac{\\pi D}{\\lambda}\\right)^2, \\qquad G(\\text{dBi}) = 10\\log_{10}(G)',
        formulaVariables: [
          { symbol: 'D', meaning: 'Diameter of the circular ground dish', unit: 'meters (m)' },
          { symbol: '\\lambda', meaning: 'Wavelength of the radio wave (c / f)', unit: 'meters (m)' },
          { symbol: '\\eta', meaning: 'Aperture efficiency (typically 0.55–0.70)', unit: 'dimensionless' },
        ],
        numericalExampleSteps: [
          'At S-Band frequency f = 2.25 GHz, wavelength λ = (3 × 10⁸ m/s) / (2.25 × 10⁹ Hz) ≈ 0.1332 m.',
          'With a D = 0.87 m dish and efficiency η = 0.60: (π × 0.87 / 0.1332)² ≈ 20.52² ≈ 421.',
          'Multiply by η = 0.60 → linear gain G ≈ 252.5, so G(dBi) = 10 × log10(252.5) ≈ 24.0 dBi.',
        ],
        numericalExampleResult: '0.87 m dish at 2.25 GHz ≈ 24.0 dBi',
        effectIfIncreased:
          'A larger or higher-gain dish captures more faint satellite energy, directly boosting Received Power and Link Margin without costing the satellite extra battery power.',
        effectIfDecreased:
          'A smaller dish collects less signal energy, dropping Pre-Detection SNR and making high-orbit satellites harder to hear.',
        simulationEffect:
          'Adds dB-for-dB directly to Received Power (Rx Power) and Pre-Detection SNR in the Satellite link budget.',
      },
      {
        id: 'sat-slant-range',
        fullName: 'Slant Range (Orbit Distance)',
        abbreviation: 'd',
        unit: 'Kilometers (km)',
        simpleMeaning:
          'The true straight-line distance through space from your ground dish up to the satellite—not just how high the satellite sits straight above Earth.',
        whyItMatters:
          'When a satellite passes low near the horizon instead of directly overhead, its radio signal must travel at a long diagonal angle across Earth’s curvature, making the path much farther and the signal weaker.',
        sourceType: 'Scenario or Geometry',
        howObtained:
          'Calculated from the satellite’s orbital altitude (h), Earth’s radius (6,371 km), and the dish’s pointing elevation angle (ε) above the horizon.',
        formulaLatex:
          'd = \\sqrt{(R_E + h)^2 - (R_E \\cos\\varepsilon)^2} - R_E \\sin\\varepsilon',
        formulaVariables: [
          { symbol: 'R_E', meaning: 'Average radius of the Earth (6,371 km)', unit: 'km' },
          { symbol: 'h', meaning: 'Satellite altitude straight above Earth’s surface', unit: 'km' },
          { symbol: '\\varepsilon', meaning: 'Antenna elevation angle above the horizon', unit: 'degrees' },
        ],
        numericalExampleSteps: [
          'Consider a Low Earth Orbit satellite at altitude h = 1,200 km.',
          'Directly overhead (ε = 90°), slant range equals altitude: d = 1,200 km.',
          'When the satellite sits lower in the sky at ε = 21° elevation, the diagonal geometry formula gives d ≈ 2,401 km—twice as far!',
        ],
        numericalExampleResult: 'h = 1,200 km at 21° elevation → d ≈ 2,400 km slant range',
        effectIfIncreased:
          'Greater slant range spreads the radio wave over a larger sphere in space, increasing Free-Space Path Loss and weakening the received signal.',
        effectIfDecreased:
          'Shorter slant range (such as when a satellite passes overhead) cuts path loss and raises Pre-Detection SNR.',
        simulationEffect:
          'Directly drives Free-Space Path Loss (FSPL), Received Power, and Link Margin in the Satellite simulation.',
      },
      {
        id: 'sat-fspl',
        fullName: 'Free-Space Path Loss',
        abbreviation: 'FSPL',
        unit: 'Decibels (dB)',
        simpleMeaning:
          'How much weaker a radio signal becomes purely because its waves spread outward in all directions as they travel across empty space—not because anything absorbed them.',
        whyItMatters:
          'Because a sphere’s surface grows with distance squared, doubling the distance drops received strength by 4× (6 dB). Path loss is by far the biggest loss in any space communication budget.',
        sourceType: 'Calculated Value',
        howObtained:
          'Estimated mathematically from slant range (d) and carrier frequency (f) assuming clear, unobstructed free-space spreading.',
        formulaLatex:
          '\\text{FSPL}(\\text{dB}) = 20\\log_{10}(d) + 20\\log_{10}(f) + 92.45',
        formulaVariables: [
          { symbol: 'd', meaning: 'Slant range distance between satellite and ground dish', unit: 'kilometers (km)' },
          { symbol: 'f', meaning: 'Radio carrier frequency', unit: 'gigahertz (GHz)' },
          { symbol: '92.45', meaning: 'Unit conversion constant for km and GHz', unit: 'dB' },
        ],
        numericalExampleSteps: [
          'Take default lab slant range d = 2,400 km and S-Band frequency f = 2.25 GHz.',
          'Distance term: 20 × log10(2,400) = 20 × 3.3802 = 67.60 dB.',
          'Frequency term: 20 × log10(2.25) = 20 × 0.3522 = 7.04 dB.',
          'Add together: 67.60 + 7.04 + 92.45 = 167.09 dB ≈ 167.1 dB (estimated under free-space assumptions).',
        ],
        numericalExampleResult: 'FSPL = 167.1 dB',
        effectIfIncreased:
          'Higher path loss subtracts directly from Received Power, shrinking Link Margin.',
        effectIfDecreased:
          'Lower path loss leaves much stronger signal energy at the receiving dish.',
        simulationEffect:
          'Appears directly as Free-Space Path Loss (dB) and subtracts from EIRP to compute Received Power.',
      },
      {
        id: 'sat-snr',
        fullName: 'Pre-Detection Signal-to-Noise Ratio & System Noise Temperature',
        abbreviation: 'Pre-Det SNR / Tsys',
        unit: 'Decibels (dB) & Kelvins (K)',
        simpleMeaning:
          'How much louder the arriving satellite signal is compared to the gentle thermal hiss inside the receiver’s own cooled electronics.',
        whyItMatters:
          'Even if the satellite signal arrives weak, cooling the receiver front-end lowers thermal noise hiss so the signal still stands clearly above the noise floor.',
        sourceType: 'Calculated Value',
        howObtained:
          'Calculated by subtracting thermal noise power (from receiver temperature and channel bandwidth) from Received Power.',
        formulaLatex:
          'N(\\text{dBW}) = 10\\log_{10}(k_B T_{\\text{sys}} B), \\qquad \\text{SNR} = P_{\\text{rx}} - N',
        formulaVariables: [
          { symbol: 'k_B', meaning: 'Boltzmann’s constant (1.38 × 10⁻²³)', unit: 'J/K' },
          { symbol: 'T_sys', meaning: 'Receiver system noise temperature', unit: 'Kelvins (K)' },
          { symbol: 'B', meaning: 'Channel bandwidth', unit: 'Hz' },
        ],
        numericalExampleSteps: [
          'With EIRP = 8 + 10 = 18.0 dBW, FSPL = 167.1 dB, clear-sky loss = 0.5 dB, and Rx Gain = 24.0 dBi:',
          'Received Power = 18.0 − 167.1 − 0.5 + 24.0 = −125.6 dBW.',
          'At Tsys = 55 K and B = 180,000 Hz, noise power N ≈ −158.6 dBW.',
          'Pre-Detection SNR = −125.6 − (−158.6) = +33.0 dB.',
        ],
        numericalExampleResult: 'Rx Power = −125.6 dBW, Pre-Det SNR = +33.0 dB',
        effectIfIncreased:
          'Higher SNR produces smoother waveforms, cleaner I/Q dots, and zero bit errors in digital modes.',
        effectIfDecreased:
          'Lower SNR buries the waveform in jagged thermal static and causes Link Margin to turn negative.',
        simulationEffect:
          'Controls noise visible on the Satellite time waveform, RF spectrum floor, and I/Q constellation.',
      },
    ],
    sandboxIntro:
      'Adjust Spacecraft Transmit Power, Ground Dish Gain, and Slant Range below to watch the exact Satellite link equations recalculate step by step.',
    recommendedMethod: {
      methodName: 'Analog FM (Frequency Modulation)',
      introductoryNote:
        'Introductory Learning Model: We begin with Analog FM because it shows constant-strength waves clearly in waveforms. Modern satellite systems use digital modulation such as QPSK (Quadrature Phase-Shift Keying) for higher data efficiency.',
      problemItSolves:
        'Spacecraft power amplifiers distort waves if the wave height keeps jumping up and down, and long space journeys add background noise. We need a signal whose height stays steady while shrugging off amplitude noise.',
      howItWorksSimple:
        'Instead of making the radio wave taller or shorter to carry information, Analog FM keeps the wave height completely steady and gently squeezes or stretches the spacing (frequency) between wave peaks to match the message.',
      whySuitableForBeginners:
        'You can actually see Analog FM working with your own eyes: the wave height stays flat like a ruler while the ripples bunch closer together or spread apart, connecting directly to Chapter 3 without requiring digital coding math first.',
      advantages: [
        'Constant wave height lets spacecraft amplifiers run at maximum efficiency without distorting the signal.',
        'Resistant to electrical static and sudden dips in signal loudness.',
        'Easy to visualize how frequency changes carry an original message wave.',
      ],
      limitations: [
        'Uses a wider slice of radio frequencies than basic amplitude modulation.',
        'Does not pack computer data bits as tightly as modern digital satellite links.',
      ],
      whyAdvancedDiffers:
        'Modern commercial satellites and deep-space probes carry compressed digital video and internet packets, so engineers upgrade to digital phase methods like QPSK (Quadrature Phase-Shift Keying) and error-correcting codes once the core wave behavior is mastered.',
      realWorldExample:
        'Early geostationary television satellites and weather-satellite image broadcasts used Analog FM downlinks so home and university dishes could pull clear pictures through weak space paths.',
      whatToObserveInSimulation: [
        'Watch the original slow message wave alongside the steady unmodulated carrier wave.',
        'Notice that the modulated FM wave stays completely flat in height (constant envelope) even as the ripples speed up and slow down.',
        'Check how increasing Slant Range lowers Pre-Detection SNR while FM processing gain keeps Post-Detection SNR higher.',
      ],
    },
    explorePrompt:
      'Open the Satellite Telemetry experiment in the Interactive Laboratory to watch Analog FM keep its wave height flat while recovering a message through space noise.',
    learnMoreResources: [
      {
        kind: 'youtube',
        actionLabel: 'Watch and Learn',
        title: 'How Satellite Communication Works Explained Simply',
        provider: 'Eric Explains (YouTube)',
        description:
          'Walks through uplinks, satellite transponders, downlinks, and orbit types using clear beginner animations.',
        url: 'https://www.youtube.com/watch?v=jl46NROx7mU',
      },
      {
        kind: 'reading',
        actionLabel: 'Read and Explore',
        title: 'Space Communications: 7 Things You Need to Know',
        provider: 'NASA',
        description:
          'Explains how NASA antennas talk to distant spacecraft, why signals take time to travel, and how faint space messages are decoded.',
        url: 'https://www.nasa.gov/missions/tech-demonstration/space-communications-7-things-you-need-to-know/',
      },
    ],
  },
  {
    applicationId: 'app-radar-systems',
    friendlyTagline:
      'Using short bursts of radio waves and their returning echoes to spot airplanes, ships, and rainstorms.',
    whatIsIt: [
      'Radar stands for Radio Detection and Ranging. Just like shouting toward a cliff and listening for your echo tells you how far away the cliff is, radar sends out radio waves and listens for tiny reflections bouncing back from objects.',
      'Because radio waves travel at the speed of light—about 300,000 kilometers every second—and pass right through darkness, fog, and clouds, radar lets pilots, weather forecasters, and ships "see" objects long before human eyes ever could.',
    ],
    helpfulTerms: [
      {
        term: 'Pulse',
        plainDefinition:
          'A very brief burst of radio energy—like blinking a flashlight on for a split second and then turning it off.',
      },
      {
        term: 'Echo',
        plainDefinition:
          'The small fraction of a radio wave that bounces off an airplane, ship, or raindrop and travels back to the radar antenna.',
      },
      {
        term: 'Speed of Light (c)',
        plainDefinition:
          'The fixed speed of radio waves in air or space: c ≈ 299,792,458 meters per second (about 300 meters every microsecond).',
      },
    ],
    whereUsedIntro:
      'Radar quietly protects travel and forecasts daily weather all around us:',
    realWorldUses: [
      {
        place: 'Air Traffic Control',
        explanation:
          'Tracks the exact position and distance of airplanes around busy airports, day or night, even in thick fog.',
      },
      {
        place: 'Weather Forecasting',
        explanation:
          'Bounces pulses off raindrops and hail inside storms so meteorologists can warn towns before severe weather arrives.',
      },
      {
        place: 'Cars & Marine Navigation',
        explanation:
          'Helps ships avoid icebergs or coastlines in mist and helps car safety systems measure distance to vehicles ahead.',
      },
    ],
    howItWorksIntro:
      'A basic radar takes turns between transmitting a quick burst and listening silently for an echo:',
    howItWorksSteps: [
      'The transmitter creates a short, strong burst (pulse) of radio energy.',
      'A directional antenna aims that pulse out into the sky or across the ocean.',
      'When the radio pulse hits a distant object—such as an airplane or storm cloud—a tiny piece of the wave bounces back.',
      'While waiting, the radar switches to listening mode so its sensitive receiver can hear the returning echo without being deafened by its own shout.',
      'A timer measures the round-trip travel time and divides by two to show the exact distance to the target.',
    ],
    flowNodes: [
      { id: 'rad-1', label: 'Transmitter', sublabel: 'Creates short pulse' },
      { id: 'rad-2', label: 'Antenna', sublabel: 'Aims beam outward' },
      { id: 'rad-3', label: 'Target', sublabel: 'Airplane or storm' },
      { id: 'rad-4', label: 'Reflected Echo', sublabel: 'Weak wave returns' },
      { id: 'rad-5', label: 'Receiver', sublabel: 'Measures echo time' },
      { id: 'rad-6', label: 'Distance Calc', sublabel: 'Speed × Time ÷ 2' },
    ],
    componentsIntro:
      'Even advanced radar stations share these four core components:',
    components: [
      {
        name: 'Pulse Transmitter',
        plainRole:
          'Generates powerful, precisely timed bursts of radio waves.',
      },
      {
        name: 'Transmit / Receive Switch & Antenna',
        plainRole:
          'Steers outgoing waves toward the sky and protects the delicate receiver until it is time to listen for echoes.',
      },
      {
        name: 'Sensitive Echo Receiver',
        plainRole:
          'Picks out tiny returning reflections against background electronic noise.',
      },
      {
        name: 'Range Timer & Display',
        plainRole:
          'Converts echo delay times into clear distance maps on a screen.',
      },
    ],
    parameterGuidesIntro:
      'Radar turns tiny fractions of a second into exact distances and speeds. Expand each parameter card below to see how engineers convert echo timing and frequency shifts into range and velocity.',
    parameterGuides: [
      {
        id: 'rad-range-time',
        fullName: 'Propagation Time & Target Range',
        abbreviation: 't & R',
        unit: 'Microseconds (μs) & Kilometers (km)',
        simpleMeaning:
          'Propagation time is how long the radio pulse takes to fly to the airplane and bounce back; target range is the one-way distance to that airplane.',
        whyItMatters:
          'Because the pulse travels out AND back, you must divide the round-trip travel time by 2 so you do not report the airplane as twice as far away as it really is.',
        sourceType: 'Measured Signal',
        howObtained:
          'Measured automatically by an internal high-speed clock counting microseconds between pulse transmission and echo arrival.',
        formulaLatex: 'R = \\frac{c \\cdot t}{2}',
        formulaVariables: [
          { symbol: 'R', meaning: 'One-way distance to the target', unit: 'meters (m)' },
          { symbol: 'c', meaning: 'Speed of light (299,792,458)', unit: 'm/s' },
          { symbol: 't', meaning: 'Total round-trip echo travel time', unit: 'seconds (s)' },
        ],
        numericalExampleSteps: [
          'Suppose an echo returns after t = 120 microseconds (120 × 10⁻⁶ s).',
          'Total round-trip path = 299,792,458 × (120 × 10⁻⁶) ≈ 35,975 meters.',
          'Divide by 2 for one-way distance: R = 35,975 / 2 ≈ 17,988 meters ≈ 18.0 km.',
        ],
        numericalExampleResult: '120 μs echo delay = 18.0 km target range',
        effectIfIncreased:
          'A target farther away takes longer to echo back, shifting the detected spike to the right in the Range Profile.',
        effectIfDecreased:
          'A closer target returns its echo sooner, shifting the detected spike closer to 0 km.',
        simulationEffect:
          'Moves the echo peak along the Matched-Filter Range Profile in the Radar experiment.',
      },
      {
        id: 'rad-pulse-duration',
        fullName: 'Pulse Duration & Range Resolution',
        abbreviation: 'τ & ΔR',
        unit: 'Microseconds (μs) & Meters (m)',
        simpleMeaning:
          'Pulse duration is how long each radar burst stays switched ON. Range resolution is how close two planes can fly together while still appearing as two separate blips.',
        whyItMatters:
          'For a simple unmodulated pulse, a long pulse smears close airplanes together into one blurry echo—unless chirp pulse compression is enabled to sharpen resolution using frequency sweep bandwidth.',
        sourceType: 'Equipment Specification',
        howObtained:
          'Selected by the radar designer in the transmitter timing controller based on target size and required separation accuracy.',
        formulaLatex:
          '\\Delta R_{\\text{uncomp}} = \\frac{c \\cdot \\tau}{2}, \\qquad \\Delta R_{\\text{comp}} = \\frac{c}{2B}',
        formulaVariables: [
          { symbol: 'τ', meaning: 'Pulse duration (width)', unit: 'seconds (s)' },
          { symbol: 'B', meaning: 'Chirp frequency sweep bandwidth', unit: 'Hz' },
          { symbol: 'ΔR', meaning: 'Minimum distance to tell two targets apart', unit: 'meters (m)' },
        ],
        numericalExampleSteps: [
          'For an uncompressed τ = 10 μs pulse: ΔR = (299,792,458 × 10 × 10⁻⁶) / 2 ≈ 1,499 meters!',
          'With Chirp Pulse Compression across B = 20 MHz: ΔR = 299,792,458 / (2 × 20 × 10⁶) ≈ 7.49 meters.',
          'Compression sharpens range resolution by 200× without shrinking pulse energy!',
        ],
        numericalExampleResult: '10 μs uncomp = 1,499 m vs 20 MHz chirp = 7.49 m',
        effectIfIncreased:
          'Longer pulse duration sends more energy (better detection at distance) but worsens uncompressed resolution; wider chirp bandwidth sharpens compressed resolution.',
        effectIfDecreased:
          'Shorter pulses sharpen simple radar resolution but carry less energy per burst.',
        simulationEffect:
          'Updates Uncompressed vs Effective Range Resolution (m) and Time-Bandwidth Compression Gain (dB).',
      },
      {
        id: 'rad-prf',
        fullName: 'Pulse Repetition Frequency',
        abbreviation: 'PRF',
        unit: 'Kilohertz (kHz — thousands of pulses per second)',
        simpleMeaning:
          'How many radar pulses are fired every single second—which controls how long the radar waits quietly between bursts.',
        whyItMatters:
          'If you fire pulses too rapidly, a distant target’s slow echo might arrive AFTER the next pulse already fired, tricking the radar into thinking a faraway plane is right next door.',
        sourceType: 'Equipment Specification',
        howObtained:
          'Set in the radar’s pulse scheduler to match the maximum monitoring distance needed around an airport or ship.',
        formulaLatex: 'R_{\\text{unamb}} = \\frac{c}{2 \\cdot \\text{PRF}}',
        formulaVariables: [
          { symbol: 'R_unamb', meaning: 'Maximum unambiguous range before echoes overlap', unit: 'meters (m)' },
          { symbol: 'PRF', meaning: 'Pulses transmitted per second', unit: 'Hz' },
        ],
        numericalExampleSteps: [
          'Use the default lab setting PRF = 3 kHz = 3,000 pulses per second.',
          'Time between pulses = 1 / 3,000 = 333.3 microseconds.',
          'R_unamb = 299,792,458 / (2 × 3,000) ≈ 49,965 meters ≈ 50.0 km.',
        ],
        numericalExampleResult: '3 kHz PRF → 50.0 km clear range window',
        effectIfIncreased:
          'Higher PRF tracks fast target speeds better, but shrinks the maximum unambiguous range window.',
        effectIfDecreased:
          'Lower PRF gives distant echoes plenty of time to return without overlap.',
        simulationEffect:
          'Directly updates Unambiguous Range (km) in the Radar metrics panel.',
      },
      {
        id: 'rad-doppler',
        fullName: 'Doppler Frequency Shift & Target Velocity',
        abbreviation: 'fd & v',
        unit: 'Hertz (Hz) & Meters per second (m/s)',
        simpleMeaning:
          'Just like a police siren sounds higher-pitched coming toward you and lower-pitched driving away, a moving airplane slightly squeezes or stretches the frequency of its returning radar echo.',
        whyItMatters:
          'Measuring that tiny pitch shift lets radar separate moving airplanes from stationary mountains or buildings and instantly calculate how fast the plane is moving toward or away from the antenna.',
        sourceType: 'Measured Signal',
        howObtained:
          'Measured by comparing phase changes across a train of returning echoes against the original carrier frequency.',
        formulaLatex: 'f_d = \\frac{2 \\cdot v \\cdot f_c}{c}',
        formulaVariables: [
          { symbol: 'f_d', meaning: 'Two-way Doppler frequency shift', unit: 'Hz' },
          { symbol: 'v', meaning: 'Target radial speed (+ approaching, − receding)', unit: 'm/s' },
          { symbol: 'f_c', meaning: 'Radar carrier frequency', unit: 'Hz' },
        ],
        numericalExampleSteps: [
          'With an approaching target at v = +140 m/s and C-Band radar f_c = 5.6 GHz:',
          'f_d = (2 × 140 × 5.6 × 10⁹) / 299,792,458.',
          'f_d ≈ +5,230 Hz (positive shift means approaching; receding reverses to −5,230 Hz).',
        ],
        numericalExampleResult: '+140 m/s at 5.6 GHz → +5,230 Hz Doppler shift',
        effectIfIncreased:
          'Faster approaching speed pushes the Doppler peak farther right to higher positive frequencies.',
        effectIfDecreased:
          'Slowing down moves the peak toward 0 Hz; flying away flips the Doppler shift negative.',
        simulationEffect:
          'Shifts the Doppler Shift (Hz) readout and velocity spectrum peak in the Radar simulator.',
      },
    ],
    sandboxIntro:
      'Adjust Pulse Width, Chirp Bandwidth, Target Range, and Velocity below to see how real radar formulas compute round-trip time, resolution, and Doppler shift.',
    recommendedMethod: {
      methodName: 'Basic Pulsed Radar',
      introductoryNote:
        'Introductory Learning Model: Basic Pulsed Radar focuses directly on short bursts and returning echoes. Advanced radars later add frequency-swept "chirp" pulses and Doppler speed shifts.',
      problemItSolves:
        'If a radar shouted continuously at full power on one frequency, its loud outgoing signal would drown out the faint echo coming back, and it would be hard to tell when a wave left.',
      howItWorksSimple:
        'The radar sends a brief rectangular pulse, pauses in silence while waiting for any reflection, and measures how long the echo took to return—giving target distance straight from travel time.',
      whySuitableForBeginners:
        'Everyone already understands timing an echo in a canyon. Basic Pulsed Radar turns that everyday idea into a clean time-domain pulse signal you can immediately see in Chapter 1.',
      advantages: [
        'Very intuitive link between pulse timing and physical distance.',
        'Cleanly separates transmit time from quiet echo-listening time.',
        'Shows how narrower pulses sharpen our ability to tell two nearby planes apart.',
      ],
      limitations: [
        'Very short pulses carry less total energy, making distant targets harder to hear without extra tricks.',
        'If pulses are fired too rapidly, a slow echo from far away can arrive after the next pulse starts.',
      ],
      whyAdvancedDiffers:
        'Modern aerospace and weather radars upgrade to pulse-compression FM chirps (spreading a long, energetic pulse across frequencies) and Doppler frequency shifts so they can spot stealthy targets far away and measure wind or aircraft speed at the same time.',
      realWorldExample:
        'Classic airport surveillance radars spin steadily on a tower, firing brief microsecond radio pulses and painting each airplane echo as a bright blip showing range and direction.',
      whatToObserveInSimulation: [
        'Notice the short rectangular pulse train in the time view—mostly quiet listening time between brief bursts.',
        'Compare uncompressed resolution against compressed chirp resolution when Pulse Compression is enabled.',
        'Watch the Doppler peak shift sign when target velocity moves from approaching (+) to receding (−).',
      ],
    },
    explorePrompt:
      'Open the Pulse-Doppler Radar experiment in the Interactive Laboratory to see how short radar pulses, chirp compression, and Doppler echoes behave.',
    learnMoreResources: [
      {
        kind: 'youtube',
        actionLabel: 'Watch and Learn',
        title: 'How Radar Works',
        provider: 'Cambridge Museum of Technology (YouTube)',
        description:
          'Demonstrates echoes, pulse timing, antennas, and distance measurement in a clear introductory physics talk.',
        url: 'https://www.youtube.com/watch?v=PjrdAOs-M6g',
      },
      {
        kind: 'reading',
        actionLabel: 'Read and Explore',
        title: 'How Radar Works',
        provider: 'NOAA JetStream',
        description:
          'Explains how weather radars transmit short bursts of energy, listen for echoes, and measure both distance and storm motion.',
        url: 'https://www.noaa.gov/jetstream/doppler/how-radar-works',
      },
    ],
  },
  {
    applicationId: 'app-optical-fiber',
    friendlyTagline:
      'Guiding rapid flashes of invisible laser light through hair-thin glass strands to move the internet around the globe.',
    whatIsIt: [
      'Optical fiber communication sends information as pulses of light traveling inside ultra-pure strands of flexible glass thinner than a human hair.',
      'Instead of pushing electricity through heavy copper wires—which lose signal quickly and pick up electrical interference—fiber optics trap light inside glass by bouncing it off the walls endlessly, carrying huge amounts of internet traffic across cities and oceans.',
    ],
    helpfulTerms: [
      {
        term: 'Optical Fiber',
        plainDefinition:
          'A hair-thin thread of clear glass designed to trap light beams inside and guide them around bends for many kilometers.',
      },
      {
        term: 'Decibel-Milliwatt (dBm)',
        plainDefinition:
          'A standard power unit used for lasers and fiber links—0 dBm equals exactly 1 milliwatt (0.001 W) of light power.',
      },
      {
        term: 'Photodetector',
        plainDefinition:
          'A fast light sensor at the far end of the fiber that turns incoming flashes of light back into electrical pulses.',
      },
    ],
    whereUsedIntro:
      'Almost every video call, website, and cloud backup travels through fiber optics for most of its trip:',
    realWorldUses: [
      {
        place: 'Home & Campus Fiber Internet',
        explanation:
          'Brings fast, reliable broadband into neighborhoods without slowing down during storms or electrical interference.',
      },
      {
        place: 'Undersea Transoceanic Cables',
        explanation:
          'Bundles of glass fibers laid across ocean floors connect continents with almost instant video and web data.',
      },
      {
        place: 'Data Centers & Hospital Networks',
        explanation:
          'Links thousands of servers together at enormous speeds without bulky copper heat or radio interference.',
      },
    ],
    howItWorksIntro:
      'Sending data down an optical fiber works much like signaling across a dark room with a super-fast laser pointer:',
    howItWorksSteps: [
      'Your computer or phone breaks text, audio, or video into binary digits—strings of 1s and 0s.',
      'A tiny laser or LED light source turns those 1s and 0s into rapid light changes.',
      'The light enters the glass fiber core, where internal reflection keeps the beam trapped inside even when the cable bends.',
      'Every 50 to 100 kilometers on long routes, optical amplifiers refresh the light brightness before it fades.',
      'At the destination, a photodetector senses the light flashes and converts them back into electrical 1s and 0s for your screen.',
    ],
    flowNodes: [
      { id: 'opt-1', label: 'Data Bits', sublabel: 'Stream of 1s & 0s' },
      { id: 'opt-2', label: 'Laser / LED', sublabel: 'Flashes light ON/OFF' },
      { id: 'opt-3', label: 'Glass Fiber', sublabel: 'Guides light inside' },
      { id: 'opt-4', label: 'Photodetector', sublabel: 'Senses light flashes' },
      { id: 'opt-5', label: 'Electrical Out', sublabel: 'Rebuilds digital bits' },
    ],
    componentsIntro:
      'An introductory fiber-optic link needs only a few clean parts:',
    components: [
      {
        name: 'Optical Transmitter (LED or Laser)',
        plainRole:
          'Converts electrical computer signals into pulses of infrared or visible light.',
      },
      {
        name: 'Glass Fiber Cable',
        plainRole:
          'Guides the light beam smoothly from source to destination while blocking outside radio interference.',
      },
      {
        name: 'Optical Receiver (Photodiode)',
        plainRole:
          'Catches the arriving light pulses and turns them straight back into an electrical signal.',
      },
      {
        name: 'Signal Regenerator / Decision Circuit',
        plainRole:
          'Checks whether each arriving pulse was bright enough to count as a 1 or dim enough to count as a 0.',
      },
    ],
    parameterGuidesIntro:
      'Glass fiber carries light remarkably far, yet distance, light color, and flash speed still govern link quality. Explore the key optical parameters and formulas below.',
    parameterGuides: [
      {
        id: 'opt-wavelength',
        fullName: 'Optical Wavelength',
        abbreviation: 'λ',
        unit: 'Nanometers (nm — billionths of a meter)',
        simpleMeaning:
          'The specific infrared "color" of the laser beam traveling inside the glass fiber (invisible to human eyes).',
        whyItMatters:
          'Standard silica glass lets 1550 nm infrared light pass with the least dimming (0.20 dB/km), whereas 1310 nm suffers slightly more dimming (0.35 dB/km) but almost zero pulse smearing.',
        sourceType: 'Equipment Specification',
        howObtained:
          'Chosen by selecting the laser transmitter module (1310 nm for shorter metro links, 1550 nm for long spans).',
        numericalExampleSteps: [
          'Compare two standard telecom laser wavelengths inside single-mode glass fiber:',
          '1550 nm laser: attenuation α = 0.20 dB/km (lowest dimming), dispersion D ≈ 17 ps/(nm·km).',
          '1310 nm laser: attenuation α = 0.35 dB/km, dispersion D ≈ 0 ps/(nm·km).',
        ],
        numericalExampleResult: '1550 nm = lowest loss; 1310 nm = minimal dispersion',
        effectIfIncreased:
          'Moving from 1310 nm to 1550 nm reduces fiber dimming per kilometer so light travels much farther before needing amplification.',
        effectIfDecreased:
          'Moving back to 1310 nm reduces pulse smearing (dispersion) but dims faster with distance.',
        simulationEffect:
          'Sets attenuation rate (dB/km) and chromatic dispersion coefficient in the Optical simulation.',
      },
      {
        id: 'opt-attenuation',
        fullName: 'Fiber Attenuation & Total Fiber Loss',
        abbreviation: 'α & L_total',
        unit: 'dB/km & Decibels (dB)',
        simpleMeaning:
          'Even ultra-pure glass gently dims light over long distances—attenuation tells you how many decibels of light brightness are lost per kilometer.',
        whyItMatters:
          'Every 3 dB of fiber loss cuts light brightness in half. After tens of kilometers, total loss determines whether an optical amplifier is needed.',
        sourceType: 'Calculated Value',
        howObtained:
          'Multiply the fiber cable’s rated attenuation (from the cable datasheet) by the physical fiber span length.',
        formulaLatex: 'L_{\\text{total}}(\\text{dB}) = \\alpha \\cdot L',
        formulaVariables: [
          { symbol: 'L_total', meaning: 'Total optical power lost across the span', unit: 'dB' },
          { symbol: 'α', meaning: 'Fiber attenuation coefficient', unit: 'dB/km' },
          { symbol: 'L', meaning: 'Physical fiber cable length', unit: 'km' },
        ],
        numericalExampleSteps: [
          'Use default lab span: L = 80 km of 1550 nm fiber rated at α = 0.20 dB/km.',
          'Multiply: L_total = 0.20 × 80 = 16.0 dB.',
          'A 16 dB drop leaves about 2.5% of the launched brightness arriving at the end.',
        ],
        numericalExampleResult: '0.20 dB/km × 80 km = 16.0 dB total fiber loss',
        effectIfIncreased:
          'Longer fiber or higher attenuation dims the arriving laser beam and reduces Optical Signal-to-Noise Ratio.',
        effectIfDecreased:
          'Shorter spans keep the arriving light brighter with fewer bit errors.',
        simulationEffect:
          'Updates Total Fiber Loss (dB) and directly lowers OSNR in the Optical link model.',
      },
      {
        id: 'opt-osnr',
        fullName: 'Optical Power & Optical Signal-to-Noise Ratio',
        abbreviation: 'OSNR',
        unit: 'dBm & Decibels (dB)',
        simpleMeaning:
          'Compares how bright the useful laser signal is against the faint background glow noise added by optical fiber amplifiers.',
        whyItMatters:
          'Optical amplifiers boost weak light without converting it back to electricity, but they also add a little spontaneous light hiss. Keeping OSNR high keeps bit errors near zero.',
        sourceType: 'Calculated Value',
        howObtained:
          'Calculated from laser launch power (0 dBm), total fiber loss, and the amplifier’s Noise Figure specification.',
        formulaLatex:
          '\\text{OSNR}(\\text{dB}) \\approx P_{\\text{launch}}(\\text{dBm}) - L_{\\text{total}}(\\text{dB}) + 58 - \\text{NF}_{\\text{EDFA}}',
        formulaVariables: [
          { symbol: 'P_launch', meaning: 'Laser power entering the fiber (0 dBm = 1 mW)', unit: 'dBm' },
          { symbol: 'L_total', meaning: 'Total span attenuation loss', unit: 'dB' },
          { symbol: 'NF_EDFA', meaning: 'Amplifier noise figure', unit: 'dB' },
        ],
        numericalExampleSteps: [
          'With launch power = 0 dBm, span loss = 16.0 dB, and amplifier NF = 5.0 dB:',
          'OSNR = 0 − 16.0 + 58 − 5.0 = 37.0 dB.',
          'Stretching the span to 140 km (28 dB loss) drops OSNR to 25.0 dB.',
        ],
        numericalExampleResult: '80 km span → OSNR = 37.0 dB',
        effectIfIncreased:
          'Higher OSNR yields tight constellation clusters and clean binary decisions.',
        effectIfDecreased:
          'Lower OSNR scatters received points and increases Bit Error Rate (BER).',
        simulationEffect:
          'Controls OSNR (dB), Error Vector Magnitude (EVM %), and Measured BER in the Optical simulation.',
      },
      {
        id: 'opt-bitrate',
        fullName: 'Symbol Rate & Bit Rate',
        abbreviation: 'Rs & Rb',
        unit: 'GBaud (billions of flashes/sec) & Gbps (billions of bits/sec)',
        simpleMeaning:
          'Symbol rate is how many laser flashes or states are sent every second; bit rate is how many actual 1s and 0s arrive per second.',
        whyItMatters:
          'Simple On-Off Keying sends 1 bit per flash, so 64 GBaud equals 64 Gbps. Upgrading to QPSK (2 bits per flash) doubles data speed to 128 Gbps without flashing the laser any faster.',
        sourceType: 'Calculated Value',
        howObtained:
          'Calculated by multiplying the transmitter symbol rate by the number of bits carried by each symbol.',
        formulaLatex: 'R_b = R_s \\times \\log_2(M)',
        formulaVariables: [
          { symbol: 'R_b', meaning: 'Total data bit rate', unit: 'Gbps' },
          { symbol: 'R_s', meaning: 'Symbol (flash) rate', unit: 'GBaud' },
          { symbol: 'log2(M)', meaning: 'Bits per symbol (1 for OOK, 2 for QPSK, 4 for 16-QAM)', unit: 'bits/symbol' },
        ],
        numericalExampleSteps: [
          'At symbol rate R_s = 64 GBaud (64 billion symbols per second):',
          'Beginner On-Off Keying (1 bit/symbol): R_b = 64 × 1 = 64 Gbps.',
          'Advanced QPSK (2 bits/symbol): R_b = 64 × 2 = 128 Gbps; 16-QAM (4 bits/symbol): 256 Gbps.',
        ],
        numericalExampleResult: '64 GBaud = 64 Gbps (OOK) / 128 Gbps (QPSK)',
        effectIfIncreased:
          'Higher symbol rate increases speed, but shorter light flashes smear more easily from chromatic dispersion.',
        effectIfDecreased:
          'Lower symbol rate gives pulses more breathing room against fiber dispersion at lower total speed.',
        simulationEffect:
          'Updates Bit Rate (Gbps) and pulse-broadening dispersion strength in the Optical engine.',
      },
    ],
    sandboxIntro:
      'Test how Laser Wavelength, Fiber Span Length, and Symbol Rate affect total fiber loss, Optical SNR, and data bit rate.',
    recommendedMethod: {
      methodName: 'On-Off Keying (OOK)',
      introductoryNote:
        'Introductory Learning Model: We start with On-Off Keying because blinking light ON and OFF is the clearest way to learn optical communication. Modern long-haul fiber systems use advanced phase and amplitude schemes like QPSK and QAM.',
      problemItSolves:
        'How do you represent computer data (1s and 0s) on a beam of light in the simplest, most reliable way possible using inexpensive transmitters and light sensors?',
      howItWorksSimple:
        'Light ON means a binary 1. Light OFF means a binary 0. The laser flashes millions or billions of times per second, and the light sensor at the other end simply checks whether light is present during each tick of the clock.',
      whySuitableForBeginners:
        'On-Off Keying requires zero complicated wave math to understand—if you have ever flashed a porch light or Morse-code flashlight to send a signal, you already understand how OOK works.',
      advantages: [
        'Simple hardware: only needs a light switchable on/off and a basic brightness sensor.',
        'Very intuitive to visualize and easy to verify with a single brightness threshold.',
        'Still widely used today in short-range fiber cables inside buildings and data centers.',
      ],
      limitations: [
        'Sends only one bit per flash, so speed hits a ceiling when pulses start blurring together over long distances.',
        'Cannot pack multiple data bits into the phase or tiny amplitude steps of the light wave.',
      ],
      whyAdvancedDiffers:
        'Over transoceanic cables, glass slightly smears fast light flashes together. To reach terabit speeds, modern coherent fiber links switch to complex amplitude-and-phase modulation (like QPSK and 16-QAM) with laser-synchronized digital signal processing.',
      realWorldExample:
        'Short fiber-optic patch cords connecting office switches, home optical audio cables, and early Ethernet fiber links rely on simple ON/OFF light pulsing.',
      whatToObserveInSimulation: [
        'Watch how longer fiber spans lower OSNR (dB) due to cumulative dB/km attenuation.',
        'See how 1550 nm loses less light per km than 1310 nm while causing more chromatic pulse broadening.',
        'Compare 1-bit OOK logic with QPSK and 16-QAM bit rates in the simulation readout.',
      ],
    },
    explorePrompt:
      'Open the Optical Fiber experiment in the Interactive Laboratory to test how optical power loss, dispersion, and coherent recovery behave.',
    learnMoreResources: [
      {
        kind: 'youtube',
        actionLabel: 'Watch and Learn',
        title: 'Fiber Optic Basics for Beginners – What Everyone Should Know',
        provider: 'Telecom Training (YouTube)',
        description:
          'Explains how pulses of light travel through glass fibers, why fiber beats copper over distance, and basic cable types.',
        url: 'https://www.youtube.com/watch?v=SBXh6h5bi8I',
      },
      {
        kind: 'reading',
        actionLabel: 'Read and Explore',
        title: 'Fiber Optics In Communications (Self-Study Guide)',
        provider: 'FOA Fiber U (The Fiber Optic Association)',
        description:
          'Provides a beginner-friendly textbook lesson on optical transmitters, fibers, detectors, and real telecom networks.',
        url: 'https://www.fiberu.org/FOcomm/index.html',
      },
    ],
  },
  {
    applicationId: 'app-wireless-mimo',
    friendlyTagline:
      'Connecting phones on the move through local cell towers linked together into one giant wireless network.',
    whatIsIt: [
      'A cellular mobile network divides a city or country into thousands of overlapping radio neighborhoods called "cells." Each cell has a tower (base station) that talks wirelessly to nearby phones.',
      'As you walk or ride in a car, your phone automatically hands your call or video stream smoothly from one tower to the next—allowing millions of people to share limited radio airwaves at the same time without talking over each other.',
    ],
    helpfulTerms: [
      {
        term: 'Cell Tower (Base Station)',
        plainDefinition:
          'The local radio antenna on a mast or rooftop that connects phones in its neighborhood to the wired internet backbone.',
      },
      {
        term: 'Handover',
        plainDefinition:
          'The automatic switch that moves your active phone connection from one tower to the next tower as you travel.',
      },
      {
        term: 'Multipath',
        plainDefinition:
          'When radio waves bounce off buildings and cars so several delayed copies arrive at your phone slightly out of step.',
      },
    ],
    whereUsedIntro:
      'Cellular wireless networks keep people and smart devices connected wherever cables cannot reach:',
    realWorldUses: [
      {
        place: 'Everyday Smartphones & Voice Calls',
        explanation:
          'Lets you call, text, navigate maps, and watch video while walking, riding trains, or driving across towns.',
      },
      {
        place: 'Emergency Response & Remote Connectivity',
        explanation:
          'Allows ambulances, delivery drivers, and field teams to stay connected across wide geographic regions.',
      },
      {
        place: 'Connected Vehicles & Smart Sensors',
        explanation:
          'Links buses, payment terminals, and environmental sensors cleanly to cloud servers.',
      },
    ],
    howItWorksIntro:
      'A mobile call or message travels wirelessly only for the short hop to the nearest tower, then speeds along cables:',
    howItWorksSteps: [
      'Your phone converts your voice or app data into an electrical signal and places it onto a local radio carrier wave.',
      'Your phone transmits that radio wave through the air to the nearest cell tower.',
      'The cell tower passes the signal into underground fiber-optic cables that carry it rapidly to the core network.',
      'The network finds your friend’s current cell tower and sends the signal down to that local tower.',
      'The destination tower transmits the radio wave across the air to your friend’s phone, which turns it back into clear sound or data.',
    ],
    flowNodes: [
      { id: 'cel-1', label: 'Your Phone', sublabel: 'Voice to radio wave' },
      { id: 'cel-2', label: 'Local Cell Tower', sublabel: 'Catches nearby signal' },
      { id: 'cel-3', label: 'Fiber Backbone', sublabel: 'Carries across city' },
      { id: 'cel-4', label: 'Network Core', sublabel: 'Routes to target cell' },
      { id: 'cel-5', label: 'Target Tower', sublabel: 'Beams locally' },
      { id: 'cel-6', label: 'Friend’s Phone', sublabel: 'Recovers message' },
    ],
    componentsIntro:
      'A cellular network relies on three coordinated layers:',
    components: [
      {
        name: 'Mobile Phone Transceiver',
        plainRole:
          'A pocket-sized radio that transmits and receives at carefully controlled power so your battery lasts all day.',
      },
      {
        name: 'Cell Tower Antennas',
        plainRole:
          'Elevated antennas mounted high on towers or buildings to cover each local neighborhood cleanly.',
      },
      {
        name: 'Backhaul Fiber Network',
        plainRole:
          'High-speed wired cables under the street carrying traffic from towers into the wider internet.',
      },
      {
        name: 'Core Switching System',
        plainRole:
          'Keeps track of which cell tower every phone is currently near so calls never get lost.',
      },
    ],
    parameterGuidesIntro:
      'Cellular coverage and download speed depend on radio frequency, channel width, building reflections, and multi-antenna focusing. Explore each parameter below.',
    parameterGuides: [
      {
        id: 'cel-freq-coverage',
        fullName: 'Carrier Frequency & Cell Path Loss',
        abbreviation: 'fc & Path Loss',
        unit: 'Gigahertz (GHz) & Decibels (dB)',
        simpleMeaning:
          'Carrier frequency is the radio band used between tower and phone (like 3.5 GHz for wide city coverage vs 28 GHz for ultra-fast hotspots).',
        whyItMatters:
          'Higher frequencies suffer much larger path loss and get blocked more easily by walls and trees—meaning 28 GHz cells must stay smaller and use focused beams compared to 3.5 GHz.',
        sourceType: 'Scenario or Geometry',
        howObtained:
          'Assigned by national telecom regulators and selected by cell planners for wide coverage (Sub-6 GHz) or dense stadium capacity (28 GHz mmWave).',
        formulaLatex:
          '\\text{FSPL}(\\text{dB}) = 20\\log_{10}(d) + 20\\log_{10}(f) + 92.45',
        formulaVariables: [
          { symbol: 'd', meaning: 'Distance from cell tower to phone', unit: 'km' },
          { symbol: 'f', meaning: 'Carrier frequency', unit: 'GHz' },
        ],
        numericalExampleSteps: [
          'Stand d = 0.2 km (200 meters) away from a cell tower.',
          'At 3.5 GHz: FSPL = 20·log10(0.2) + 20·log10(3.5) + 92.45 = −13.98 + 10.88 + 92.45 = 89.4 dB.',
          'At 28 GHz (8× higher frequency): FSPL increases by 20·log10(8) ≈ 18.1 dB to 107.4 dB!',
        ],
        numericalExampleResult: '200 m path loss: 89.4 dB (3.5 GHz) vs 107.4 dB (28 GHz)',
        effectIfIncreased:
          'Higher frequency unlocks wider bandwidths, but shrinks cell coverage radius and requires stronger antenna focusing.',
        effectIfDecreased:
          'Lower frequency reaches farther indoors and across neighborhoods with smaller path loss.',
        simulationEffect:
          'Selects between 3.5 GHz Sub-6 and 28 GHz mmWave bands in the Cellular experiment.',
      },
      {
        id: 'cel-antenna-gain',
        fullName: 'Antenna Elements & Beamforming Gain',
        abbreviation: 'N & Array Gain',
        unit: 'Antenna Elements (count) & Decibels (dB)',
        simpleMeaning:
          'Instead of splashing radio waves equally in every direction, a grid of small antennas works together to aim a concentrated beam straight toward your phone.',
        whyItMatters:
          'Focusing waves directly at the phone boosts Received Signal Strength and overcomes high 28 GHz path loss without needing a huge battery.',
        sourceType: 'Calculated Value',
        howObtained:
          'Determined by the number of antennas built into the base station (for example 16 or 64) using the logarithmic array gain formula.',
        formulaLatex: 'G_{\\text{array}}(\\text{dB}) = 10 \\log_{10}(N)',
        formulaVariables: [
          { symbol: 'N', meaning: 'Number of antenna elements working together', unit: 'elements' },
          { symbol: 'G_array', meaning: 'Maximum directional focusing gain', unit: 'dB' },
        ],
        numericalExampleSteps: [
          'With N = 16 antennas aimed accurately at the phone:',
          'G_array = 10 × log10(16) ≈ 10 × 1.204 = 12.0 dB.',
          'Doubling to 32 antennas adds +3 dB; 64 antennas gives 10 × log10(64) ≈ 18.1 dB.',
        ],
        numericalExampleResult: '16 antennas → +12.0 dB beamforming boost',
        effectIfIncreased:
          'More antennas produce a narrower, stronger beam, boosting Effective SNR and download speed when pointed correctly.',
        effectIfDecreased:
          'Fewer antennas spread energy more broadly with lower received signal strength.',
        simulationEffect:
          'Sharpens the polar beam pattern and raises Effective SNR (dB) and Throughput (Mbps).',
      },
      {
        id: 'cel-delay-spread',
        fullName: 'Multipath Delay Spread & Coherence Bandwidth',
        abbreviation: 'τ_rms & Bc',
        unit: 'Nanoseconds (ns) & Megahertz (MHz)',
        simpleMeaning:
          'Delay spread is the time gap between the direct wave from the tower and echoes bouncing off nearby buildings. Coherence bandwidth is how wide a frequency slice stays smooth before echoes cause deep signal dips.',
        whyItMatters:
          'When echoes arrive hundreds of nanoseconds late, wide signals develop frequency-selective fades—explaining why 4G/5G uses OFDM to break wide channels into narrow subcarriers.',
        sourceType: 'Calculated Value',
        howObtained:
          'Estimated from the city environment (open suburbs have small delay spread ~40 ns; dense skyscrapers create 150–300 ns echoes).',
        formulaLatex: 'B_c \\approx \\frac{1}{5 \\cdot \\tau_{\\text{rms}}}',
        formulaVariables: [
          { symbol: 'B_c', meaning: 'Coherence bandwidth (flat-fading slice width)', unit: 'Hz' },
          { symbol: 'τ_rms', meaning: 'Multipath echo delay spread', unit: 'seconds (s)' },
        ],
        numericalExampleSteps: [
          'For an urban channel with delay spread τ_rms = 120 nanoseconds (120 × 10⁻⁹ s):',
          '5 × τ_rms = 600 ns = 6 × 10⁻⁷ s.',
          'B_c ≈ 1 / (6 × 10⁻⁷) ≈ 1.67 MHz—much narrower than a 200 MHz 5G channel!',
        ],
        numericalExampleResult: '120 ns echo spread → 1.67 MHz coherence bandwidth',
        effectIfIncreased:
          'Longer building echoes shrink coherence bandwidth and carve deeper frequency notches across the spectrum.',
        effectIfDecreased:
          'Cleaner line-of-sight paths flatten the spectrum and lower error rates.',
        simulationEffect:
          'Updates Coherence Bandwidth (MHz) and deepens spectral dips across OFDM subcarriers.',
      },
      {
        id: 'cel-bandwidth',
        fullName: 'Channel Bandwidth & Network Throughput',
        abbreviation: 'B & Throughput',
        unit: 'Megahertz (MHz) & Megabits per second (Mbps)',
        simpleMeaning:
          'Bandwidth is the width of the radio highway lane assigned to your phone; throughput is how many million bits of video or web data actually finish arriving each second.',
        whyItMatters:
          'Wider channels act like multi-lane highways—allowing far higher speeds whenever signal strength is clean enough to carry multi-bit symbols.',
        sourceType: 'Calculated Value',
        howObtained:
          'Assigned by the cellular standard (e.g., 20–400 MHz) and combined with symbol efficiency and error rate.',
        numericalExampleSteps: [
          'Take a 200 MHz 5G channel using 16-QAM (4 bits per symbol) with ~22% overhead for guard intervals:',
          'Usable spectral efficiency ≈ 4 × 0.78 = 3.12 bits/s/Hz.',
          'Estimated Throughput ≈ 200 MHz × 3.12 ≈ 624 Mbps when Effective SNR is high.',
        ],
        numericalExampleResult: '200 MHz + clean 16-QAM ≈ 624 Mbps',
        effectIfIncreased:
          'Wider bandwidth directly increases peak download speed when signal quality is strong.',
        effectIfDecreased:
          'Narrower bandwidth lowers maximum speed while using less scarce radio spectrum.',
        simulationEffect:
          'Directly scales Throughput (Mbps) and subcarrier spacing in the Cellular simulator.',
      },
    ],
    sandboxIntro:
      'Adjust Carrier Band, Number of Tower Antennas, and Building Multipath Spread below to see how beam gain, effective signal strength, and throughput change.',
    recommendedMethod: {
      methodName: 'Analog FM (Historical 1G Introductory Model)',
      introductoryNote:
        'Historical Introductory Model: We start with Analog FM—the method used in the very first 1G cellular phones—because it builds cleanly on Chapter 3. Modern 4G and 5G networks do NOT use FM; they use digital modulation such as OFDM and QAM.',
      problemItSolves:
        'Early mobile phone engineers needed a reliable way to carry a human voice over wireless waves between moving cars and city towers even as buildings partially blocked the signal strength.',
      howItWorksSimple:
        'Just like FM radio broadcasting, first-generation (1G) cellular phones kept the radio wave height steady and shifted the wave frequency gently up and down to match the speaker’s voice.',
      whySuitableForBeginners:
        'Starting with Analog FM bridges the gap between everyday radio and cellular engineering. You can understand how voice travels from a handset to a tower using Chapter 3 ideas before tackling modern digital multi-carrier math.',
      advantages: [
        'Carries natural analog speech directly without requiring complex digital compression chips.',
        'Shrugs off moderate changes in received signal strength as a car drives past trees and buildings.',
        'Builds directly on standard Frequency/Phase modulation studied early in the course.',
      ],
      limitations: [
        'Each voice call occupies an entire dedicated radio channel, limiting how many people can talk in one city.',
        'Analog voice channels cannot easily carry encrypted data, text messages, or fast video.',
      ],
      whyAdvancedDiffers:
        'Modern 4G LTE and 5G networks are completely digital. They replace Analog FM with OFDM (splitting one wide channel into hundreds of tiny subcarriers) and QAM (encoding multiple bits in both amplitude and phase), combined with multi-antenna beamforming to serve thousands of high-speed smartphones at once.',
      realWorldExample:
        'First-generation (1G) mobile phones in the 1980s used Analog FM voice channels—establishing the cellular tower concept still used underneath today’s 5G smartphones.',
      whatToObserveInSimulation: [
        'Increase Antenna Elements from 4 to 64 and watch Beamforming Array Gain jump from 6 dB to 18 dB.',
        'Increase Multipath Delay Spread to see Coherence Bandwidth shrink as echoes bounce off city buildings.',
        'Notice how wider Channel Bandwidth multiplies Throughput when Effective SNR stays healthy.',
      ],
    },
    explorePrompt:
      'Open the Cellular & Massive MIMO experiment in the Interactive Laboratory to explore antenna beam steering and OFDM multipath equalization.',
    learnMoreResources: [
      {
        kind: 'youtube',
        actionLabel: 'Watch and Learn',
        title: 'How does your mobile phone work? | ICT #1',
        provider: 'Sabin Civil Engineering (YouTube)',
        description:
          'Visually walks through how phones convert voices into electromagnetic waves, talk to cell towers, and route calls across cells.',
        url: 'https://www.youtube.com/watch?v=1JZG9x_VOwA',
      },
      {
        kind: 'reading',
        actionLabel: 'Read and Explore',
        title: 'Mobile Network Overview',
        provider: '5GC Textbook',
        description:
          'Introduces cells, base stations, spectrum sharing, and how mobile networks evolved from 1G analog voice to modern 5G.',
        url: 'https://5gctextbook.com/en/level1/mobile-network/',
      },
    ],
  },
  {
    applicationId: 'app-am-fm-broadcast',
    friendlyTagline:
      'Sending music, news, and pilot radio messages from one tall broadcast tower to thousands of listeners at once.',
    whatIsIt: [
      'Radio broadcasting sends a single audio program—like a morning news show, music station, or airport weather update—out from one transmitter tower so thousands of everyday car and home radios can tune in for free at the same time.',
      'Your own voice cannot travel miles through the air on its own. Radio stations solve this by hiding your voice inside a fast electromagnetic carrier wave using either Amplitude Modulation (AM) or Frequency Modulation (FM).',
    ],
    helpfulTerms: [
      {
        term: 'Amplitude',
        plainDefinition:
          'The height or strength of a wave—how tall each peak rises above zero.',
      },
      {
        term: 'Envelope',
        plainDefinition:
          'The smooth outer outline tracing the tops of an AM radio wave, which matches the shape of the original sound.',
      },
      {
        term: 'Static',
        plainDefinition:
          'Crackling electrical interference from lightning, car engines, or power lines that alters wave height.',
      },
    ],
    whereUsedIntro:
      'Broadcast radio remains one of the most resilient, widely used wireless systems on Earth:',
    realWorldUses: [
      {
        place: 'Car Music & Talk Stations',
        explanation:
          'AM brings news and sports across entire regions, while FM delivers crisp stereo music across cities.',
      },
      {
        place: 'Aviation & Cockpit Voice Radio',
        explanation:
          'Pilots and air-traffic controllers use classic AM radio because simple receivers let a louder emergency transmission still be heard.',
      },
      {
        place: 'Emergency Weather & Disaster Alerts',
        explanation:
          'Battery-powered handheld radios keep working when cell towers lose electricity during hurricanes or blackouts.',
      },
    ],
    howItWorksIntro:
      'Broadcasting takes sound from a studio microphone and turns it into invisible waves tuned by your radio dial:',
    howItWorksSteps: [
      'A studio microphone turns speech or music into a gentle, slow electrical audio wave.',
      'A modulator combines that audio wave with a fast station carrier wave (for example, changing wave height in AM or wave spacing in FM).',
      'A tall broadcast tower radiates the modulated radio wave outward across miles of city and countryside.',
      'Your car or home antenna catches dozens of stations at once and uses its tuner dial to keep only the station frequency you picked.',
      'A simple detector extracts the audio outline (for AM) or frequency swings (for FM) and sends the sound to your speaker.',
    ],
    flowNodes: [
      { id: 'brd-1', label: 'Microphone', sublabel: 'Voice to audio wave' },
      { id: 'brd-2', label: 'AM / FM Modulator', sublabel: 'Shapes carrier wave' },
      { id: 'brd-3', label: 'Broadcast Tower', sublabel: 'Radiates across miles' },
      { id: 'brd-4', label: 'Radio Tuner', sublabel: 'Picks one station' },
      { id: 'brd-5', label: 'Detector', sublabel: 'Strips away carrier' },
      { id: 'brd-6', label: 'Speaker', sublabel: 'Plays clear audio' },
    ],
    componentsIntro:
      'Every broadcast radio link connects these four straightforward parts:',
    components: [
      {
        name: 'Audio Source & Modulator',
        plainRole:
          'Takes music or speech and imprints it onto a steady station frequency.',
      },
      {
        name: 'High-Power Broadcast Antenna',
        plainRole:
          'Pushes the radio signal outward over tens or hundreds of kilometers.',
      },
      {
        name: 'Frequency Tuner',
        plainRole:
          'Filters out every rival station on the dial except the exact one you want to hear.',
      },
      {
        name: 'Envelope or Frequency Detector',
        plainRole:
          'Recovers the original voice or music cleanly so an amplifier can drive your speaker.',
      },
    ],
    parameterGuidesIntro:
      'Broadcast engineers balance audio loudness, radio dial width, and noise immunity. Inspect the four essential AM/FM parameters below.',
    parameterGuides: [
      {
        id: 'brd-mod-index',
        fullName: 'Amplitude Modulation Index',
        abbreviation: 'μ',
        unit: 'Dimensionless ratio (0 to 1 for clean AM)',
        simpleMeaning:
          'How strongly the audio wave squeezes and stretches the height of the AM carrier wave compared to its resting height.',
        whyItMatters:
          'If modulation index is too small, the audio sounds quiet compared to static; if it goes past 1.0 (over-modulation), the wave pinches shut and severely distorts the sound.',
        sourceType: 'Equipment Specification',
        howObtained:
          'Adjusted in the broadcast transmitter’s audio limiter to stay below 1.0 (typically 0.80–0.90) for crisp, legal broadcasting.',
        formulaLatex: '\\mu = \\frac{A_m}{A_c}',
        formulaVariables: [
          { symbol: 'μ', meaning: 'AM modulation depth ratio', unit: 'dimensionless' },
          { symbol: 'A_m', meaning: 'Peak amplitude of the audio message wave', unit: 'volts (V)' },
          { symbol: 'A_c', meaning: 'Peak amplitude of the resting carrier wave', unit: 'volts (V)' },
        ],
        numericalExampleSteps: [
          'Suppose resting carrier height is A_c = 10 V and audio swing is A_m = 8.5 V.',
          'Divide: μ = 8.5 / 10 = 0.85 (safe 85% modulation—no envelope pinching).',
          'If audio climbs to 12 V (μ = 1.20 > 1.0), the bottom envelope reverses phase and distorts!',
        ],
        numericalExampleResult: 'A_m = 8.5 V, A_c = 10 V → μ = 0.85',
        effectIfIncreased:
          'Up to μ = 1.0, voice becomes louder and more power-efficient; past 1.0, envelope detection breaks down and causes severe distortion.',
        effectIfDecreased:
          'Smaller μ wastes more power in the silent carrier and makes audio weaker against background static.',
        simulationEffect:
          'Updates Modulation Efficiency (%) and Output SINAD (dB) in the AM Broadcast simulation.',
      },
      {
        id: 'brd-efficiency',
        fullName: 'AM Power Efficiency (Carrier vs. Sidebands)',
        abbreviation: 'η',
        unit: 'Percentage (%)',
        simpleMeaning:
          'The fraction of transmitter electricity that actually carries your voice/music (sidebands) rather than sitting silently in the steady carrier wave.',
        whyItMatters:
          'Simple AM radios need that steady carrier to trace the wave outline easily, even though the carrier itself carries zero changing sound.',
        sourceType: 'Calculated Value',
        howObtained:
          'Calculated directly from the AM modulation index μ for a single tone.',
        formulaLatex: '\\eta = \\frac{\\mu^2}{2 + \\mu^2} \\times 100\\%',
        formulaVariables: [
          { symbol: 'η', meaning: 'Fraction of total power inside information sidebands', unit: '%' },
          { symbol: 'μ', meaning: 'AM modulation index', unit: 'dimensionless' },
        ],
        numericalExampleSteps: [
          'Plug the default lab modulation index μ = 0.85 into the efficiency formula:',
          'μ² = 0.85² = 0.7225.',
          'η = (0.7225 / (2 + 0.7225)) × 100% = (0.7225 / 2.7225) × 100% ≈ 26.5%.',
        ],
        numericalExampleResult: 'At μ = 0.85, 26.5% carries audio (73.5% stays in the carrier)',
        effectIfIncreased:
          'Higher modulation depth (up to μ = 1.0, max 33.3%) puts a larger share of electricity into the actual audio sidebands.',
        effectIfDecreased:
          'Lower modulation depth leaves nearly all transmitter power sitting in the unmodulated carrier.',
        simulationEffect:
          'Displayed directly as Modulation Efficiency (%) in the AM/FM comparison panel.',
      },
      {
        id: 'brd-fm-bw',
        fullName: 'FM Peak Deviation & Carson Occupied Bandwidth',
        abbreviation: 'Δf & B_T',
        unit: 'Kilohertz (kHz)',
        simpleMeaning:
          'Peak deviation is how far an FM station’s frequency swings back and forth for loud sounds; occupied bandwidth is how wide a spot on the radio dial the station takes up.',
        whyItMatters:
          'Swinging frequency wider lets FM ignore amplitude static and deliver studio-quality music—at the price of taking up 200 kHz on the FM dial instead of AM’s tight 10 kHz.',
        sourceType: 'Calculated Value',
        howObtained:
          'Computed using Carson’s Bandwidth Rule from peak frequency deviation (Δf) and highest audio tone (f_m).',
        formulaLatex: 'B_T = 2(\\Delta f + f_m)',
        formulaVariables: [
          { symbol: 'B_T', meaning: 'Total occupied RF channel bandwidth', unit: 'kHz' },
          { symbol: 'Δf', meaning: 'Maximum frequency swing from center station', unit: 'kHz' },
          { symbol: 'f_m', meaning: 'Highest audio frequency (15 kHz for broadcast FM)', unit: 'kHz' },
        ],
        numericalExampleSteps: [
          'Standard broadcast FM uses peak deviation Δf = 75 kHz and audio limit f_m = 15 kHz.',
          'Add them together: 75 + 15 = 90 kHz.',
          'Multiply by 2: B_T = 2 × 90 = 180 kHz (fitting comfortably inside a 200 kHz FM channel).',
        ],
        numericalExampleResult: 'Δf = 75 kHz → B_T = 180 kHz occupied FM width',
        effectIfIncreased:
          'Wider deviation boosts FM post-detection SNR and music clarity while taking up more radio dial width.',
        effectIfDecreased:
          'Narrower deviation saves dial space (used by walkie-talkies) with smaller FM noise suppression.',
        simulationEffect:
          'Directly changes Occupied Bandwidth (kHz) and Post-Detection SNR when FM mode is active.',
      },
      {
        id: 'brd-snr',
        fullName: 'Channel Signal-to-Noise Ratio',
        abbreviation: 'SNR',
        unit: 'Decibels (dB)',
        simpleMeaning:
          'How strong the radio station arrives compared to electrical static in the air.',
        whyItMatters:
          'Comparing AM and FM at the exact same channel SNR demonstrates why FM music stations stay crystal clear while AM stations crackle.',
        sourceType: 'Scenario or Geometry',
        howObtained:
          'Determined by transmitter distance and local electrical weather noise—and adjustable in the lab to compare AM vs FM side by side.',
        numericalExampleSteps: [
          'At 18 dB channel SNR, AM envelope recovery achieves roughly ~11 dB output clarity.',
          'At the exact same 18 dB channel SNR, Wideband FM boosts output SNR dramatically above 25 dB—until channel SNR drops below the ~10 dB FM threshold.',
        ],
        numericalExampleResult: 'Same 18 dB channel → FM vastly outperforms AM clarity',
        effectIfIncreased:
          'Stronger signal reduces static hiss in AM and keeps FM comfortably above threshold.',
        effectIfDecreased:
          'Weakening signal makes AM noisy right away and pushes FM toward its sudden static threshold.',
        simulationEffect:
          'Controls background noise on waveforms and drives Post-Detection SNR for both AM and FM.',
      },
    ],
    sandboxIntro:
      'Switch between AM and FM, adjust AM Modulation Index (try pushing past 1.0!) or FM Deviation, and watch power efficiency, bandwidth, and audio SNR respond live.',
    recommendedMethod: {
      methodName: 'Conventional AM (Envelope Detection) & FM Contrast',
      introductoryNote:
        'Introductory Learning Model: Start with Conventional AM because you can literally see the audio shape drawn along the outer edge of the wave, then compare it directly against FM to see why music stations sound cleaner.',
      problemItSolves:
        'How can one radio transmitter send voice or music so millions of inexpensive handheld radios can decode it cleanly without needing precision synchronization clocks?',
      howItWorksSimple:
        'In Conventional AM, the radio wave’s height rises and falls smoothly to trace the shape of the sound wave—so an inexpensive diode detector simply follows that outer outline ("envelope") right back to audio. By contrast, FM keeps wave height flat and shifts frequency for static-free music.',
      whySuitableForBeginners:
        'Conventional AM gives an unmistakable picture: the outer boundary of the high-frequency wave literally looks like the original sound wave, making Chapter 2 immediately clear before moving to suppressed-carrier methods or FM.',
      advantages: [
        'Receivers can be extraordinarily simple, inexpensive, and low-power.',
        'AM signals use narrow slices of radio spectrum (around 10 kHz) and bend nicely over hills and horizons.',
        'Comparing AM against FM teaches the classic engineering trade-off between simplicity/range and crystal-clear sound.',
      ],
      limitations: [
        'Much of Conventional AM’s power sits in the steady carrier rather than the information sidebands.',
        'Lightning and electrical motors create amplitude static bursts that AM receivers hear directly as crackle.',
      ],
      whyAdvancedDiffers:
        'To save wasted carrier power or deliver stereo sound without static, engineers move to DSB-SC / SSB (for two-way voice efficiency), Wideband FM (for high-fidelity stereo music), or digital HD Radio / DAB broadcasts.',
      realWorldExample:
        'Everyday AM talk radio (530–1700 kHz) and commercial aviation cockpit radio use Conventional AM, while music stations (88–108 MHz) upgrade to Wideband FM.',
      whatToObserveInSimulation: [
        'Look at the smooth outer outline (envelope) of the AM wave matching the slow sine-wave message.',
        'Notice that most of the power stays in the carrier—and see what goes wrong if Modulation Index goes above 1.0 (over-modulation).',
        'Switch from AM to FM at the same Channel SNR to watch Post-Detection SNR jump.',
      ],
    },
    explorePrompt:
      'Open the AM / FM Broadcast experiment in the Interactive Laboratory to inspect the AM envelope and compare it directly against Wideband FM.',
    learnMoreResources: [
      {
        kind: 'youtube',
        actionLabel: 'Watch and Learn',
        title: 'AM and FM Radio As Fast As Possible',
        provider: 'Techquickie (YouTube)',
        description:
          'Gives a fast, approachable visual tour of how AM changes wave height, how FM changes wave frequency, and why they sound different.',
        url: 'https://www.youtube.com/watch?v=w3M4cqAMWQs',
      },
      {
        kind: 'reading',
        actionLabel: 'Read and Explore',
        title: 'Radio and digital radio: How it works (AM and FM compared)',
        provider: 'Explain that Stuff',
        description:
          'Explains radio waves, transmitters, tuners, and the real-world strengths and weaknesses of AM versus FM in plain English.',
        url: 'https://www.explainthatstuff.com/radio.html',
      },
    ],
  },
  {
    applicationId: 'app-sdr-transceiver',
    friendlyTagline:
      'Turning one flexible radio hardware box into almost any kind of receiver or transmitter simply by changing software.',
    whatIsIt: [
      'Traditional radios are built with fixed physical parts wired specifically for one job—an AM radio can only play AM stations, and a walkie-talkie can only use its preset channels.',
      'A Software-Defined Radio (SDR) replaces most of those fixed electronic circuits with computer code. An antenna and converter chip turn radio waves straight into numbers, allowing software to listen to AM radio, FM music, weather satellites, or airplane signals—all with the same hardware.',
    ],
    helpfulTerms: [
      {
        term: 'Analog-to-Digital Converter (ADC)',
        plainDefinition:
          'A fast microchip that measures a smooth continuous radio wave thousands or millions of times a second and turns it into numbers a computer can read.',
      },
      {
        term: 'Quantization',
        plainDefinition:
          'Rounding a smooth real-world voltage to the nearest discrete stair-step number that fits inside the computer’s bits.',
      },
      {
        term: 'Baseband',
        plainDefinition:
          'The slow original message signal after software shifts a high-frequency radio station down near 0 Hz so a computer can easily process it.',
      },
    ],
    whereUsedIntro:
      'Software-Defined Radio powers modern wireless testing, hobbyist radio exploration, and flexible aerospace links:',
    realWorldUses: [
      {
        place: 'University Labs & Radio Hobbyists',
        explanation:
          'A single $30 USB receiver lets students visually explore FM radio, weather balloons, and aircraft location broadcasts on a laptop.',
      },
      {
        place: 'Spacecraft & Satellites in Orbit',
        explanation:
          'Engineers can upload a software update from Earth to give an orbiting satellite a new communication mode without launching new hardware.',
      },
      {
        place: 'Modern Cellular Base Stations',
        explanation:
          'Lets telecom towers adapt to new wireless standards through software upgrades rather than climbing every tower to swap circuit boards.',
      },
    ],
    howItWorksIntro:
      'Instead of tuning physical knobs and coils, an SDR converts incoming radio waves into digital numbers once and does all the tuning in code:',
    howItWorksSteps: [
      'An antenna captures a wide slice of invisible radio waves floating through the air.',
      'A simple front-end amplifies the weak waves and shifts them into a convenient frequency range.',
      'An Analog-to-Digital Converter (ADC) snapshots the wave millions of times per second into a stream of numbers.',
      'Software running on a computer draws the live spectrum and lets you pick a station with a mouse click instead of a hardware dial.',
      'Digital math filters out neighboring stations and decodes AM, FM, or digital messages straight to your speakers or screen.',
    ],
    flowNodes: [
      { id: 'sdr-1', label: 'Antenna', sublabel: 'Captures wide spectrum' },
      { id: 'sdr-2', label: 'RF Front End', sublabel: 'Amplifies faint waves' },
      { id: 'sdr-3', label: 'ADC Chip', sublabel: 'Snapshots wave to numbers' },
      { id: 'sdr-4', label: 'Software Tuner', sublabel: 'Selects signal in code' },
      { id: 'sdr-5', label: 'DSP Decoder', sublabel: 'Decodes AM/FM/Digital' },
      { id: 'sdr-6', label: 'Audio / Screen', sublabel: 'Plays & plots result' },
    ],
    componentsIntro:
      'An SDR splits hardware and software cleanly into four parts:',
    components: [
      {
        name: 'Broadband Antenna',
        plainRole:
          'Picks up many different radio services across wide frequency ranges at once.',
      },
      {
        name: 'Analog-to-Digital Converter (ADC)',
        plainRole:
          'Bridges the physical world and the computer by turning smooth waves into fast lists of numbers.',
      },
      {
        name: 'Digital Filter & Tuner Code',
        plainRole:
          'Replaces physical coils and capacitors with precise mathematical filters inside software.',
      },
      {
        name: 'Software Demodulator',
        plainRole:
          'Runs selectable code modules—one click decodes AM, another decodes FM, and another decodes digital signals.',
      },
    ],
    parameterGuidesIntro:
      'In an SDR, digital converter bits, sampling speed, and software filter boundaries replace physical knobs. Explore what each parameter represents below.',
    parameterGuides: [
      {
        id: 'sdr-adc-bits',
        fullName: 'Analog-to-Digital Converter Resolution & Quantization SNR',
        abbreviation: 'ADC Bits (N) & SQNR',
        unit: 'Bits & Decibels (dB)',
        simpleMeaning:
          'How many stair-steps the converter uses to measure wave height (2^N steps). More bits make finer steps and leave less rounding noise.',
        whyItMatters:
          'If a nearby strong station shouts while you try to hear a whisper-quiet station, a low-bit ADC rounds off the whisper into digital graininess (quantization noise).',
        sourceType: 'Equipment Specification',
        howObtained:
          'Specified by the SDR’s Analog-to-Digital Converter chip (for example, 8 bits on budget USB dongles vs 12–16 bits on lab SDRs).',
        formulaLatex: '\\text{SQNR}(\\text{dB}) = 6.02\\,N + 1.76',
        formulaVariables: [
          { symbol: 'SQNR', meaning: 'Ideal Signal-to-Quantization-Noise Ratio', unit: 'dB' },
          { symbol: 'N', meaning: 'Number of ADC bits per sample', unit: 'bits' },
        ],
        numericalExampleSteps: [
          'An 8-bit ADC has 2⁸ = 256 voltage steps: SQNR = 6.02(8) + 1.76 = 49.9 dB.',
          'A 12-bit SDR ADC has 2¹² = 4,096 voltage steps: SQNR = 6.02(12) + 1.76 = 74.0 dB.',
          'Every +1 bit adds ~6.02 dB (4× better power precision)!',
        ],
        numericalExampleResult: '8-bit = 49.9 dB SQNR vs 12-bit = 74.0 dB SQNR',
        effectIfIncreased:
          'More ADC bits drop the quantization noise floor dramatically so faint signals stay crisp beside strong neighbors.',
        effectIfDecreased:
          'Dropping toward 4–6 bits creates visible staircase distortion and raises background digital noise.',
        simulationEffect:
          'Updates Theoretical & Measured SQNR (dB) and the digital noise floor in the SDR engine.',
      },
      {
        id: 'sdr-sample-rate',
        fullName: 'Sample Rate & Nyquist Span',
        abbreviation: 'fs',
        unit: 'Samples per second (sps / ksps)',
        simpleMeaning:
          'How many snapshots of the radio wave the ADC records every single second.',
        whyItMatters:
          'According to the Nyquist sampling rule, you must sample at least twice as fast as the highest frequency in your slice—so faster sampling lets your screen inspect a wider slice of radio spectrum at once.',
        sourceType: 'Equipment Specification',
        howObtained:
          'Configured in SDR software up to the hardware’s maximum USB or chip speed.',
        formulaLatex: 'f_{\\max} = \\frac{f_s}{2}',
        formulaVariables: [
          { symbol: 'f_max', meaning: 'Highest distinct frequency captured cleanly', unit: 'Hz' },
          { symbol: 'f_s', meaning: 'ADC sampling frequency', unit: 'samples/second (Hz)' },
        ],
        numericalExampleSteps: [
          'At the simulation’s DSP sample rate f_s = 8,192 samples/sec:',
          'The Nyquist half-rate is f_max = 8,192 / 2 = 4,096 Hz.',
          'In complex I/Q SDR receivers, you can observe the full ±4,096 Hz span around your tuned frequency.',
        ],
        numericalExampleResult: '8,192 sps captures ±4,096 Hz around center',
        effectIfIncreased:
          'Higher sample rate widens the live radio waterfall span you can watch simultaneously.',
        effectIfDecreased:
          'Lower sample rate narrows the visible slice and requires tighter analog pre-filtering.',
        simulationEffect:
          'Sets digital time step and spectrum axis span in the SDR simulator.',
      },
      {
        id: 'sdr-lpf',
        fullName: 'Digital Low-Pass Filter Cutoff',
        abbreviation: 'f_cutoff',
        unit: 'Hertz (Hz) or Ratio of Sample Rate',
        simpleMeaning:
          'A mathematical boundary inside software that lets the tuned station pass cleanly to your speaker while muting nearby stations at higher frequencies.',
        whyItMatters:
          'In older radios, narrowing a filter meant physically soldering different crystals. In SDR, changing filter width is a single slider!',
        sourceType: 'Calculated Value',
        howObtained:
          'Calculated by multiplying your chosen filter cutoff ratio by the sample rate (f_cutoff = ratio × f_s).',
        formulaLatex: 'f_{\\text{cutoff}} = r_{\\text{LPF}} \\cdot f_s',
        formulaVariables: [
          { symbol: 'f_cutoff', meaning: 'Passband edge frequency kept by software', unit: 'Hz' },
          { symbol: 'r_LPF', meaning: 'Normalized cutoff ratio (0.10 to 0.40)', unit: 'dimensionless' },
          { symbol: 'f_s', meaning: 'Sample rate', unit: 'Hz' },
        ],
        numericalExampleSteps: [
          'With default lab sample rate f_s = 8,192 Hz and cutoff ratio r_LPF = 0.22:',
          'f_cutoff = 0.22 × 8,192 ≈ 1,802 Hz.',
          'Any interference above 1,802 Hz is attenuated by the 33-tap FIR software filter.',
        ],
        numericalExampleResult: '0.22 × 8,192 Hz = 1,802 Hz filter cutoff',
        effectIfIncreased:
          'Wider cutoff passes wide modulation cleanly but admits more out-of-band noise.',
        effectIfDecreased:
          'Tighter cutoff rejects neighboring noise, though cutting too low trims off the signal itself.',
        simulationEffect:
          'Updates LPF Cutoff (Hz), FIR response curve, and Output SINAD (dB).',
      },
      {
        id: 'sdr-irr',
        fullName: 'I/Q Balance & Image Rejection Ratio',
        abbreviation: 'IRR',
        unit: 'Decibels (dB)',
        simpleMeaning:
          'Measures how cleanly the SDR’s two 90°-shifted software channels (In-phase I and Quadrature Q) stay balanced so mirror-image ghost stations do not leak through.',
        whyItMatters:
          'Perfect I/Q paths distinguish positive frequencies (+f) from negative frequencies (−f). Even small hardware mismatches let ghost images bleed onto your tuned station.',
        sourceType: 'Measured Signal',
        howObtained:
          'Computed from amplitude mismatch and phase error between the I and Q receiver branches.',
        numericalExampleSteps: [
          'With 0% gain mismatch and 0° phase mismatch, mirror images are suppressed by 65 dB.',
          'Introducing 15% gain imbalance drops Image Rejection Ratio sharply below 25 dB, creating a visible mirror spur on the opposite side of 0 Hz.',
        ],
        numericalExampleResult: 'Perfect I/Q = 65 dB rejection; mismatch creates mirror spur',
        effectIfIncreased:
          'Higher IRR means cleaner separation between desired stations and mirror-frequency ghosts.',
        effectIfDecreased:
          'Lower IRR lets unwanted mirror stations leak into the recovered audio.',
        simulationEffect:
          'Updates Image Rejection Ratio (dB) in the SDR receiver measurements.',
      },
    ],
    sandboxIntro:
      'Adjust ADC Resolution (bits), Channel SNR, and Digital Filter Cutoff below to compute live Quantization SNR (SQNR), filter edge frequency, and recovered SINAD.',
    recommendedMethod: {
      methodName: 'Software-Tuned Baseband Reception (AM / FM in Software)',
      introductoryNote:
        'Introductory Learning Model: Start by using software math to tune and decode a familiar AM or FM station cleanly. Once comfortable, the exact same SDR hardware runs advanced SSB, QPSK, and I/Q digital transceivers.',
      problemItSolves:
        'Building a brand-new circuit board every time you want to experiment with a different radio standard is slow and expensive. How can students explore many signal types on one platform?',
      howItWorksSimple:
        'The hardware captures raw radio waves into digital samples just once. Then simple software math acts like a universal radio tuner—first decoding familiar AM or FM stations so you can verify your setup works before moving to advanced modes.',
      whySuitableForBeginners:
        'By seeing AM or FM decoded purely in software side-by-side with its live frequency spectrum, you quickly realize that modulation and filtering are not mysterious magic boxes—they are clear mathematical steps you can adjust live.',
      advantages: [
        'One flexible piece of hardware can experiment with dozens of radio signals.',
        'Shows live spectrum visuals right alongside recovered audio so learning is immediate.',
        'Updates and improvements require only software changes, never soldering new parts.',
      ],
      limitations: [
        'Fast Analog-to-Digital converters and computers use more battery power than a tiny single-purpose analog radio chip.',
        'Wideband receivers can be overloaded if a very strong nearby transmitter sits close to a weak signal you want to hear.',
      ],
      whyAdvancedDiffers:
        'Once you grasp software tuning with simple AM/FM, engineers unlock full complex I/Q processing and Hilbert-transform Single-Sideband (SSB) or wideband digital OFDM transceivers—cutting wasted bandwidth in half and supporting high-speed data.',
      realWorldExample:
        'Plugging an inexpensive RTL-SDR USB stick into a laptop lets beginners click on local FM music stations on a live spectrum waterfall and immediately switch over to tracking aircraft or weather balloons.',
      whatToObserveInSimulation: [
        'Watch how changing ADC Bits changes Quantization SNR by ~6 dB per bit.',
        'See how Digital Low-Pass Cutoff Frequency scales directly with sample rate.',
        'Switch into the full SDR Laboratory to observe I/Q imbalance mirror spurs in real time.',
      ],
    },
    explorePrompt:
      'Open the Software-Defined Radio experiment in the Interactive Laboratory to explore ADC quantization, FIR filtering, and I/Q image rejection live.',
    learnMoreResources: [
      {
        kind: 'youtube',
        actionLabel: 'Watch and Learn',
        title: '#286 How does Software Defined Radio (SDR) work under the Hood?',
        provider: 'Andreas Spiess (YouTube)',
        description:
          'Explains clearly how moving tuning and filtering from analog circuits into digital software lets one device hear almost any signal.',
        url: 'https://www.youtube.com/watch?v=xQVm-YTKR9s',
      },
      {
        kind: 'reading',
        actionLabel: 'Read and Explore',
        title: 'Introduction to Software-Defined Radio & DSP',
        provider: 'PySDR (Dr. Marc Lichtman)',
        description:
          'Provides an approachable, visual beginner chapter explaining what SDR is, how sampling captures radio waves, and how software decodes them.',
        url: 'https://pysdr.org/content/intro.html',
      },
    ],
  },
];

export function getBeginnerGuideByApplicationId(
  applicationId: string
): BeginnerApplicationGuide | undefined {
  return beginnerApplicationGuides.find((g) => g.applicationId === applicationId);
}
