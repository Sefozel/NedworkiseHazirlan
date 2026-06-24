import { redirect } from "next/navigation";

// GitHub adımı "Seni tanıyalım" (about-you) sayfasında birleştirildi.
export default function GithubPage() {
  redirect("/apply/about-you");
}
