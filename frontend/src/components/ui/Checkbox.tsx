import { useId, type InputHTMLAttributes } from "react";

interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: string;
  description?: string;
}

function Checkbox({ label, description, id, className = "", ...props }: CheckboxProps) {
  const generatedId = useId();
  const checkboxId = id ?? generatedId;

  return (
    <label htmlFor={checkboxId} className="flex min-h-11 cursor-pointer items-start gap-3 py-1 text-sm text-text-secondary">
      <input id={checkboxId} type="checkbox" className={["mt-0.5 h-5 w-5 shrink-0 rounded border-border accent-brand", className].join(" ")} {...props} />

      <span>
        <span className="block font-medium">{label}</span>
        {description && <span className="mt-1 block text-xs text-text-muted">{description}</span>}
      </span>
    </label>
  );
}

export default Checkbox;
