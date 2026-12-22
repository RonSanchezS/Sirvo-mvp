import { redirect } from "next/navigation";

// shortcut: la portada lleva al ingreso del personal hasta que exista la landing page de Stitch.
export default function Home() {
  redirect("/ingresar");
}
