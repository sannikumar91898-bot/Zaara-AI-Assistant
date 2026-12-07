import { redirect } from "next/navigation";

/**
 * Home is the chat — like ChatGPT, Zaara opens straight into the
 * conversation. The old landing page is gone on purpose.
 */
export default function HomePage() {
  redirect("/chat");
}
