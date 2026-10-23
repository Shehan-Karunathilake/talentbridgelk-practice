import Card from "./Card";

function StatCard({ icon: Icon, label, value, color = "text-brand-400" }) {
  return (
    <Card className="!p-4">
      <Icon size={20} className={color} />
      <p className="text-2xl font-bold mt-2">{value}</p>
      <p className="text-xs text-muted">{label}</p>
    </Card>
  );
}

export default StatCard;