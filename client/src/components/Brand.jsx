import { Link } from "react-router-dom";
export default function Brand() {
  return <Link className="tb-brand" to="/" aria-label="TalentBridge LK home">
    <span aria-hidden="true">TB</span><strong>TalentBridge<span>LK</span></strong>
  </Link>;
}
