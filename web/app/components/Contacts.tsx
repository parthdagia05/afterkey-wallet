"use client";

import { useEffect, useState } from "react";
import HexButton from "./HexButton";

interface Contact { name: string; address: string; addedAt: string }

const field = "w-full bg-transparent outline-none text-[16px] py-3 border-b transition-colors focus:border-[var(--cyan)]";

export default function Contacts({ onChange }: { onChange?: () => void }) {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/contacts").then((r) => r.json()).then((d) => setContacts(d.contacts ?? [])).catch(() => {});
  }, []);

  const add = async () => {
    setError(null);
    setSaving(true);
    const res = await fetch("/api/contacts", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, address }),
    });
    const d = await res.json();
    setSaving(false);
    if (d.error) { setError(d.error); return; }
    setContacts(d.contacts); setName(""); setAddress(""); onChange?.();
  };

  const remove = async (n: string) => {
    const res = await fetch("/api/contacts", {
      method: "DELETE", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: n }),
    });
    const d = await res.json();
    if (d.error) { setError(d.error); return; }
    setContacts(d.contacts ?? []); onChange?.();
  };

  return (
    <div className="pb-20 max-w-[920px]">
      <section>
        <div className="label">ADD A CONTACT</div>
        <div className="mt-5 grid md:grid-cols-[200px_1fr] gap-x-8 gap-y-2">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name, e.g. alice"
            className={field} style={{ color: "var(--text)", borderColor: "var(--border-light)", caretColor: "var(--cyan)" }} />
          <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="qor1…"
            className={`${field} font-mono`} style={{ color: "var(--text)", borderColor: "var(--border-light)", caretColor: "var(--cyan)", fontFamily: "var(--font-readout), monospace" }} />
        </div>
        <div className="mt-6 flex items-center gap-5">
          <HexButton onClick={add} disabled={saving || !name || !address}>{saving ? "Saving…" : "Save contact"}</HexButton>
          {error && <span className="text-[14px]" style={{ color: "var(--red)" }}>{error}</span>}
        </div>
        <p className="mt-5 text-[14px] max-w-xl" style={{ color: "var(--text-3)" }}>
          Saved contacts work by name in the assistant: “send 2 qor to alice”. With the allowlist on, only these addresses can receive funds.
        </p>
      </section>

      <section className="mt-14">
        <div className="flex items-baseline justify-between">
          <h2 className="display text-[28px]">Contacts</h2>
          <span className="label">{contacts.length} SAVED</span>
        </div>
        <div className="mt-5 border-t hairline">
          {contacts.length === 0 ? (
            <p className="py-10 text-[15px]" style={{ color: "var(--text-3)" }}>No contacts yet.</p>
          ) : contacts.map((c) => (
            <div key={c.name} className="flex items-center gap-5 py-5 border-b hairline">
              <div className="w-11 h-11 grid place-items-center text-[16px] shrink-0 border" style={{ borderColor: "var(--border-light)", color: "var(--text)", clipPath: "polygon(25% 0, 75% 0, 100% 50%, 75% 100%, 25% 100%, 0 50%)" }}>
                {c.name.slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[18px]" style={{ color: "var(--text)" }}>{c.name}</div>
                <div className="text-[13px] truncate mt-0.5" style={{ color: "var(--text-3)", fontFamily: "var(--font-readout), monospace" }}>{c.address}</div>
              </div>
              <button onClick={() => remove(c.name)} className="label hover:opacity-70" style={{ color: "var(--text-3)" }}>REMOVE</button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
