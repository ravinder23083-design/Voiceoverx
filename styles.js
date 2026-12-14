// Style presets. These tune the provider's stability/expressiveness – they are NOT separate voices.
export const STYLES = [
  { id: 'normal',      label: 'Normal',      v2: { stability: 0.50, style: 0.00 }, v3: 0.5 },
  { id: 'happy',       label: 'Happy',       v2: { stability: 0.40, style: 0.45 }, v3: 0.0 },
  { id: 'sad',         label: 'Sad',         v2: { stability: 0.60, style: 0.30 }, v3: 0.5 },
  { id: 'excited',     label: 'Excited',     v2: { stability: 0.30, style: 0.70 }, v3: 0.0 },
  { id: 'serious',     label: 'Serious',     v2: { stability: 0.75, style: 0.10 }, v3: 1.0 },
  { id: 'storytelling',label: 'Storytelling',v2: { stability: 0.45, style: 0.50 }, v3: 0.0 },
  { id: 'cinematic',   label: 'Cinematic',   v2: { stability: 0.40, style: 0.65 }, v3: 0.0 },
  { id: 'documentary', label: 'Documentary', v2: { stability: 0.70, style: 0.20 }, v3: 0.5 },
  { id: 'dramatic',    label: 'Dramatic',    v2: { stability: 0.30, style: 0.80 }, v3: 0.0 },
  { id: 'calm',        label: 'Calm',        v2: { stability: 0.80, style: 0.05 }, v3: 1.0 },
];
export const STYLE_IDS = STYLES.map((s) => s.id);
export const getStyle = (id) => STYLES.find((s) => s.id === id) ?? STYLES[0];
