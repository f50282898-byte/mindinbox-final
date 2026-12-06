export const runtime = 'edge';

import type { Metadata } from "next";
import { JournalApp } from "@/components/journal/JournalApp";

export const metadata: Metadata = {
  title: "المفكرة",
  description:
    "مفكرة يومية هادئة: أفكارك وعاداتك ومبادئك. تُكتب على جهازك أولاً، وتُزامَن عند الاتصال.",
  robots: { index: false, follow: false },
};

/**
 * The journal.
 *
 * Distraction-free two-pane editorial writing studio.
 */
export default function JournalPage() {
  return <JournalApp />;
}
