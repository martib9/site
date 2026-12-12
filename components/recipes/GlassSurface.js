import { useEffect, useState } from 'react';
import { GlassLayer } from './liquid-glass/glass-layer';
import { GlassCard } from './liquid-glass/glass-card';
import { GlassLens } from './liquid-glass/glass-lens';

// Keep the same DOM when switching between WebGL and the CSS fallback.
function useGlassEnabled() {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce), (prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)');
    const update = () => setEnabled(!preference.matches);
    update();
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  }, []);
  return enabled;
}

export function RecipeGlass({ lens, action = false }) {
  const enabled = useGlassEnabled();
  if (!enabled) return null;
  if (lens !== undefined) return <GlassLens value={lens} />;
  return action
    ? <GlassLayer material="tinted" />
    : <GlassLayer live swell={false} tint={0.55} blur={16} />;
}

export function MealPane({ children, weekly }) {
  const enabled = useGlassEnabled();
  return <section className="meal-section">
    {weekly && enabled && <GlassCard aria-hidden="true" className="meal-glass" tint={0.36} blur={14} />}
    {children}
  </section>;
}

export default function GlassSurface({ as: Tag = 'div', className = '', children, ...props }) {
  return <Tag data-glass-host="" className={className + ' liquid-glass'} {...props}>
    <RecipeGlass />
    {children}
  </Tag>;
}

const paths = {
  brand: 'M6 14a5 5 0 1 1 1-10 5.5 5.5 0 0 1 10 0 5 5 0 1 1 1 10v7H6z M6 18h12',
  settings: 'M10 2h4l.6 2.4 2 .9 2.2-1.2 2.8 3-1.3 2.2.7 2 2 .7v3l-2.6.5-1.1 2 .6 2.1-3.1 2-1.9-1.6-2.9.4-1.6 1.8-3.5-1.5.2-2.5-1.8-1.7-2.5.1-1.1-3.7 2-1.4.4-2.1L2.6 7l2.8-2.9 2.2 1.2 2-.9z M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  week: 'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2z M7 2v6m10-6v6M3 10h18',
  box: 'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15',
  basket: 'M2 9h20l-3 11H5z M7 9l3-6m7 6-3-6M9 13v3m6-3v3',
  breakfast: 'M1 18h22M5 18a7 7 0 0 1 14 0M12 3v4M3 7l3 3m15-3-3 3M1 13l2 1m20-1-2 1',
  lunch: 'M18 12a6 6 0 1 1-12 0 6 6 0 1 1 12 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
  dinner: 'M14 2A10 10 0 1 0 22 16 10 10 0 0 1 14 2Z'
};
export function RecipeIcon({ name }) {
  return <svg aria-hidden="true" className={'rb-icon rb-' + name} width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}
