import { Toaster } from "sonner";

export function AppToaster() {
  return (
    <Toaster
      position="top-center"
      visibleToasts={1}
      duration={3400}
      offset={{ top: "max(16px, env(safe-area-inset-top))" }}
      mobileOffset={{ top: "max(16px, env(safe-area-inset-top))" }}
      toastOptions={{ unstyled: true }}
    />
  );
}
