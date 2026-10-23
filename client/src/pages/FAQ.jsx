import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { useTitle } from "../lib/useTitle";

const faqs = [
  { q: "What is TalentBridge LK?", a: "A platform for Sri Lankan students and graduates to find internships and entry-level jobs, with a career roadmap for missing skills." },
  { q: "Is it free to use?", a: "Yes. Creating an account and applying for jobs is free for students." },
  { q: "Why do I need to upload a CV?", a: "Your CV is sent to the employer when you apply, so it is required before applying." },
  { q: "How does the skill match work?", a: "We compare the skills on your profile with the skills a job requires, then show what you have and what to learn." },
  { q: "How do I post a job as an employer?", a: "Register as an Employer, open the Employer dashboard and fill in the job form." },
];

function FAQ() {
  useTitle("FAQ");
  const [open, setOpen] = useState(0);

  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      <h1 className="text-4xl font-bold text-center">Frequently asked questions</h1>
      <p className="text-muted text-center mt-2 mb-8">Need help? Start here.</p>

      <div className="space-y-3">
        {faqs.map((f, i) => (
          <div key={f.q} className="bg-surface border border-border rounded-xl">
            <button
              onClick={() => setOpen(open === i ? null : i)}
              aria-expanded={open === i}
              className="w-full flex items-center justify-between gap-3 text-left px-5 py-4 font-medium"
            >
              {f.q}
              <ChevronDown size={18} className={`shrink-0 transition ${open === i ? "rotate-180" : ""}`} />
            </button>
            {open === i && <p className="px-5 pb-4 text-sm text-muted">{f.a}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

export default FAQ;