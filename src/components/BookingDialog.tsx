"use client";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";

export function BookingDialog({ children, name, profile, back }: {
  children: React.ReactNode; name: string; profile: string; back: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  function leave() {
    if (document.referrer.startsWith(location.origin + "/") && history.length > 1) history.back();
    else location.assign(profile);
  }
  return <dialog ref={ref} className="reservation" aria-label={name}
    onCancel={event => { event.preventDefault(); leave(); }}>
    <header><strong>{name}</strong><button type="button" aria-label={back} onClick={leave}><X /></button></header>
    {children}
  </dialog>;
}
