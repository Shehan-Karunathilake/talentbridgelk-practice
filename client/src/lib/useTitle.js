import { useEffect } from "react";

export function useTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | TalentBridge LK` : "TalentBridge LK";
  }, [title]);
}