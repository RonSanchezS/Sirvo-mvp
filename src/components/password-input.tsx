"use client";

import { Eye, EyeOff } from "lucide-react";
import { type ComponentProps, useState } from "react";

import { Input } from "@/components/ui/input";

/** Campo de contraseña con botón para ver lo escrito. */
export function PasswordInput({ className, ...props }: ComponentProps<typeof Input>) {
  const [show, setShow] = useState(false);
  const Icon = show ? EyeOff : Eye;
  return <div className="relative">
    <Input {...props} type={show ? "text" : "password"} className={`${className ?? ""} pr-13`} />
    <button type="button" aria-label={show ? "Ocultar lo escrito" : "Ver lo escrito"} onClick={() => setShow((v) => !v)}
      className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-lg text-ink-muted hover:text-brand-strong">
      <Icon aria-hidden className="size-5" />
    </button>
  </div>;
}
