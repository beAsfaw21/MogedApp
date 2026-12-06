import type { BeginnerApplicationGuide } from '../types/beginnerApplications';

export const beginnerApplicationGuides: BeginnerApplicationGuide[] = [
  {
    applicationId: 'app-satellite-comms',
    friendlyTagline:
      'Sending radio messages across thousands of kilometers of space between Earth dishes and orbiting satellites.',
    whatIsIt: [
      'Satellite communication is a wireless link that sends voices, pictures, weather maps, or spacecraft health measurements between antennas on Earth and satellites orbiting high above our atmosphere.',
      'Because a satellite can sit hundreds or even 36,000 kilometers above Earth, the radio signal becomes extraordinarily faint by the time it arrives. Engineers must send a steady, clean radio wave that survives huge distances and spacecraft power limits without getting scrambled.',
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
        term: 'Noise',
        plainDefinition:
          'Random unwanted electrical hiss picked up from warm electronics and space itself, which can bury a weak signal.',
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
      'A sensitive dish antenna catches the faint wave and feeds it into a low-noise amplifier so the message rises above background hiss.',
      'The receiver removes the fast carrier wave and recovers the clean original message for computers or screens.',
    ],
    flowNodes: [
      { id: 'sat-1', label: 'Sensor / Audio', sublabel: 'Creates message' },
      { id: 'sat-2', label: 'FM Transmitter', sublabel: 'Rides message on wave' },
      { id: 'sat-3', label: 'Dish Antenna', sublabel: 'Beams into space' },
      { id: 'sat-4', label: 'Space Channel', sublabel: 'Signal gets very weak' },
      { id: 'sat-5', label: 'Ground Receiver', sublabel: 'Boosts & decodes' },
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
        name: 'Power Amplifier',
        plainRole:
          'Boosts the outgoing signal using precious solar-panel electricity before it leaves the spacecraft.',
      },
      {
        name: 'Low-Noise Receiver Front End',
        plainRole:
          'Amplifies the tiny arriving signal on Earth while adding as little extra electronic hiss as possible.',
      },
      {
        name: 'Modulator & Demodulator',
        plainRole:
          'Packs the message onto the radio wave at the start and unpacks it cleanly at the destination.',
      },
    ],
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
        'Check how the receiver recovers a smooth message wave even when channel noise is turned on.',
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
        term: 'Time-of-Flight',
        plainDefinition:
          'How long it takes for a pulse to leave the antenna, hit a target, and return—used directly to calculate distance.',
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
      { id: 'rad-5', label: 'Receiver', sublabel: 'Detects echo time' },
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
        'Watch the frequency spectrum spread wider as the pulse becomes narrower (time-frequency duality).',
        'Observe how background noise affects whether a small pulse can still be spotted cleanly.',
      ],
    },
    explorePrompt:
      'Open the Pulse-Doppler Radar experiment in the Interactive Laboratory to see how short radar pulses behave in time and across frequencies.',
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
        term: 'Light Pulse (Bit)',
        plainDefinition:
          'A tiny flash of laser or LED light used to stand for digital computer ones and zeros.',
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
        'Look at how amplitude-based carrier control cleanly separates bright active states from quiet or suppressed intervals.',
        'Watch how signal attenuation weakens received height while receiver amplification restores clarity.',
        'Compare clean carrier/sideband behavior in the frequency view before exploring phase-sensitive coherent recovery.',
      ],
    },
    explorePrompt:
      'Open the Optical Fiber experiment in the Interactive Laboratory to test how optical carrier amplitude, fiber loss, and coherent recovery behave.',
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
        'Observe how angle-modulated waves keep a steady envelope while encoding speech tones in phase/frequency changes.',
        'Watch what happens to the frequency spectrum when Urban Multipath Echo adds reflections off nearby buildings.',
        'Notice how the receiver tracks angle changes despite multipath interference.',
      ],
    },
    explorePrompt:
      'Open the Wireless & Massive MIMO experiment in the Interactive Laboratory to explore angle modulation under city multipath reflections.',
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
        'Switch or lower the noise level to hear/see how background static alters AM amplitude directly.',
      ],
    },
    explorePrompt:
      'Open the AM / FM Broadcast experiment in the Interactive Laboratory to inspect the AM envelope and test what happens when modulation index crosses 1.0.',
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
        term: 'Waterfall / Spectrum View',
        plainDefinition:
          'A live frequency map drawn in software showing exactly where active radio stations sit across the airwaves.',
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
        'Watch how the simulator performs mathematical signal shaping and filtering directly in digital code.',
        'Inspect the frequency spectrum panel to see how cleanly software filtering isolates only the wanted sideband or channel.',
        'Notice how changing demodulation settings in software changes recovery instantly without touching hardware.',
      ],
    },
    explorePrompt:
      'Open the Software-Defined Radio experiment in the Interactive Laboratory to explore software-based spectrum shaping and coherent signal recovery.',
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
