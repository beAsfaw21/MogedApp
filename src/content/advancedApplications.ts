import type { AdvancedApplicationGuide } from '../types/advancedApplications';
import { advancedApplicationGuidesPart1 } from './advancedApplicationsPart1';
import { advancedApplicationGuidesPart2 } from './advancedApplicationsPart2';

export const advancedApplicationGuides: AdvancedApplicationGuide[] = [
  ...advancedApplicationGuidesPart1,
  ...advancedApplicationGuidesPart2,
];

export function getAdvancedGuideByApplicationId(
  applicationId: string
): AdvancedApplicationGuide | undefined {
  return advancedApplicationGuides.find((guide) => guide.applicationId === applicationId);
}
