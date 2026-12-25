import Card from "./ui/Card";
import Button from "./ui/Button";

export default function LoadState({ status, label, onRetry }) {
  return (
    <Card className="max-w-5xl mx-auto my-8 space-y-3">
      {status === "error" ? (
        <>
          <p role="alert" className="text-danger">Could not load {label}. Check your connection and try again.</p>
          <Button type="button" onClick={onRetry}>Try again</Button>
        </>
      ) : <p role="status" className="text-muted">Loading {label}...</p>}
    </Card>
  );
}
