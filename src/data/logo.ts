/**
 * FIZ wordmark — vectorised from the supplied Green Apple packaging photograph
 * (production/scripts/trace_logo.py: cylinder unwrap -> ink threshold -> contour trace),
 * then geometrically cleaned. Overlap with the photographic ink mask: IoU 0.98.
 * Keeps the original proportions: angled F terminal, hairline I|Z gap, tapered Z foot.
 */
export const LOGO_VIEWBOX = { width: 1910, height: 988.1 }

export const LOGO_PATH =
  'M0 0 L762.1 0 L658.6 260 L274.6 260 L274.6 385.4 L652.1 385.4 L652.1 641.5 L274.6 641.5 L274.6 988.1 L0 988.1 Z ' +
  'M796.5 0 L1075.2 0 L1075.2 988.1 L796.5 988.1 Z ' +
  'M1184.9 0 L1910 0 L1910 89.3 L1541.4 716.2 L1910 716.2 L1910 988.1 L1089.7 988.1 L1089.7 972 Q1095 920 1137.9 850.8 L1483.5 260 L1184.9 260 Z'
