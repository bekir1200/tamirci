"use client";

import { createContext, useContext } from "react";

type Contact = { phone: string; email: string };

const ContactContext = createContext<Contact>({ phone: "", email: "" });

export const useContact = () => useContext(ContactContext);

export function ContactProvider({ value, children }: { value: Contact; children: React.ReactNode }) {
  return <ContactContext.Provider value={value}>{children}</ContactContext.Provider>;
}
