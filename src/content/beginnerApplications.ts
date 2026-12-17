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
        effectIfIncreased:
          'Higher SNR produces smoother waveforms, steady constant-envelope I/Q circles, and cleaner recovered audio/telemetry.',
        effectIfDecreased:
          'Lower SNR buries the waveform in jagged thermal static and causes Link Margin to turn negative.',
        simulationEffect:
          'Controls noise visible on the Satellite time waveform, RF spectrum floor, and I/Q phasor circle.',
      },
    ],
    sandboxIntro:
      'Adjust Spacecraft Transmit Power, Ground Dish Gain, and Slant Range below to watch the exact Satellite link equations recalculate step by step.',
    recommendedMethod: {
      methodName: 'Analog FM (Frequency Modulation)',
      introductoryNote:
        'Analog Link Model: We use Analog FM and Phase Modulation (PM) because they maintain a constant-strength wave envelope cleanly in waveforms while demonstrating Chapter 3 & 4 power-bandwidth trade-offs.',
      problemItSolves:
        'Spacecraft power amplifiers distort waves if the wave height keeps jumping up and down, and long space journeys add background noise. We need a signal whose height stays steady while shrugging off amplitude noise.',
      howItWorksSimple:
        'Instead of making the radio wave taller or shorter to carry information, Analog FM keeps the wave height completely steady and gently squeezes or stretches the spacing (frequency) between wave peaks to match the message.',
      whySuitableForBeginners:
        'You can actually see Analog FM working with your own eyes: the wave height stays flat like a ruler while the ripples bunch closer together or spread apart, connecting directly to Chapter 3 without extra coding layers.',
      advantages: [
        'Constant wave height lets spacecraft amplifiers run at maximum efficiency without distorting the signal.',
        'Resistant to electrical static and sudden dips in signal loudness.',
        'Easy to visualize how frequency changes carry an original message wave.',
      ],
      limitations: [
        'Uses a wider slice of radio frequencies than narrowband amplitude modulation.',
        'Requires pre-detection SNR above the ~10 dB FM threshold to avoid sudden noise clicks.',
      ],
      whyAdvancedDiffers:
        'To push space links farther with limited solar power, engineers tune the FM deviation index (β), switch between FM and narrowband Phase Modulation (PM), and pair cryogenic ground LNAs with large parabolic dishes.',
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
      'Guiding modulated beams of invisible infrared laser light through hair-thin glass strands across cities and oceans.',
    whatIsIt: [
      'Optical fiber communication sends continuous analog or RF waveforms on beams of light traveling inside ultra-pure strands of flexible glass thinner than a human hair.',
      'Instead of pushing electricity through heavy copper wires—which lose signal quickly and pick up electrical interference—fiber optics trap light inside glass by bouncing it off the walls endlessly, carrying wide-bandwidth voice, video, and telemetry signals across cities and oceans.',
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
          'A fast light sensor at the far end of the fiber that turns incoming optical waves back into smooth electrical waveforms.',
      },
    ],
    whereUsedIntro:
      'Optical fiber links carry radio-over-fiber, cable distribution, and long-haul backbone traffic around the world:',
    realWorldUses: [
      {
        place: 'Home & Campus Fiber Links',
        explanation:
          'Brings wide-bandwidth signals into neighborhoods without slowing down during storms or electrical interference.',
      },
      {
        place: 'Undersea Transoceanic Cables',
        explanation:
          'Bundles of glass fibers laid across ocean floors connect continents using inline optical amplifiers every 60–100 kilometers.',
      },
      {
        place: 'Remote Antenna & Radio-over-Fiber Feeds',
        explanation:
          'Carries analog RF and IF waveforms smoothly between central stations and distant towers without heavy coaxial cable loss.',
      },
    ],
    howItWorksIntro:
      'Sending a waveform down an optical fiber works much like guiding an invisible laser beam through a curved glass tunnel:',
    howItWorksSteps: [
      'A continuous baseband waveform or audio signal feeds an optical modulator.',
      'A laser transmitter varies either light brightness (Analog Optical AM) or optical frequency/phase (Analog Optical FM) smoothly.',
      'The light enters the glass fiber core, where total internal reflection keeps the beam trapped inside even when the cable bends.',
      'Every 50 to 100 kilometers on long routes, optical amplifiers refresh the light brightness before it fades.',
      'At the destination, a coherent optical detector and dispersion equalizer recover the clean continuous waveform.',
    ],
    flowNodes: [
      { id: 'opt-1', label: 'Baseband Signal', sublabel: 'Continuous m(t)' },
      { id: 'opt-2', label: 'Laser Modulator', sublabel: 'Optical AM or FM' },
      { id: 'opt-3', label: 'Glass Fiber', sublabel: 'Attenuation + Dispersion' },
      { id: 'opt-4', label: 'Coherent Detector', sublabel: 'Mixes with LO laser' },
      { id: 'opt-5', label: 'Recovered Wave', sublabel: 'Equalized m(t) out' },
    ],
    componentsIntro:
      'An optical fiber communication link connects four essential building blocks:',
    components: [
      {
        name: 'Continuous-Wave Laser & Optical Modulator',
        plainRole:
          'Imprints smooth baseband amplitude or frequency variations onto a 1550 nm or 1310 nm infrared laser beam.',
      },
      {
        name: 'Glass Fiber Cable',
        plainRole:
          'Guides the light beam smoothly from source to destination while blocking outside radio interference.',
      },
      {
        name: 'Optical Amplifier (EDFA) & Photodiode',
        plainRole:
          'Boosts faint optical waves mid-span and converts arriving light back into electrical I/Q signals.',
      },
      {
        name: 'Chromatic Dispersion Equalizer',
        plainRole:
          'Applies the inverse quadratic phase filter H_CD⁻¹(ω) so smeared signal envelopes snap back into focus.',
      },
    ],
    parameterGuidesIntro:
      'Glass fiber carries light remarkably far, yet distance, wavelength, and modulation bandwidth still govern link quality. Explore the key optical parameters and formulas below.',
    parameterGuides: [
      {
        id: 'opt-wavelength',
        fullName: 'Optical Wavelength',
        abbreviation: 'λ',
        unit: 'Nanometers (nm — billionths of a meter)',
        simpleMeaning:
          'The specific infrared "color" of the laser beam traveling inside the glass fiber (invisible to human eyes).',
        whyItMatters:
          'Standard silica glass lets 1550 nm infrared light pass with the least dimming (0.20 dB/km), whereas 1310 nm suffers slightly more dimming (0.35 dB/km) but almost zero waveform smearing.',
        sourceType: 'Equipment Specification',
        howObtained:
          'Chosen by selecting the laser transmitter module (1310 nm for shorter low-dispersion links, 1550 nm for long amplified spans).',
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
        effectIfIncreased:
          'Longer fiber or higher attenuation dims the arriving laser beam and reduces Optical Signal-to-Noise Ratio.',
        effectIfDecreased:
          'Shorter spans keep the arriving light brighter with lower noise.',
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
          'Optical amplifiers boost weak light without converting it back to electricity, but they also add a little spontaneous light hiss. Keeping OSNR high keeps the recovered analog signal crisp.',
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
        effectIfIncreased:
          'Higher OSNR yields tight I/Q trajectories, low envelope EVM (%), and high Output SNR.',
        effectIfDecreased:
          'Lower OSNR adds noise to the recovered waveform and lowers Demodulated Output SNR.',
        simulationEffect:
          'Controls OSNR (dB), Envelope EVM (%), and Output SNR (dB) in the Optical simulation.',
      },
      {
        id: 'opt-mod-bw',
        fullName: 'Optical Modulation Bandwidth & Dispersion Broadening',
        abbreviation: 'B_mod & Δt',
        unit: 'Gigahertz (GHz) & Picoseconds (ps)',
        simpleMeaning:
          'Modulation bandwidth measures how fast the laser signal varies; dispersion broadening measures how much those fast waves smear apart inside glass.',
        whyItMatters:
          'Wider modulation bandwidth carries faster waveforms, but glass colors travel at slightly different speeds—so higher bandwidth smears faster unless Chromatic Dispersion Equalization is active.',
        sourceType: 'Calculated Value',
        howObtained:
          'Computed from fiber dispersion D, span length L, and optical spectral width Δλ proportional to modulation bandwidth.',
        formulaLatex: '\\Delta t \\approx |D| \\cdot L \\cdot \\left(\\frac{\\lambda^2}{c}\\, B_{\\text{mod}}\\right)',
        formulaVariables: [
          { symbol: '\\Delta t', meaning: 'Group-velocity dispersion time smear', unit: 'ps' },
          { symbol: 'D', meaning: 'Fiber dispersion coefficient (~17 ps/(nm·km) at 1550 nm)', unit: 'ps/(nm·km)' },
          { symbol: 'B_{\\text{mod}}', meaning: 'Baseband modulation bandwidth', unit: 'GHz' },
        ],
        effectIfIncreased:
          'Wider modulation bandwidth captures more ASE noise and intensifies quadratic dispersion smearing across long spans.',
        effectIfDecreased:
          'Narrower modulation bandwidth resists dispersion smearing and admits less amplifier noise.',
        simulationEffect:
          'Updates dispersion broadening factor, Envelope EVM (%), and Demodulated Output SNR in the Optical engine.',
      },
    ],
    sandboxIntro:
      'Test how Laser Wavelength, Fiber Span Length, and Modulation Bandwidth affect total fiber loss, Optical SNR, and Demodulated Output SNR.',
    recommendedMethod: {
      methodName: 'Analog Optical FM (Constant-Envelope Laser Modulation)',
      introductoryNote:
        'Analog Optical Model: Compare constant-envelope Analog Optical FM against intensity-varying Analog Optical AM—seeing directly how Chapter 1 dispersion filtering and Chapter 2–4 modulation noise immunity apply to laser fiber links.',
      problemItSolves:
        'How can an optical link carry wide-bandwidth continuous signals over tens or hundreds of kilometers of glass fiber despite attenuation, EDFA optical noise, and chromatic dispersion?',
      howItWorksSimple:
        'Analog Optical FM keeps total laser brightness steady while varying optical phase/frequency around 1550 nm, whereas Analog Optical AM varies field amplitude directly—allowing you to compare envelope distortion and noise performance side by side.',
      whySuitableForBeginners:
        'Using familiar continuous AM and FM waveforms lets you apply Chapters 1–4 directly to real laser physics without needing digital constellation coding first.',
      advantages: [
        'Constant optical envelope in FM mode resists intensity-dependent laser/fiber nonlinear distortion.',
        'Coherent I/Q detection recovers both optical amplitude and phase so inverse LTI dispersion filtering works cleanly.',
        '1550 nm single-mode fiber delivers only ~0.20 dB/km loss across long spans.',
      ],
      limitations: [
        'Wide modulation bandwidths suffer strong chromatic dispersion at 1550 nm unless dispersion equalization is enabled.',
        'High launch power (> +3 dBm) introduces nonlinear Kerr phase distortion in glass fiber.',
      ],
      whyAdvancedDiffers:
        'Long-haul commercial submarine and metro backbones refine this exact coherent I/Q optical hardware by carefully optimizing launch power, inline EDFA noise figures, narrow-linewidth local-oscillator lasers, and adaptive chromatic-dispersion LTI filters.',
      realWorldExample:
        'Analog radio-over-fiber (RoF) systems and CATV/antenna remoting trunks modulate continuous RF signals directly onto 1550 nm lasers to feed remote cellular and broadcast towers over kilometers of low-loss glass.',
      whatToObserveInSimulation: [
        'Watch how longer fiber spans lower OSNR (dB) due to cumulative dB/km attenuation.',
        'See how 1550 nm loses less light per km than 1310 nm while causing more chromatic dispersion broadening.',
        'Toggle Chromatic Dispersion Equalization OFF vs. ON to see blurred waveforms and distorted I/Q circles snap back cleanly.',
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
        effectIfIncreased:
          'More antennas produce a narrower, stronger beam, boosting Effective SNR and Shannon channel capacity when pointed correctly.',
        effectIfDecreased:
          'Fewer antennas spread energy more broadly with lower received signal strength.',
        simulationEffect:
          'Sharpens the polar beam pattern and raises Effective SNR (dB) and Channel Capacity (Mbps).',
      },
      {
        id: 'cel-delay-spread',
        fullName: 'Multipath Delay Spread & Coherence Bandwidth',
        abbreviation: 'τ_rms & Bc',
        unit: 'Nanoseconds (ns) & Megahertz (MHz)',
        simpleMeaning:
          'Delay spread is the time gap between the direct wave from the tower and echoes bouncing off nearby buildings. Coherence bandwidth is how wide a frequency slice stays smooth before echoes cause deep signal dips.',
        whyItMatters:
          'When echoes arrive hundreds of nanoseconds late, wideband signals develop deep frequency-selective fades across their passband unless an inverse LTI channel equalizer restores the flat channel response.',
        sourceType: 'Calculated Value',
        howObtained:
          'Estimated from the city environment (open suburbs have small delay spread ~40 ns; dense skyscrapers create 150–300 ns echoes).',
        formulaLatex: 'B_c \\approx \\frac{1}{5 \\cdot \\tau_{\\text{rms}}}',
        formulaVariables: [
          { symbol: 'B_c', meaning: 'Coherence bandwidth (flat-fading slice width)', unit: 'Hz' },
          { symbol: 'τ_rms', meaning: 'Multipath echo delay spread', unit: 'seconds (s)' },
        ],
        effectIfIncreased:
          'Longer building echoes shrink coherence bandwidth and carve deeper frequency notches across the passband.',
        effectIfDecreased:
          'Cleaner line-of-sight paths flatten the spectrum and lower envelope distortion.',
        simulationEffect:
          'Updates Coherence Bandwidth (MHz), multipath notches |H(f)|, and Output SNR (dB).',
      },
      {
        id: 'cel-bandwidth',
        fullName: 'Channel Bandwidth & Shannon Capacity Bound',
        abbreviation: 'B & C',
        unit: 'Megahertz (MHz) & Megabits per second (Mbps)',
        simpleMeaning:
          'Bandwidth is the width of the radio highway lane assigned to your link; Shannon capacity tells you the theoretical ceiling on information flow across that noisy channel.',
        whyItMatters:
          'Wider channels act like multi-lane highways—combining with high array-focused SNR via the Shannon–Hartley theorem from Chapter 1 to set maximum link capability.',
        sourceType: 'Calculated Value',
        howObtained:
          'Computed directly from channel bandwidth B and Effective SNR via C = B · log₂(1 + SNR_eff).',
        formulaLatex: 'C = B \\log_2(1 + \\text{SNR}_{\\text{eff}})',
        formulaVariables: [
          { symbol: 'C', meaning: 'Theoretical Shannon–Hartley channel capacity', unit: 'Mbps' },
          { symbol: 'B', meaning: 'Assigned RF channel bandwidth', unit: 'MHz' },
          { symbol: '\\text{SNR}_{\\text{eff}}', meaning: 'Linear Effective Signal-to-Noise Ratio', unit: 'ratio' },
        ],
        effectIfIncreased:
          'Wider bandwidth directly increases theoretical capacity when signal strength stays above noise.',
        effectIfDecreased:
          'Narrower bandwidth lowers maximum capacity while occupying less scarce radio spectrum.',
        simulationEffect:
          'Directly scales Shannon Channel Capacity (Mbps) in the Phased MIMO simulator.',
      },
    ],
    sandboxIntro:
      'Adjust Carrier Band, Number of Tower Antennas, and Building Multipath Spread below to see how beam gain, effective signal strength, and Shannon capacity change.',
    recommendedMethod: {
      methodName: 'Analog FM with Phased-Array Beamforming',
      introductoryNote:
        'Analog Wireless & Phased-Array Model: We pair constant-envelope Analog FM (or AM for comparison) with multi-antenna beam steering and Chapter 1 LTI multipath equalization so you can master beam gain and fading before exploring future digital links.',
      problemItSolves:
        'Mobile wireless engineers must keep a continuous signal clear between moving users and base stations even as 28 GHz path loss weakens the wave and city buildings create overlapping echo notches.',
      howItWorksSimple:
        'Multiple antenna elements shift carrier phase smoothly to point energy straight toward the user, while constant-envelope Analog FM carries the signal without relying on fragile wave-height variations.',
      whySuitableForBeginners:
        'Connecting Chapter 1 complex I/Q phasors, Chapter 1 LTI equalization, Chapter 3 FM/AM waves, and Chapter 4 path loss lets you see every layer of modern wireless array physics clearly.',
      advantages: [
        'Directional array beamforming focuses energy directly at the target user (+3 dB per doubling of antennas).',
        'Constant-envelope FM resists moderate signal-strength dips as users move around obstacles.',
        'LTI channel equalization cancels building-echo notches across wide channels.',
      ],
      limitations: [
        'High 28 GHz millimeter-wave carriers lose power quickly through walls and rain.',
        'Narrow beams from 64-element arrays lose gain rapidly if the beam steering angle lags behind a moving user.',
      ],
      whyAdvancedDiffers:
        'Large base stations scale this same phase-steered antenna geometry to dozens of elements (Massive MIMO), dynamically tracking multiple mobile users and compensating frequency-selective multipath echoes in real time.',
      realWorldExample:
        'First-generation mobile voice systems used constant-envelope Analog FM across cellular towers, while directional millimeter-wave point-to-point relays combine high-gain phased arrays with wideband LTI equalizers.',
      whatToObserveInSimulation: [
        'Increase Antenna Elements from 4 to 64 and watch Beamforming Array Gain jump from 6 dB to 18 dB.',
        'Increase Multipath Delay Spread to see Coherence Bandwidth shrink as echoes bounce off city buildings.',
        'Toggle LTI Channel Equalizer ON vs. OFF under heavy multipath to observe Output SNR and Distortion (%) recover.',
      ],
    },
    explorePrompt:
      'Open the Phased-Array & Massive MIMO experiment in the Interactive Laboratory to explore antenna beam steering and LTI multipath equalization.',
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
          'Introduces cells, base stations, spectrum sharing, and how mobile radio networks link users across cities.',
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
        effectIfIncreased:
          'Up to μ = 1.0, voice becomes louder and more power-efficient; past 1.0, envelope detection breaks down and causes severe distortion.',
        effectIfDecreased:
          'Smaller μ wastes more power in the silent carrier and makes audio weaker against background static.',
        simulationEffect:
          'Updates Modulation Efficiency (%) and Output SNR (dB) in the AM Broadcast simulation.',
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
      'Turning one flexible quadrature I/Q radio platform into an AM, DSB-SC, SSB, or FM receiver simply by reconfiguring mathematical blocks.',
    whatIsIt: [
      'Traditional radios are built with fixed physical parts wired specifically for one job—an AM radio can only play AM stations, and a single-band walkie-talkie can only use its preset filter.',
      'A Software-Defined Radio (SDR) replaces fixed intermediate-frequency crystals and analog discriminators with flexible mathematical mixing, Hilbert 90° phase shifting, and linear filtering—allowing one platform to tune and demodulate AM, DSB-SC, SSB-USB, or FM signals seamlessly.',
    ],
    helpfulTerms: [
      {
        term: 'Quadrature I & Q Channels',
        plainDefinition:
          'Two parallel signal paths shifted by exactly 90° (cosine and sine) so a receiver can tell positive frequencies apart from negative mirror frequencies.',
      },
      {
        term: 'Hilbert Transform (90° Shift)',
        plainDefinition:
          'A mathematical phase shifter that delays every frequency component by 90° so one sideband can be cancelled cleanly.',
      },
      {
        term: 'Baseband',
        plainDefinition:
          'The slow original message signal after quadrature mixing shifts a high-frequency radio station down near 0 Hz.',
      },
    ],
    whereUsedIntro:
      'Reconfigurable SDR platforms power university wireless testing, radio exploration, and flexible aerospace links:',
    realWorldUses: [
      {
        place: 'University Labs & Radio Hobbyists',
        explanation:
          'A single USB receiver lets students visually explore AM broadcasts, FM stations, weather satellites, and shortwave SSB on a laptop.',
      },
      {
        place: 'Spacecraft & Ground-Station Receivers',
        explanation:
          'Engineers can reconfigure modulation parameters and filter bandwidths without physically rewiring receiver boards.',
      },
      {
        place: 'Multi-Band RF Testbeds',
        explanation:
          'Lets one laboratory transceiver switch instantly between envelope AM, coherent DSB-SC, single-sideband SSB-USB, and wideband FM.',
      },
    ],
    howItWorksIntro:
      'Instead of swapping physical crystals and coils, an SDR tunes incoming RF waves through quadrature I/Q mixing and mathematical filtering:',
    howItWorksSteps: [
      'A broadband antenna captures a wide slice of radio waves floating through the air.',
      'A low-noise front end amplifies the weak waves and shifts them to an intermediate carrier offset.',
      'A quadrature I/Q mixer splits the wave into In-phase (I) and 90°-shifted Quadrature (Q) branches.',
      'A linear-phase low-pass filter removes out-of-band noise and unwanted neighboring stations.',
      'Hilbert phasing and selectable demodulators recover clean AM, DSB-SC, SSB-USB, or FM audio and display the live spectrum.',
    ],
    flowNodes: [
      { id: 'sdr-1', label: 'Antenna', sublabel: 'Captures wide RF band' },
      { id: 'sdr-2', label: 'RF Front End', sublabel: 'Amplifies faint waves' },
      { id: 'sdr-3', label: 'Quad I/Q Mixer', sublabel: 'Splits 0° & 90° paths' },
      { id: 'sdr-4', label: 'LTI Low-Pass', sublabel: 'Trims adjacent noise' },
      { id: 'sdr-5', label: 'Hilbert & Demod', sublabel: 'SSB / AM / DSB / FM' },
      { id: 'sdr-6', label: 'Audio / Screen', sublabel: 'Plots wave & spectrum' },
    ],
    componentsIntro:
      'A quadrature SDR pipeline connects four clean functional blocks:',
    components: [
      {
        name: 'Broadband Antenna & LNA',
        plainRole:
          'Captures many different radio stations at once while keeping front-end thermal noise low.',
      },
      {
        name: 'Quadrature I/Q Mixer & LO',
        plainRole:
          'Shifts the tuned radio frequency down near 0 Hz using cosine (I) and sine (Q) local oscillators.',
      },
      {
        name: 'Windowed-Sinc LTI Low-Pass Filter',
        plainRole:
          'Replaces fixed ceramic or crystal IF filters with a tunable mathematical passband cutoff.',
      },
      {
        name: 'Hilbert Analytic & Analog Demodulator',
        plainRole:
          'Cancels negative mirror bands for SSB-USB and decodes AM, DSB-SC, or FM cleanly.',
      },
    ],
    parameterGuidesIntro:
      'In a quadrature SDR, I/Q balance, IF offset, Hilbert phasing, and LTI filter cutoff replace physical tuning coils. Explore what each parameter represents below.',
    parameterGuides: [
      {
        id: 'sdr-irr',
        fullName: 'I/Q Balance & Image Rejection Ratio',
        abbreviation: 'ε & IRR',
        unit: 'Percent (%) & Decibels (dB)',
        simpleMeaning:
          'Measures how closely the SDR’s two 90°-shifted channels (In-phase I and Quadrature Q) match in strength and phase so mirror-image ghost stations do not leak through.',
        whyItMatters:
          'Perfect I/Q paths distinguish positive frequencies (+f) from negative frequencies (−f). Even small mismatches let ghost images bleed onto your tuned station.',
        sourceType: 'Measured Signal',
        howObtained:
          'Computed from fractional amplitude mismatch (ε) and phase skew (Δφ) between the I and Q receiver branches.',
        formulaLatex: '\\text{IRR}_{\\text{dB}} \\approx 10\\log_{10}\\!\\left(\\frac{4}{\\epsilon^2 + \\Delta\\phi^2}\\right)',
        formulaVariables: [
          { symbol: '\\text{IRR}', meaning: 'Image Rejection Ratio separating +f from −f', unit: 'dB' },
          { symbol: '\\epsilon', meaning: 'Fractional I/Q gain mismatch', unit: 'dimensionless' },
          { symbol: '\\Delta\\phi', meaning: 'Phase deviation from exact 90°', unit: 'rad' },
        ],
        effectIfIncreased:
          'Higher I/Q imbalance lowers IRR and produces a stronger negative-frequency mirror spur in the two-sided spectrum.',
        effectIfDecreased:
          'Reducing imbalance toward 0% raises IRR above 45–60 dB and eliminates mirror ghosts.',
        simulationEffect:
          'Updates Image Rejection Ratio (dB) and the mirror-image spur height in the SDR two-sided spectrum.',
      },
      {
        id: 'sdr-if-offset',
        fullName: 'IF Carrier Offset & Analytic Span',
        abbreviation: 'f_IF',
        unit: 'Hertz (Hz)',
        simpleMeaning:
          'The intermediate carrier frequency offset separating the tuned channel from 0 Hz prior to quadrature down-conversion.',
        whyItMatters:
          'Placing the channel cleanly inside the baseband passband prevents DC leakage at 0 Hz while keeping upper and lower sidebands clearly distinguishable.',
        sourceType: 'Scenario or Geometry',
        howObtained:
          'Set by tuning the local oscillator frequency offset relative to the incoming RF carrier.',
        formulaLatex: 'f_{\\text{IF}} = f_{\\text{RF}} - f_{\\text{LO}}',
        formulaVariables: [
          { symbol: 'f_{\\text{IF}}', meaning: 'Intermediate carrier offset frequency', unit: 'Hz' },
          { symbol: 'f_{\\text{RF}}', meaning: 'Incoming radio station frequency', unit: 'Hz' },
          { symbol: 'f_{\\text{LO}}', meaning: 'Local oscillator tuning frequency', unit: 'Hz' },
        ],
        effectIfIncreased:
          'Higher IF offset shifts the modulated carrier peak farther right on the RF spectrum.',
        effectIfDecreased:
          'Lower IF offset brings the carrier closer to DC baseband.',
        simulationEffect:
          'Shifts the carrier peak position across the SDR two-sided spectrum plot.',
      },
      {
        id: 'sdr-lpf',
        fullName: 'LTI Low-Pass Filter Cutoff',
        abbreviation: 'f_cutoff',
        unit: 'Hertz (Hz)',
        simpleMeaning:
          'A mathematical frequency boundary that lets the tuned station pass cleanly to your speaker while muting nearby stations and noise at higher frequencies.',
        whyItMatters:
          'In older radios, narrowing a filter meant physically soldering different crystals. In SDR, changing filter width is a single slider!',
        sourceType: 'Calculated Value',
        howObtained:
          'Calculated by multiplying your chosen normalized filter cutoff ratio by the simulation frequency scale.',
        formulaLatex: 'f_{\\text{cutoff}} = r_{\\text{LPF}} \\cdot f_{\\text{span}}',
        formulaVariables: [
          { symbol: 'f_cutoff', meaning: 'Passband edge frequency kept by the filter', unit: 'Hz' },
          { symbol: 'r_LPF', meaning: 'Normalized cutoff ratio (0.10 to 0.45)', unit: 'dimensionless' },
          { symbol: 'f_span', meaning: 'Baseband frequency span', unit: 'Hz' },
        ],
        effectIfIncreased:
          'Wider cutoff passes wide modulation cleanly but admits more out-of-band noise.',
        effectIfDecreased:
          'Tighter cutoff rejects neighboring noise, though cutting too low trims off the signal itself.',
        simulationEffect:
          'Updates LPF Cutoff (Hz), FIR magnitude curve |H(f)|, and Output SNR (dB).',
      },
      {
        id: 'sdr-hilbert',
        fullName: 'Hilbert Analytic Conversion & Sideband Cancellation',
        abbreviation: 'H{m(t)}',
        unit: '90° Phase Shift & Sideband Isolation (dB)',
        simpleMeaning:
          'Uses a 90° phase-shifted copy of the message wave to construct an analytic single-sideband signal without bulky analog filters.',
        whyItMatters:
          'Combining in-phase m(t) with quadrature Hilbert-transformed m̂(t) cuts radio bandwidth in half (SSB-USB) and keeps positive frequencies isolated.',
        sourceType: 'Equipment Specification',
        howObtained:
          'Computed by applying the Chapter 1 Hilbert transform impulse response 1/(πt) alongside quadrature mixing.',
        formulaLatex: 's_{\\text{USB}}(t) = m(t)\\cos(\\omega_c t) - \\hat{m}(t)\\sin(\\omega_c t)',
        formulaVariables: [
          { symbol: 'm(t)', meaning: 'Original baseband message waveform', unit: 'V' },
          { symbol: '\\hat{m}(t)', meaning: '90° Hilbert-transformed message', unit: 'V' },
        ],
        effectIfIncreased:
          'Enabling Hilbert conversion suppresses the unwanted lower sideband and image energy.',
        effectIfDecreased:
          'Disabling Hilbert phasing reverts SSB-USB into two-sided real modulation.',
        simulationEffect:
          'Toggles negative-frequency/lower-sideband cancellation in the SDR two-sided spectrum.',
      },
    ],
    sandboxIntro:
      'Adjust I/Q Gain Imbalance (%), Channel SNR, and LTI Filter Cutoff below to compute live Image Rejection Ratio (IRR), filter edge frequency, and recovered Output SNR.',
    recommendedMethod: {
      methodName: 'Quadrature Baseband Reception (AM / FM / SSB)',
      introductoryNote:
        'Analog Quadrature Model: Start by using quadrature I/Q tuning and LTI filtering to decode a familiar AM, DSB-SC, SSB-USB, or FM signal cleanly in one unified Chapters 1–4 pipeline.',
      problemItSolves:
        'Building a brand-new circuit board every time you want to experiment with a different analog modulation format is slow and expensive. How can students explore AM, DSB-SC, SSB, and FM on one platform?',
      howItWorksSimple:
        'A quadrature mixer separates incoming waves into cosine (I) and sine (Q) components, applies a tunable LTI low-pass filter, and then lets you switch demodulator formulas with a single click.',
      whySuitableForBeginners:
        'By seeing AM, DSB-SC, SSB-USB, and FM decoded inside one pipeline alongside their live two-sided spectra, you realize that every chapter from Signals & Hilbert Transforms through Superhet & AWGN connects seamlessly.',
      advantages: [
        'One flexible quadrature architecture handles AM, DSB-SC, SSB-USB, and FM.',
        'Shows live two-sided spectrum visuals right alongside recovered audio waveforms.',
        'Filter bandwidths and demodulator modes reconfigure cleanly without swapping hardware coils.',
      ],
      limitations: [
        'Zero-IF and Low-IF quadrature receivers require tight I/Q amplitude and phase matching to maintain high Image Rejection Ratio (IRR).',
        'Wideband front ends can overload if a very strong nearby interferer sits beside a weak desired channel.',
      ],
      whyAdvancedDiffers:
        'Once you master quadrature I/Q down-conversion with AM and FM, engineers use Hilbert phasing to achieve Single-Sideband (SSB-USB) bandwidth halving and calibrate I/Q imbalances to push image rejection above 50 dB.',
      realWorldExample:
        'Modern laboratory SDR receivers let students click directly on local AM, FM, or shortwave SSB transmissions on a live spectrum display and inspect both sides of 0 Hz.',
      whatToObserveInSimulation: [
        'Watch how raising I/Q Gain Imbalance drops Image Rejection Ratio (dB) and creates a mirror spur at −f_IF.',
        'See how LTI Low-Pass Cutoff Frequency trims out-of-band noise to boost Output SNR.',
        'Toggle Hilbert Analytic Conversion while in SSB-USB mode to watch sideband cancellation live.',
      ],
    },
    explorePrompt:
      'Open the Software-Defined Radio experiment in the Interactive Laboratory to explore quadrature I/Q balance, LTI FIR filtering, and SSB Hilbert phasing live.',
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
