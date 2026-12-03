import { StrictMode, startTransition } from "react";
import { hydrateRoot } from "react-dom/client";

if (document.getElementById("oos1-root")) {
  void import("./oos1-client");
} else {
  void import("@tanstack/react-start/client").then(({ StartClient }) => {
    startTransition(() => {
      hydrateRoot(
        document,
        <StrictMode>
          <StartClient />
        </StrictMode>,
      );
    });
  });
}
