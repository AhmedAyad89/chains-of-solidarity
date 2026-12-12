type FieldErrorsProps = {
  id: string;
  messages?: readonly string[];
};

export function FieldErrors({ id, messages }: FieldErrorsProps) {
  if (!messages || messages.length === 0) {
    return null;
  }

  return (
    <div id={id} className="mt-2 space-y-1 text-sm text-destructive">
      {messages.map((message, index) => (
        <p key={`${index}-${message}`}>{message}</p>
      ))}
    </div>
  );
}
