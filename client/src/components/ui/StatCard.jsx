export default function StatCard({ icon: Icon, label, value, color = "text-brand-400" }) {
  return <div className="metric"><i className={color}><Icon size={19}/></i><div><b>{value}</b><p>{label}</p></div></div>;
}
