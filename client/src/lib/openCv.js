import toast from "react-hot-toast";
import { apiFetch } from "./api";

// Open synchronously on click to avoid browser popup blockers.
export async function openCv(endpoint) {
  const tab = window.open("about:blank", "_blank");
  if (!tab) return toast.error("Allow popups to view your CV");
  tab.opener = null;
  try {
    const result = await apiFetch(endpoint, { cache: "no-store" });
    if (typeof result?.url !== "string" || !result.url.startsWith("https://")) {
      throw new Error("CV link unavailable");
    }
    tab.location.replace(result.url);
  } catch (error) {
    tab.close();
    toast.error(error.message || "Could not open CV");
  }
}
