import { profile } from '../config/site';
import type { Locale } from './messages';

export function localizedProfile(locale: Locale) {
  if (locale === 'zh-cn') return profile;
  return {
    ...profile,
    nickname: 'Nagi',
    siteName: 'Cloud Nook',
    description: 'A home among the clouds for code, creativity, and everyday life.',
    bio: "Hi, I'm Nagi. I like turning little imaginary worlds into things you can see and touch. This is a home for creative experiments, passing ideas, and ordinary moments that shine.",
    note: 'Collecting evening clouds and ideas still taking shape. Next up: a little room with rain outside.',
    interests: [
      'Animation & storyboards',
      'Creative coding',
      'Sky watching',
      'Independent music',
      'Everyday sketching',
    ],
  };
}
