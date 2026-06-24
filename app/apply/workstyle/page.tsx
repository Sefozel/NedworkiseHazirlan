import { redirect } from "next/navigation";

// Çalışma tarzı adımı "Seni tanıyalım" (about-you) sayfasında birleştirildi.
export default function WorkStylePage() {
  redirect("/apply/about-you");
}
