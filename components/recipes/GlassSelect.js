import { Children } from 'react';
import { GlassSelect } from './liquid-glass/glass-select';

export default function RecipeSelect({ children, value, onChange, disabled, 'aria-label': label }) {
  const options = Children.toArray(children).map(({ props }) => ({
    value: String(props.value ?? props.children),
    label: props.children,
    disabled: props.disabled,
  }));
  return <GlassSelect className="rb-select" label={<span className="sr-only">{label}</span>}
    value={value} disabled={disabled} options={options}
    onValueChange={next => onChange({ target: { value: next ?? '' } })} />;
}
