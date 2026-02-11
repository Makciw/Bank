import React, { createContext, useContext, useMemo, useState } from "react";
import ErrorModal from "./ErrorModal";

type Ctx = { setError: (msg: string) => void; clearError: () => void; error: string };

const ErrorContext = createContext<Ctx | null>(null);

export function ErrorProvider({ children }: { children: React.ReactNode }) {
  const [error, setErrorState] = useState("");
  const value = useMemo(
    () => ({
      error,
      setError: (msg: string) => setErrorState(msg),
      clearError: () => setErrorState(""),
    }),
    [error]
  );

  return (
    <ErrorContext.Provider value={value}>
      {children}
      <ErrorModal message={error} onClose={() => setErrorState("")} />
    </ErrorContext.Provider>
  );
}

export function useError() {
  const ctx = useContext(ErrorContext);
  if (!ctx) throw new Error("useError must be used within ErrorProvider");
  return ctx;
}
