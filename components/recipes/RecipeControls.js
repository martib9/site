import { GlassButton } from './liquid-glass/glass-button';
import { Checkbox } from './liquid-glass/controls/Checkbox';
import { GlassDialog, GlassDialogTrigger, GlassDialogContent, GlassDialogTitle,
  GlassDialogDescription, GlassDialogFooter, GlassDialogClose } from './liquid-glass/glass-dialog';

export function Button({ className = '', ...props }) {
  return <GlassButton {...props} material={className.includes('primary') ? 'tinted' : 'clear'}
    className={'rb-button ' + className} />;
}

export function Check({ checked, onChange, disabled, label, 'aria-label': accessible }) {
  return <div className={accessible ? 'rb-check rb-check-icon' : 'rb-check'}>
    <Checkbox size="sm" label={accessible || label} color="#3291ff" checked={Boolean(checked)}
      disabled={disabled} onChange={next => onChange({ target: { checked: next } })} />
  </div>;
}

export function Confirm({ children, title, description, onConfirm, disabled, className }) {
  return <GlassDialog alert>
    <GlassDialogTrigger disabled={disabled} className={className}>{children}</GlassDialogTrigger>
    <GlassDialogContent className="rb-dialog">
      <GlassDialogTitle>{title}</GlassDialogTitle>
      <GlassDialogDescription>{description}</GlassDialogDescription>
      <GlassDialogFooter>
        <GlassDialogClose>Cancel</GlassDialogClose>
        <GlassDialogClose variant="destructive" onClick={onConfirm}>{children}</GlassDialogClose>
      </GlassDialogFooter>
    </GlassDialogContent>
  </GlassDialog>;
}
