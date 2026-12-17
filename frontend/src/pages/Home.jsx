import { useEffect } from "react";
import { Sparkles } from "lucide-react";
import AppHeader from "../components/AppHeader";
import Footer from "../components/Footer";
import HeadlineFeed from "../components/HeadlineFeed";
import MyStocksFeed from "../components/MyStocksFeed";
import QuickPicks from "../components/QuickPicks";
import SearchBar from "../components/SearchBar";
import WatchlistStrip from "../components/WatchlistStrip";

export default function Home() {
  useEffect(() => {
    document.title = "Stocks · News + AI analysis";
  }, []);

  return (
    <>
      <AppHeader />
      <main className="pb-8">
        <section className="mx-auto max-w-3xl px-4 pb-10 pt-12 text-center sm:pt-20">
          <span className="chip pointer-events-none mb-5 text-xs">
            <Sparkles size={14} className="text-indigo-300" /> Free · No sign-up needed to read · NSE and US stocks
          </span>
          <h1 className="font-display text-4xl font-semibold tracking-tight text-white sm:text-6xl">
            What&apos;s moving{" "}
            <span className="bg-gradient-to-r from-indigo-300 via-violet-300 to-fuchsia-300 bg-clip-text text-transparent">your stocks?</span>
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-base text-slate-400 sm:text-lg">
            Search any NSE or US stock for the latest news from many sources, plus an AI read on the bull and bear case, with
            every point linked to its source.
          </p>
          <div className="mt-8">
            <SearchBar size="lg" />
          </div>
          <QuickPicks />
        </section>

        <WatchlistStrip />
        <MyStocksFeed />
        <HeadlineFeed />
      </main>
      <Footer />
    </>
  );
}
