import type { SubjectModule } from '../../types/curriculum';

export const digitalCommunicationsSubject: SubjectModule = {
  id: 'digital-communications',
  slug: 'digital-communications',
  title: 'Digital & Analog Communications',
  code: 'ECE-3201',
  department: 'Electrical & Computer Engineering',
  status: 'published',
  description:
    'Active continuous-wave analog communications curriculum (Chapters 1–4) covering deterministic signal analysis, linear and angle modulation, and stochastic AWGN noise performance, with Chapters 5–7 planned for digital expansion.',
  chapterIds: [
    'dc-ch1',
    'dc-ch2',
    'dc-ch3',
    'dc-ch4',
    'dc-ch5',
    'dc-ch6',
    'dc-ch7',
  ],
};
