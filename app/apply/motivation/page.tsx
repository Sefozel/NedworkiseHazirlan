import { redirect } from "next/navigation";

// Motivasyon adımı "Seni tanıyalım" (about-you) sayfasında birleştirildi.
export default function MotivationPage() {
  redirect("/apply/about-you");
}
