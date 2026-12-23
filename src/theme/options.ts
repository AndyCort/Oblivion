import { Sun, Moon, Monitor } from 'lucide-react';
export { cardStyles as CARD_STYLES } from './config';
export * from './model';

export const THEME_OPTIONS = [
  { id: 'light', labelKey: 'light', icon: Sun },
  { id: 'system', labelKey: 'system', icon: Monitor },
  { id: 'dark', labelKey: 'dark', icon: Moon },
] as const;
