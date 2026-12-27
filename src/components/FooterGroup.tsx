"use client";
import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

export default function FooterGroup({ title, icon, children }: {
  title: string; icon: ReactNode; children: ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  return <section className="foot-group">
    <h2>
      <span>{icon}{title}</span>
      <button type="button" aria-controls={id} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        {icon}{title}<ChevronDown aria-hidden />
      </button>
    </h2>
    <ul id={id} data-expanded={expanded}>{children}</ul>
  </section>;
}
