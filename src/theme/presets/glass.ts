import { defaultLight, defaultDark, type StylePreset } from "./tokens";

export const glass = {
  id: "glass",
  label: { zh: "半生雨(beta)", en: "Glass(beta)" },
  components: {
    card: `
      background: var(--bg-1);
      border: var(--border);
      box-shadow: var(--box-shadow);
      border-radius: var(--card-radius);
      backdrop-filter: blur(22px) saturate(145%);
      -webkit-backdrop-filter: blur(22px) saturate(145%);
      color: var(--text-1);
      transition: border-color 0.25s ease, box-shadow 0.25s ease, background-color 0.25s ease;
    `,
    navbar: `
      border-radius: 999px;
      background: var(--bg-1);
      border: var(--border);
      box-shadow: var(--box-shadow);
      backdrop-filter: blur(22px) saturate(145%);
      -webkit-backdrop-filter: blur(22px) saturate(145%);
    `,
    button: `
      border-radius: 50%;
      background: var(--bg-1);
      border: var(--border);
      box-shadow: var(--box-shadow);
      backdrop-filter: blur(18px) saturate(140%);
      -webkit-backdrop-filter: blur(18px) saturate(140%);
      color: var(--text-1);

      &:hover:not(:disabled) {
        color: var(--main-color);
        border-color: var(--main-color);
      }

      &:disabled {
        cursor: not-allowed;
        opacity: 0.4;
      }
    `,
  },
  light: {
    ...defaultLight,
    // R3-A 清透玫瑰雾白磨砂 + 梅紫墨色 + 霜白顶边高光
    "bg-0": "oklch(0.96 0.014 335)",
    "bg-1": "oklch(0.985 0.010 340 / 0.72)",
    "bg-2": "oklch(0.99 0.008 340 / 0.56)",
    "bg-3": "oklch(0.988 0.010 340 / 0.92)",
    "text-0": "oklch(0.20 0.036 330)",
    "text-1": "oklch(0.25 0.035 330)",
    "text-2": "oklch(0.41 0.034 330)",
    "text-3": "oklch(0.50 0.032 330)",
    "main-color": "oklch(0.58 0.145 5)",
    "on-main": "oklch(0.99 0.006 340)",
    border: "1px solid oklch(0.62 0.055 340 / 0.28)",
    "box-shadow":
      "inset 0 1px 0 oklch(1 0 0 / 0.88), 0 10px 28px oklch(0.26 0.045 330 / 0.14)",
    "home-bg-filter": "oklch(0 0 0 / 0.65)",
  },
  dark: {
    ...defaultDark,
    // R3-C 烟紫暮色玻璃，与浅色玫瑰雾白保持一致的层次与对比
    "bg-0": "oklch(0.16 0.020 310)",
    "bg-1": "oklch(0.24 0.024 315 / 0.78)",
    "bg-2": "oklch(0.30 0.030 315 / 0.62)",
    "bg-3": "oklch(0.22 0.025 315 / 0.94)",
    "text-0": "oklch(0.99 0.008 335)",
    "text-1": "oklch(0.95 0.012 335)",
    "text-2": "oklch(0.83 0.020 330)",
    "text-3": "oklch(0.72 0.024 325)",
    "main-color": "oklch(0.76 0.115 5)",
    "on-main": "oklch(0.20 0.035 340)",
    border: "1px solid oklch(0.84 0.045 335 / 0.20)",
    "box-shadow":
      "inset 0 1px 0 oklch(0.95 0.025 340 / 0.14), 0 12px 30px oklch(0.08 0.02 310 / 0.52)",
  },
} as const satisfies StylePreset;
