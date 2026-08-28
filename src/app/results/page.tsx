import type { Metadata } from "next";

import { BattleHistoryList } from "@/components/results/BattleHistoryList";

export const metadata: Metadata = {
  title: "Results",
};

export default function ResultsIndexPage() {
  return <BattleHistoryList />;
}
