# MogedLab (ሞገድ)

### Explore. Visualize. Experiment. Understand.

**An interactive engineering learning and scientific simulation platform for Electrical and Computer Engineering.**

MogedLab is an expandable, interactive engineering education platform designed to transform the way students learn, visualize, and experiment with complex engineering concepts.

Starting with Digital Communications, MogedLab combines structured technical learning, mathematical explanations, real-time scientific simulations, interactive visualizations, and practical engineering applications in one unified environment.

Rather than simply presenting equations and theoretical explanations, MogedLab allows learners to manipulate system parameters, observe how engineering systems behave, analyze their outputs, and verify theoretical concepts through mathematical computation.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Vision and Objectives](#2-vision-and-objectives)
3. [Core Features](#3-core-features)
4. [Technology Stack](#4-technology-stack)
5. [System Architecture](#5-system-architecture)
6. [Application Structure](#6-application-structure)
7. [Learning Architecture](#7-learning-architecture)
8. [Interactive Laboratory](#8-interactive-laboratory)
9. [Scientific Simulation Engine](#9-scientific-simulation-engine)
10. [Engineering Applications](#10-engineering-applications)
11. [Digital Communications Curriculum](#11-digital-communications-curriculum)
12. [AI Tutor Architecture](#12-ai-tutor-architecture)
13. [Getting Started](#13-getting-started)
14. [Development Workflow](#14-development-workflow)
15. [Adding New Chapters and Topics](#15-adding-new-chapters-and-topics)
16. [Simulation Development Guidelines](#16-simulation-development-guidelines)
17. [Testing and Scientific Validation](#17-testing-and-scientific-validation)
18. [Design System and User Experience](#18-design-system-and-user-experience)
19. [Performance and Accessibility](#19-performance-and-accessibility)
20. [Development Roadmap](#20-development-roadmap)
21. [Deployment and Hosting](#21-deployment-and-hosting)
22. [Future Improvements](#22-future-improvements)
23. [Contributing](#23-contributing)
24. [License](#24-license)

---

# 1. Project Overview

**Project Name:** MogedLab (ሞገድ)

**Initial Domain:** Electrical and Computer Engineering

**Initial Course:** Digital Communications

**Project Type:** Interactive Educational Platform and Scientific Simulation Environment

**Development Philosophy:** Modular, expandable, simulation-driven, and AI-ready.

The word ሞገድ (Moged) means *wave*, reflecting the project's initial focus on signals and communication systems.

MogedLab is designed to bridge the gap between theoretical engineering education and practical engineering understanding.

Traditional learning methods often require students to mentally visualize complicated mathematical relationships and system behavior. MogedLab addresses this challenge by providing interactive environments where learners can experiment with engineering systems directly.

### Product Philosophy

> Understand the theory. Visualize the science. Experiment with the system. Master the engineering.

Every learning experience should help students answer:

- What is the concept?
- Why is it important?
- How does it work?
- What mathematical principles describe it?
- How does it behave when parameters change?
- Where is it used in practical engineering?
- Can its theoretical behavior be verified through simulation?

---

# 2. Vision and Objectives

## Vision

To develop a comprehensive interactive engineering learning environment that makes complex engineering concepts easier to understand through visualization, experimentation, mathematical exploration, and scientific simulation.

## Initial Objectives

- Build an interactive Digital Communications learning platform.
- Provide structured chapter and topic navigation.
- Explain mathematical concepts through clear visual demonstrations.
- Develop scientifically accurate, browser-based engineering simulations.
- Connect theoretical concepts with real-world engineering applications.
- Provide reusable learning and simulation components.
- Establish an architecture that supports future AI-powered tutoring.

## Long-Term Vision

MogedLab will progressively expand beyond Digital Communications into other Electrical and Computer Engineering disciplines.

Potential future subjects include:

- Signals and Systems
- Digital Signal Processing
- Control Systems
- Electrical Machines
- Power Systems
- Electronics
- Embedded Systems
- Computer Networks
- Wireless Communications
- Internet of Things

The architecture must support this expansion without requiring the application to be redesigned for every new subject.

---

# 3. Core Features

## 3.1 Home

The homepage introduces the platform and provides access to its primary learning environments.

Features include:

- MogedLab branding and navigation.
- Animated hero section.
- Interactive signal visualization.
- Featured learning chapters.
- Learning roadmap.
- Interactive Laboratory introduction.
- Engineering applications.
- Future AI Tutor introduction.
- Responsive navigation and footer.

## 3.2 Learning Environment

The learning environment organizes engineering content into subjects, chapters, and independently accessible topics.

Each chapter can contain:

- Introduction.
- Learning objectives.
- Prerequisites.
- Concept explanations.
- Mathematical equations.
- Mathematical derivations.
- Interactive visualizations.
- Simulations.
- Engineering applications.
- Worked examples.
- Common misconceptions.
- Exercises.
- Knowledge checks.
- Chapter summaries.

The learning architecture is content-driven rather than dependent on hardcoded chapter components.

## 3.3 Interactive Laboratory

The Interactive Laboratory provides a hands-on environment for experimenting with communication systems.

Learners can configure signals, select modulation and demodulation schemes, introduce channel impairments, and analyze system outputs.

The laboratory uses a four-stage signal-processing workflow:

1. Input / Source
2. Transmitter and Receiver
3. Channel
4. Displays and Measurements

It includes real-time parameter controls, mathematical explanations, signal plots, and numerical measurements.

## 3.4 Engineering Applications

This section demonstrates how communication engineering principles are used in practical systems.

Examples include:

- Radio broadcasting.
- Mobile communications.
- Satellite communications.
- Radar.
- Wireless networks.
- Optical communications.
- Digital communication systems.

Each application connects physical system behavior to the relevant learning concepts and laboratory experiments.

## 3.5 Learning Resources

A centralized reference environment containing:

- Formula references.
- Engineering glossary.
- Mathematical definitions.
- Revision materials.
- Technical terminology.
- Reference resources.

## 3.6 Assessments

Assessment functionality supports:

- Multiple-choice questions.
- Conceptual questions.
- Numerical problems.
- Immediate feedback.
- Explanations.
- Chapter-level assessments.

## 3.7 Future AI Tutor

The AI Tutor is architecturally prepared but does not currently provide live AI-generated responses.

Its future purpose is to support contextual explanations, mathematical guidance, simulation interpretation, and personalized practice.

---

# 4. Technology Stack

MogedLab follows a TypeScript-first development approach.

| Category                             | Technology           |
| ------------------------------------ | -------------------- |
| Frontend                             | React                |
| Language                             | TypeScript           |
| Build Tool                           | Vite                 |
| Styling                              | Tailwind CSS         |
| Animation                            | Motion               |
| Icons                                | Lucide React         |
| Scientific Visualization             | Plotly.js            |
| Mathematical Rendering               | KaTeX                |
| Scientific Computation               | TypeScript           |
| Graphics                             | SVG and Canvas       |
| Intensive Computation                | Web Workers          |
| Backend (future)                     | Node.js and Express  |
| Database (future)                    | PostgreSQL           |
| ORM (future)                         | Drizzle ORM          |
| Scientific Backend (optional future) | Python, NumPy, SciPy |

### Technology Principles

- Keep scientific calculations independent of React components.
- Prefer browser-based computation for interactive simulations.
- Introduce backend services only when necessary.
- Avoid unnecessary dependencies.
- Use TypeScript strict mode.
- Keep local development possible without external paid services.
- Never expose API keys in frontend code.

---

# 5. System Architecture

MogedLab follows a modular architecture with clearly separated responsibilities.

The system is organized around four major layers.

### 5.1 Presentation Layer

Responsible for:

- Pages and layouts.
- Navigation.
- Reusable UI components.
- Interactive controls.
- Animations.
- Charts and scientific visualizations.
- Responsive presentation.

### 5.2 Learning Content Layer

Responsible for:

- Subject definitions.
- Chapter registration.
- Topic metadata.
- Learning objectives.
- Mathematical equations.
- Worked examples.
- Exercises.
- Assessments.
- References.

### 5.3 Scientific Computation Layer

Responsible for:

- Signal generation.
- Fourier analysis.
- Modulation.
- Demodulation.
- Channel modeling.
- Noise generation.
- Power calculations.
- Performance measurements.

This layer must not depend on UI components.

### 5.4 Services and Integration Layer

Responsible for:

- Future backend communication.
- Data persistence.
- User accounts.
- AI integration.
- External services.
- Configuration management.

### Architectural Principles

1. New chapters should primarily require content modules and metadata.
2. New subjects should reuse the existing learning architecture.
3. Specialized simulations should be independently implementable.
4. Scientific calculations must remain separate from presentation logic.
5. AI functionality must communicate through defined interfaces.
6. Components should be reusable without creating unnecessary abstractions.

---

# 6. Application Structure

The proposed logical project organization is:

```text
mogedlab/
│
├── apps/
│   ├── web/
│   │   └── src/
│   │       ├── app/
│   │       ├── components/
│   │       ├── layouts/
│   │       ├── pages/
│   │       │
│   │       ├── features/
│   │       │   ├── learning/
│   │       │   ├── chapters/
│   │       │   ├── simulations/
│   │       │   ├── applications/
│   │       │   ├── assessments/
│   │       │   ├── resources/
│   │       │   └── ai-tutor/
│   │       │
│   │       ├── content/
│   │       │   ├── subjects/
│   │       │   ├── chapters/
│   │       │   └── registry/
│   │       │
│   │       ├── simulation-engine/
│   │       ├── services/
│   │       ├── hooks/
│   │       ├── types/
│   │       └── styles/
│   │
│   └── api/
│       └── src/
│           ├── modules/
│           ├── middleware/
│           ├── services/
│           └── config/
│
├── packages/
│   ├── shared-types/
│   ├── simulation-core/
│   ├── content-schema/
│   └── ui/
│
├── docs/
│   ├── architecture/
│   ├── formulas/
│   ├── simulations/
│   └── roadmap/
│
├── README.md
├── package.json
└── ...
```

The actual implementation may use a simpler physical structure while preserving these logical boundaries.

Not every proposed package or backend module needs to exist during the initial milestone.

---

# 7. Learning Architecture

## 7.1 Content Hierarchy

Learning content follows this hierarchy:

```text
Platform
  └── Subject
       └── Chapter
            └── Topic
                 ├── Concepts
                 ├── Equations
                 ├── Derivations
                 ├── Illustrations
                 ├── Simulations
                 ├── Applications
                 ├── Worked Examples
                 └── Exercises
```

## 7.2 Content Metadata

Each learning entity should support:

- Unique ID.
- Title.
- Description.
- Subject association.
- Chapter association.
- Topic association.
- Learning objectives.
- Difficulty level.
- Prerequisites.
- Publication status.
- Content version.

Content publication states:

- `draft`
- `published`
- `planned`

## 7.3 Specialized Learning Experiences

Not every engineering topic requires the same visualization.

For example:

| Topic                | Suitable Interactive Experience |
| -------------------- | ------------------------------- |
| Sinusoidal Signals   | Signal generator                |
| Fourier Series       | Harmonic reconstruction         |
| Gibbs Phenomenon     | Discontinuity visualization     |
| Amplitude Modulation | AM modulator                    |
| Frequency Modulation | FM modulator                    |
| Hilbert Transform    | Analytic signal explorer        |
| AWGN                 | Noise generator                 |
| SNR                  | Signal-to-noise analyzer        |
| QAM                  | Constellation diagram           |

The architecture should allow individual topics to reference specialized simulation modules.

---

# 8. Interactive Laboratory

The Interactive Laboratory is one of the central features of MogedLab.

Its purpose is to turn mathematical communication-system models into experiments that learners can manipulate and investigate.

## 8.1 Four-Stage Signal Chain

### Stage 1: Input / Source

Allows users to configure the input signal.

Supported parameters include:

- Signal type.
- Amplitude.
- Frequency.
- Phase.
- Pulse width.
- Duty cycle.
- DC offset.
- Optional audio input.

Potential signal types include:

- Sine.
- Square.
- Triangle.
- Rectangular pulse.
- Other supported custom waveforms.

### Stage 2: Transmitter and Receiver

Configures the communication system.

Supported options include:

- Modulation scheme.
- Modulation parameters.
- Demodulation scheme.
- Receiver synchronization.
- Detector settings.
- Carrier frequency.
- Frequency deviation.
- Phase deviation.

### Stage 3: Channel

Introduces communication-channel effects.

Supported parameters include:

- Attenuation.
- Additive White Gaussian Noise.
- SNR.
- Optional filtering.
- Optional multipath.
- Echo effects.

### Stage 4: Displays and Measurements

Presents the calculated outputs.

Supported visualization types include:

- Time-domain waveforms.
- Frequency-domain spectra.
- I/Q diagrams.
- Spectrograms.
- Numerical measurements.
- Before-and-after comparisons.

## 8.2 Laboratory User Experience

The laboratory uses an interactive four-stage signal-chain interface.

Users should be able to:

- Select an individual stage.
- Switch between stage-specific controls.
- Access an All view for the complete experiment.
- Observe the active experiment guide.
- Read the corresponding mathematical equations.
- Adjust parameters and observe updated results.
- Zoom into the oscilloscope time window.
- Adjust the spectrum display range.
- Identify incompatible transmitter and receiver configurations.
- Use the Match Optimal Receiver helper where supported.

The interface should prioritize clarity and minimize unnecessary control complexity.

## 8.3 Receiver Compatibility

The laboratory should communicate when the selected receiver is incompatible with the configured transmitter or signal.

For example, coherent detection requires appropriate carrier synchronization.

A compatibility warning should explain:

- What is incompatible.
- Why it matters.
- What behavior the user should expect.
- How to correct the configuration.

The Match Optimal Receiver helper should select a compatible receiver configuration where the available simulation model supports it.

---

# 9. Scientific Simulation Engine

Scientific correctness is a fundamental requirement of MogedLab.

Animations and plots must represent actual calculations rather than decorative approximations presented as scientific results.

## 9.1 Simulation Architecture

The simulation engine must remain independent of React.

A typical workflow is:

```text
User Parameters
      |
      v
Parameter Validation
      |
      v
Signal Generation
      |
      v
Transmitter Processing
      |
      v
Channel Processing
      |
      v
Receiver Processing
      |
      v
Measurements and Analysis
      |
      v
Visualization
```

Each processing stage should be independently testable.

## 9.2 Core Numerical Modules

The simulation engine should progressively support:

- Signal generation.
- Fourier series.
- Discrete Fourier transform.
- Fast Fourier transform.
- Hilbert transform.
- Analytic signals.
- Complex envelopes.
- AM modulation.
- DSB-SC modulation.
- SSB modulation.
- FM modulation.
- PM modulation.
- Demodulation.
- Channel models.
- AWGN.
- Signal power.
- Noise power.
- SNR.
- Bandwidth.
- Performance measurements.

## 9.3 Scientific Accuracy Requirements

All simulations must use appropriate mathematical models.

Important requirements include:

- Correct sampling frequency.
- Appropriate time resolution.
- Nyquist sampling safeguards.
- Proper frequency-axis construction.
- Correct amplitude and power normalization.
- Appropriate FFT scaling.
- Valid signal reconstruction.
- Correct modulation equations.
- Proper noise-power calibration.
- Consistent units.
- Numerical stability.
- Parameter validation.

## 9.4 Important Implemented Simulation Improvements

The laboratory has been enhanced with the following numerical capabilities:

**SSB Modulation**

- Hilbert-transform-based SSB generation.
- Upper Sideband (USB).
- Lower Sideband (LSB).

**Phase Modulation Demodulation**

- Phase unwrapping.
- Phase-discriminator-based demodulation.

**Channel and Receiver Processing**

- Channel gain compensation using Automatic Gain Control (AGC).
- Receiver compatibility feedback.
- Optimal receiver configuration assistance.

**Performance Measurements**

- Noiseless-reference post-detection SNR.
- Output SINAD.
- AM carrier-power and sideband-power decomposition.
- AM transmission efficiency calculations.

**Frequency-Domain Visualization**

- Dynamic spectrum bandwidth selection.
- Configurable frequency-axis ranges.
- Improved spectral shading.

These capabilities should continue to be verified against analytical expectations and independent numerical test cases.

## 9.5 Mathematical Accuracy

For example, conventional amplitude modulation can be expressed as:

\[
s(t)=A_c[1+\mu m_n(t)]\cos(2\pi f_ct)
\]

Where:

- \(A_c\) is carrier amplitude.
- \(\mu\) is modulation index.
- \(m_n(t)\) is the normalized message signal.
- \(f_c\) is carrier frequency.

For a single-tone message signal, conventional AM modulation efficiency is:

\[
\eta=\frac{\mu^2}{2+\mu^2}
\]

For standard single-tone FM, Carson's rule gives an approximate transmission bandwidth:

\[
B_T \approx 2(\Delta f+f_m)
\]

Where:

- \(\Delta f\) is peak frequency deviation.
- \(f_m\) is the highest modulating frequency for the single-tone case.

These equations are examples of the mathematical relationships that simulations should expose and explain.

The implementation must clearly identify the assumptions under which each equation is valid.

---

# 10. Engineering Applications

Engineering Applications connect theoretical communication concepts to practical communication systems.

The goal is not simply to display descriptions of technologies but to demonstrate how communication systems operate.

## 10.1 Application Structure

Each application should contain:

1. Application overview.
2. Real-world engineering problem.
3. Relevant communication concepts.
4. Four-stage signal-chain explanation.
5. Mathematical principles.
6. Practical system behavior.
7. Related laboratory experiment.

## 10.2 Signal-Chain Exploration

Every application should explain the communication process through four stages:

**Source**

Where does the information originate?

**Transmitter**

How is the information processed and transmitted?

**Channel**

How does the signal travel, and what impairments affect it?

**Receiver**

How is the transmitted information recovered?

The four stages should be expandable and understandable independently.

## 10.3 Application-to-Laboratory Integration

Applications should provide contextual links to the Interactive Laboratory.

For example, a radio broadcasting application may configure:

- A sinusoidal message signal.
- Conventional AM modulation.
- A selected carrier frequency.
- A channel attenuation value.
- An AWGN configuration.
- An envelope detector.

The application should open the laboratory with the corresponding experiment parameters preloaded.

This creates a connection between theoretical learning, practical engineering systems, and mathematical experimentation.

---

# 11. Digital Communications Curriculum

The initial curriculum is organized into seven planned chapters.

Chapters 1–4 form the initial learning scope.

Chapters 5–7 are planned extensions and must be validated against their actual course materials before publication.

## Chapter 1: Signals and Signal Analysis

Topics:

- Continuous and discrete signals.
- Sinusoidal signals.
- Triangular signals.
- Rectangular and pulse signals.
- Fourier series.
- Fourier transforms.
- Harmonic analysis.
- Gibbs phenomenon.
- Hilbert transforms.
- Analytic signals.
- Complex envelopes.
- I/Q representation.

## Chapter 2: Amplitude Modulation

Topics:

- Conventional AM.
- Modulation index.
- Over-modulation.
- DSB-SC.
- SSB.
- USB and LSB.
- VSB.
- Carrier suppression.
- Envelope detection.
- Coherent detection.
- Local oscillator errors.

## Chapter 3: Angle Modulation

Topics:

- Frequency modulation.
- Phase modulation.
- Frequency deviation.
- Phase deviation.
- Modulation index.
- Bessel sidebands.
- Carson's rule.
- Narrowband FM.
- Wideband FM.
- FM demodulation.
- PLL and discriminator.
- FM threshold effects.

## Chapter 4: Noise and Performance

Topics:

- AWGN.
- Signal power.
- Noise power.
- SNR.
- Pre-detection SNR.
- Post-detection SNR.
- Figure of merit.
- Noise performance comparisons.

## Chapter 5: Digital Signal and Modulation

<em>Status: Planned</em>

Topics:

- Sampling.
- Quantization.
- PCM.
- DPCM.
- Delta modulation.
- Line coding.
- ASK.
- FSK.
- PSK.
- QPSK.
- QAM.
- Constellation diagrams.

## Chapter 6: Digital Reception, Demodulation and Performance

<em>Status: Planned</em>

Topics:

- Matched filters.
- Correlation receivers.
- Coherent detection.
- Noncoherent detection.
- Bit error rate.
- Probability of error.
- Eye diagrams.
- Synchronization.
- Receiver performance.

## Chapter 7: Communication Networks and Modern Systems

<em>Status: Planned</em>

Topics:

- Network architecture.
- Network topologies.
- Multiplexing.
- Cellular communication.
- Wireless communication.
- OFDM.
- MIMO.
- 4G.
- 5G.
- Modern communication systems.

**Important:** Future chapters must be checked against the actual course specification, lecture slides, and recommended textbooks before being treated as authoritative course content.

---

# 12. AI Tutor Architecture

AI functionality is a future development milestone.

The current platform should remain fully functional without a live AI provider.

## 12.1 Architectural Preparation

The system should provide:

- Dedicated AI feature boundary.
- Shared AI request and response types.
- Centralized AI client abstraction.
- Provider-independent interfaces.
- Future backend AI module.
- Structured learning-topic metadata.
- Structured equation metadata.
- Simulation-context interfaces.
- Separation between AI presentation and AI services.

## 12.2 Future AI Capabilities

The AI Tutor is intended to support:

**Concept Explanations**

Explain concepts at beginner, intermediate, and advanced levels.

**Mathematical Explanations**

Explain equations, variables, assumptions, derivations, and engineering applications.

**Context-Aware Tutoring**

Use the student's current subject, chapter, topic, and approved learning content.

**Simulation Interpretation**

Interpret simulation parameters and explain why outputs change.

**Guided Problem Solving**

Provide hints and progressive problem-solving assistance.

**Practice Generation**

Generate questions based on approved learning materials.

**Document Assistance**

Eventually support questions about uploaded and approved course materials.

## 12.3 Security Requirements

- Never expose AI API keys in frontend code.
- Route future provider requests through the backend.
- Use environment-based configuration.
- Keep provider integrations replaceable.
- Ground responses in approved learning materials where possible.
- Never allow AI-generated numerical results to replace verified scientific calculations.

---

# 13. Getting Started

## 13.1 Prerequisites

Install the following development tools:

- Node.js (LTS recommended).
- npm.
- Git.
- Visual Studio Code or another suitable editor.

Verify the installations:

```bash
node --version
npm --version
git --version
```

## 13.2 Clone the Repository

```bash
git clone <repository-url>
cd mogedlab
```

Replace `<repository-url>` with the actual repository address.

## 13.3 Install Dependencies

```bash
npm install
```

## 13.4 Start Development Server

```bash
npm run dev
```

Vite will display the local development URL, commonly:

```text
http://localhost:5173
```

Open the displayed URL in your browser.

## 13.5 Available Scripts

The following are recommended project scripts. Their exact names should match the actual package configuration.

```bash
npm run dev
npm run build
npm run preview
npm run lint
npm run typecheck
npm run test
```

If a script has not yet been configured, add it to `package.json` before relying on it.

---

# 14. Development Workflow

MogedLab follows an incremental development workflow.

Each milestone must be implemented and tested before the next milestone begins.

### Development Cycle

```text
Understand Requirements
        |
        v
Design Architecture
        |
        v
Implement Feature
        |
        v
Validate Mathematics
        |
        v
Test Functionality
        |
        v
Review User Experience
        |
        v
Document Changes
        |
        v
Merge and Continue
```

### Development Standards

- TypeScript strict mode.
- Clear component responsibilities.
- Consistent naming conventions.
- Reusable UI components.
- Modular scientific functions.
- Documented public interfaces.
- Unit tests for numerical functions.
- Appropriate integration tests.
- No hardcoded secrets.
- No fake functionality.
- Meaningful actions for all interactive controls.

---

# 15. Adding New Chapters and Topics

The platform must support new chapters without redesigning the application.

## 15.1 Registering a Chapter

A chapter should be defined using structured metadata.

Example conceptual structure:

```typescript
interface ChapterMetadata {
  id: string;
  subjectId: string;
  title: string;
  description: string;
  order: number;
  status: "draft" | "published" | "planned";
  version: string;
  topicIds: string[];
}
```

A chapter registration should identify:

- Its unique ID.
- Parent subject.
- Title and description.
- Display order.
- Publication status.
- Version.
- Associated topics.

## 15.2 Adding Topics

Each topic should have its own metadata and learning content.

Example:

```typescript
interface TopicMetadata {
  id: string;
  chapterId: string;
  title: string;
  description: string;
  order: number;
  objectives: string[];
  prerequisites?: string[];
  simulationIds?: string[];
  difficulty?: "beginner" | "intermediate" | "advanced";
}
```

## 15.3 Adding Specialized Simulations

A topic can reference a simulation through a stable simulation ID.

The learning system should not need to understand the internal mathematical implementation of that simulation.

The simulation registry should resolve the appropriate module.

## 15.4 Recommended Process

1. Create the chapter metadata.
2. Register the chapter in the subject registry.
3. Create topic metadata.
4. Add the learning content.
5. Add mathematical equations and examples.
6. Implement specialized simulations where required.
7. Register simulation references.
8. Add assessments.
9. Validate navigation.
10. Test and publish the chapter.

The objective is to make new content primarily a content-development task rather than a frontend restructuring task.

---

# 16. Simulation Development Guidelines

Every new simulation should follow a consistent engineering workflow.

## 16.1 Separate Computation from Presentation

Avoid placing numerical algorithms directly inside React components.

Prefer:

```text
Simulation Component
       |
       v
Simulation Controller
       |
       v
Numerical Functions
       |
       v
Validated Results
       |
       v
Scientific Visualization
```

## 16.2 Parameter Validation

Validate all simulation parameters before computation.

Examples:

- Frequencies must be physically meaningful.
- Sampling frequency must satisfy the relevant sampling requirements.
- SNR values must be handled consistently in decibels and linear scale.
- Modulation parameters must remain within defined operating limits.
- Invalid inputs must produce clear error messages.

## 16.3 Units and Conventions

Every numerical result must have an identifiable unit or mathematical convention.

Examples:

| Quantity  | Unit                  |
| --------- | --------------------- |
| Frequency | Hz                    |
| Time      | s                     |
| Amplitude | V or normalized units |
| Power     | W or normalized power |
| Bandwidth | Hz                    |
| Phase     | rad or degrees        |
| SNR       | dB or linear ratio    |

## 16.4 Simulation Transparency

The platform should distinguish between:

- Analytical theoretical values.
- Numerically calculated simulation values.
- Approximate engineering models.
- Illustrative visualizations.

Approximate models must be identified clearly.

---

# 17. Testing and Scientific Validation

Testing is essential because MogedLab is an engineering learning tool.

Incorrect numerical results can teach incorrect engineering principles.

## 17.1 Unit Testing

Important numerical functions should have independent tests.

Examples:

- Signal generation.
- Fourier transforms.
- Hilbert transforms.
- Modulation.
- Demodulation.
- Signal power.
- Noise power.
- SNR.
- Bandwidth calculations.

## 17.2 Mathematical Validation

Compare simulated results with known analytical solutions.

Examples:

**Sinusoidal Signal**

Verify amplitude, frequency, and phase.

**Fourier Analysis**

Verify expected frequency components and amplitude scaling.

**AM Modulation**

Verify carrier and sideband frequencies.

**SSB Modulation**

Verify suppression of the unwanted sideband.

**FM Modulation**

Verify instantaneous frequency deviation and modulation index.

**AWGN**

Verify the statistical properties and measured power of generated noise.

**Demodulation**

Compare recovered signals with the original message using appropriate error metrics.

## 17.3 Automated Tests

The existing laboratory improvements have been accompanied by an initial automated test suite with 12 passing tests.

This is an initial verification milestone, not a guarantee that every simulation configuration is scientifically correct.

Continue expanding tests as functionality grows.

## 17.4 Integration Testing

Verify:

- Laboratory parameter updates.
- Signal-chain transitions.
- Receiver compatibility.
- Application-to-laboratory parameter transfer.
- Chapter registration.
- Topic navigation.
- Responsive behavior.

---

# 18. Design System and User Experience

MogedLab uses a premium scientific technology aesthetic.

## 18.1 Visual Identity

The visual language emphasizes:

- Deep navy backgrounds.
- Near-black surfaces.
- Electric blue.
- Cyan.
- Violet and purple gradients.
- Soft glowing highlights.
- Subtle glassmorphism.
- Modern typography.
- Carefully balanced spacing.
- Professional scientific charts.

## 18.2 Design Principles

1. Clarity before decoration.
2. Scientific information must be easy to interpret.
3. Interactive controls must be intuitive.
4. Visualizations must have clear labels and units.
5. Animations should communicate meaningful behavior.
6. Navigation should remain predictable.
7. Complex interfaces should be progressively disclosed.

## 18.3 Animation

Purposeful animations include:

- Animated waveforms.
- Signal particles.
- Transmitter-to-channel-to-receiver flows.
- Signal transformations.
- Dynamic spectra.
- Mathematical illustrations.
- Page transitions.
- Scroll-triggered reveals.
- Subtle hover interactions.

Animations must enhance understanding without compromising performance.

---

# 19. Performance and Accessibility

MogedLab should provide a smooth experience across desktop, tablet, and mobile devices.

### Performance

- Lazy-load appropriate modules.
- Avoid unnecessary rendering.
- Optimize numerical computations.
- Use Web Workers for intensive calculations where beneficial.
- Avoid unnecessarily large dependencies.
- Optimize charts and animations.
- Handle loading and error states gracefully.

### Accessibility

- Maintain sufficient color contrast.
- Support keyboard navigation.
- Use meaningful labels.
- Provide accessible chart descriptions where practical.
- Respect reduced-motion preferences.
- Ensure equations remain readable on smaller screens.
- Do not communicate important information through color alone.

---

# 20. Development Roadmap

MogedLab is developed through six major milestones.

## Milestone 1: Foundation and Design

- Project setup.
- Design system.
- Responsive layout.
- Navigation.
- Landing page.
- Animated hero.
- Chapter registry.
- Reusable learning architecture.
- Topic metadata.
- Basic learning navigation.
- Future AI integration boundaries.
- Architecture documentation.

## Milestone 2: Chapter 1

- Signal generator.
- Sine, square, and triangular signals.
- Adjustable parameters.
- Fourier series.
- Harmonic visualization.
- Gibbs phenomenon.
- Hilbert transform.
- I/Q visualization.
- Mathematical explanations.

## Milestone 3: Chapters 2–4

- Conventional AM.
- DSB-SC.
- SSB.
- VSB.
- FM.
- PM.
- Demodulation.
- Channel impairments.
- AWGN.
- SNR.
- Performance measurements.

## Milestone 4: Future Chapters

- Chapter 5.
- Chapter 6.
- Chapter 7.
- Additional engineering subjects.
- Expanded simulation capabilities.

## Milestone 5: AI Tutor

- AI provider integration.
- Context-aware explanations.
- Mathematical assistance.
- Simulation interpretation.
- Guided problem solving.
- AI-generated practice questions.
- Approved course-material integration.

## Milestone 6: Learning Intelligence

- Learning progress.
- User accounts where necessary.
- Saved experiments.
- Assessment history.
- Personalized learning.
- Learning analytics.

---

# 21. Deployment and Hosting

MogedLab should prioritize free-tier-friendly infrastructure.

Potential hosting options include:

| Service          | Potential Purpose                      |
| ---------------- | -------------------------------------- |
| Vercel           | Frontend hosting                       |
| Netlify          | Frontend hosting                       |
| Cloudflare Pages | Static frontend hosting                |
| Render           | Backend hosting                        |
| Neon             | PostgreSQL hosting                     |
| Supabase         | PostgreSQL and future backend services |
| GitHub           | Source control and collaboration       |

These are possible options, not mandatory dependencies.

Before selecting a provider, verify:

- Current free-tier limits.
- Bandwidth quotas.
- Storage limitations.
- Build-minute limits.
- Credit-card requirements.
- Inactivity and suspension policies.
- Upgrade requirements.
- Risks of unexpected charges.

Pricing and service limits can change. No paid subscription should be introduced without explicit approval.

Local development must remain possible without paid external services.

---

# 22. Future Improvements

Potential future development directions include:

### Learning Experience

- Personalized learning paths.
- Interactive chapter maps.
- More detailed mathematical derivations.
- Advanced worked examples.
- Downloadable experiment reports.

### Scientific Laboratory

- Advanced DSP algorithms.
- Real-time audio processing.
- Spectrogram analysis.
- Digital modulation.
- Constellation diagrams.
- Eye diagrams.
- BER analysis.
- Multi-channel simulations.
- More realistic channel models.

### Learning Intelligence

- AI-assisted explanations.
- Adaptive assessments.
- Learning analytics.
- Saved simulation experiments.
- User progress synchronization.

### Engineering Expansion

- Digital Signal Processing.
- Control Systems.
- Power Systems.
- Electronics.
- Embedded Systems.
- Wireless and Computer Networks.

All future additions should preserve the existing modular architecture.

---

# 23. Contributing

Contributions are welcome, particularly in:

- Engineering content.
- Scientific simulation development.
- Mathematical validation.
- Frontend development.
- UI/UX improvements.
- Accessibility.
- Testing.
- Documentation.

## Contribution Guidelines

1. Understand the existing architecture before modifying it.
2. Avoid unnecessary rewrites.
3. Keep scientific computation independent of UI components.
4. Validate mathematical implementations.
5. Add tests for numerical functions.
6. Follow existing TypeScript conventions.
7. Document new public interfaces.
8. Test responsive layouts.
9. Update documentation when architecture changes.
10. Do not introduce paid services or external API dependencies without approval.

---

# 24. License

The project's licensing terms should be established by its maintainers before public distribution.

Until a license is added to the repository, all rights remain with the applicable copyright holders. Do not assume that the repository is open-source simply because its source code is accessible.

---

# Final Note

MogedLab is more than a collection of engineering lessons.

It is intended to become an environment where theoretical knowledge and practical experimentation reinforce each other.

A learner should not simply read that modulation changes a signal. They should be able to change the modulation index, observe the waveform, inspect the spectrum, analyze the mathematics, and understand the consequences.

A learner should not simply memorize the relationship between signal power and noise power. They should be able to introduce noise, measure SNR, observe receiver performance, and connect the results to communication engineering theory.

That is the experience MogedLab aims to deliver.

**MogedLab (ሞገድ)**

_Explore. Visualize. Experiment. Understand._

View your app in AI Studio: https://ai.studio/apps/7cb06302-fb8b-429c-ac5e-1ed239eab2a6

## Run Locally

**Prerequisites:** Node.js

1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`
