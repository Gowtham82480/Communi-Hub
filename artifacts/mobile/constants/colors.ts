const CRISIS_RED = "#E63946";
const DARK_BG = "#0A0E1A";
const DARK_CARD = "#111827";
const DARK_BORDER = "#1F2A3A";
const ACCENT_ORANGE = "#F77F00";
const ACCENT_BLUE = "#3B82F6";
const SAFE_GREEN = "#10B981";
const TEXT_PRIMARY = "#F0F4FF";
const TEXT_SECONDARY = "#8B9BB4";

export default {
  light: {
    text: "#1A2340",
    textSecondary: "#6B7A9A",
    background: "#F0F4FF",
    card: "#FFFFFF",
    border: "#E2E8F0",
    tint: CRISIS_RED,
    tabIconDefault: "#9CA3AF",
    tabIconSelected: CRISIS_RED,
    danger: CRISIS_RED,
    warning: ACCENT_ORANGE,
    success: SAFE_GREEN,
    info: ACCENT_BLUE,
  },
  dark: {
    text: TEXT_PRIMARY,
    textSecondary: TEXT_SECONDARY,
    background: DARK_BG,
    card: DARK_CARD,
    border: DARK_BORDER,
    tint: CRISIS_RED,
    tabIconDefault: "#4A5568",
    tabIconSelected: CRISIS_RED,
    danger: CRISIS_RED,
    warning: ACCENT_ORANGE,
    success: SAFE_GREEN,
    info: ACCENT_BLUE,
  },
  // Emergency type colors
  emergency: {
    flood: "#3B82F6",
    fire: "#F77F00",
    medical: "#E63946",
    rescue: "#8B5CF6",
  },
  // Status colors
  status: {
    pending: "#F59E0B",
    in_progress: "#3B82F6",
    completed: "#10B981",
  },
  // Skill colors
  skills: {
    doctor: "#E63946",
    driver: "#3B82F6",
    engineer: "#F77F00",
    first_aid: "#10B981",
    rescue_worker: "#8B5CF6",
  },
};
