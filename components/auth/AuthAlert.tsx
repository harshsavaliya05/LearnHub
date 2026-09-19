import { AlertIcon, CheckIcon } from "./icons";

type AuthAlertProps = {
  variant: "error" | "success" | "info";
  message: string;
};

/**
 * Primer flash banner. Errors use `role="alert"` (announced immediately);
 * success/info use `role="status"` (announced politely).
 */
export function AuthAlert({ variant, message }: AuthAlertProps) {
  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={`flash flash-${variant}`}
    >
      {variant === "error" ? (
        <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
      ) : (
        <CheckIcon className="mt-0.5 h-4 w-4 shrink-0" />
      )}
      <p>{message}</p>
    </div>
  );
}