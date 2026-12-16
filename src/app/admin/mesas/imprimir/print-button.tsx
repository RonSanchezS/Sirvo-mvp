"use client";

import { Printer } from "lucide-react";

import { Button } from "@/components/ui/button";

import { btn } from "../../styles";

export function PrintButton() {
  return <Button type="button" onClick={() => window.print()} className={btn}><Printer aria-hidden />Imprimir</Button>;
}
