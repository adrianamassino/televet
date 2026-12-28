"use client";

import { X } from "lucide-react";
import { useId, useRef, type ReactNode } from "react";

type Topic = {
  title: string;
  close: string;
  items: string[];
  action: string;
  href: string;
  children: ReactNode;
};

// The catalogue describes kinds of care, not availability at individual practices.
export function CareTopic({ title, close, items, action, href, children }: Topic) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  return (
    <>
      <button type="button" className="care-topic" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
        {children}
      </button>
      <dialog className="care-dialog" aria-labelledby={id} ref={dialog} onClick={event => {
        if (event.target === dialog.current) dialog.current.close();
      }}>
        <div>
          <button type="button" aria-label={close} onClick={() => dialog.current?.close()}><X aria-hidden /></button>
          <h3 id={id}>{title}</h3>
          <ul>{items.map(item => <li key={item}>{item}</li>)}</ul>
          <a className="care-link" href={href}>{action}</a>
        </div>
      </dialog>
    </>
  );
}
