import App from "./App";
import { CuteErrorBoundary } from "./components/CuteFeedback";
import "./index.css";

export default function StudioEntry() {
  return (
    <CuteErrorBoundary>
      <App />
    </CuteErrorBoundary>
  );
}
