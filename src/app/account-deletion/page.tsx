import type { Metadata } from "next";
import AccountDeletionView from "@/modules/compliance/AccountDeletionView";

export const metadata: Metadata = {
  title: "Account & Data Deletion | XWork Technologies LLC",
  description:
    "How to delete your XConnect, XWorkmate, and Console account and associated personal data.",
};

export default function AccountDeletionPage() {
  return <AccountDeletionView />;
}
