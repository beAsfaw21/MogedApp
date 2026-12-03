import type { SubjectModule } from '../../types/curriculum';

export const digitalCommunicationsSubject: SubjectModule = {
  id: 'digital-communications',
  slug: 'digital-communications',
  title: 'Digital & Analog Communications',
  code: 'ECE-3201',
  department: 'Electrical & Computer Engineering',
  status: 'published',
  description:
    'Core university communications course covering signal analysis, analog and angle modulation, channel noise performance, and modern wireless systems.',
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
