import { permanentRedirect } from "next/navigation";

export default function LegacyEbooksPage(): never {
  permanentRedirect("/ebooks");
}
