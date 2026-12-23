export { defaultLight, defaultDark } from './presets/tokens';
export type { ThemeTokens, StylePreset } from './presets/tokens';
import { base } from './presets/base';
import { glass } from './presets/glass';
import { flat } from './presets/flat';

export const cardStyles = [base, glass, flat] as const;
