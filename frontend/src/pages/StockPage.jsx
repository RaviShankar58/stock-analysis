import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { api, errorMessage } from "../api/client";
import { showError, showSuccess } from "../lib/toast";
import { useRecentSearches } from "../hooks/useStores";
import AnalysisPanel from "../components/AnalysisPanel";
import AppHeader from "../components/AppHeader";
import Footer from "../components/Footer";
import StockHeader from "../components/StockHeader";
import StockNewsFeed from "../components/StockNewsFeed";
import { ErrorState } from "../components/States";

export default function StockPage() {
  const { symbol = "" } = useParams();
  const queryClient = useQueryClient();
  const { add: addRecent } = useRecentSearches();
  const [highlight, setHighlight] = useState(null);
  const [refreshing, setRefreshing] = useState({ news: false, analysis: false });

  const stockQ = useQuery({ queryKey: ["stock", symbol], queryFn: () => api.stock(symbol), staleTime: 2 * 60_000 });
  const newsQ = useQuery({ queryKey: ["stockNews", symbol], queryFn: () => api.stockNews(symbol), staleTime: 5 * 60_000 });
  // Free: only shows an analysis someone already generated. New ones need a click (AI tokens).
  const analysisQ = useQuery({
    queryKey: ["analysis", symbol],
    queryFn: () => api.cachedAnalysis(symbol),
    staleTime: 30 * 60_000,
    retry: 0,
  });

  const stock = stockQ.data?.stock;

  // remember the search (this browser only) and name the tab
  useEffect(() => {
    if (!stock) return;
    addRecent(stock);
    document.title = `${stock.shortName}: news & analysis`;
  }, [stock, addRecent]);

  const onCite = (id) => {
    setHighlight({ id, nonce: Date.now() });
    requestAnimationFrame(() =>
      document.getElementById(`news-${id}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" })
    );
  };

  const refresh = async (kind) => {
    setRefreshing((r) => ({ ...r, [kind]: true }));
    try {
      if (kind === "news") {
        queryClient.setQueryData(["stockNews", symbol], await api.stockNews(symbol, { refresh: true }));
      } else {
        // first click generates; later clicks ("Re-analyse") force a fresh one
        const hasOne = analysisQ.data && !analysisQ.data.notGenerated;
        queryClient.setQueryData(["analysis", symbol], await api.analysis(symbol, { refresh: hasOne }));
        if (hasOne) showSuccess("Analysis updated");
      }
    } catch (err) {
      showError(errorMessage(err));
    } finally {
      setRefreshing((r) => ({ ...r, [kind]: false }));
    }
  };

  return (
    <>
      <AppHeader showSearch />
      <main className="mx-auto max-w-6xl space-y-5 px-4 pb-8 pt-5">
        <Link to="/" className="inline-flex items-center gap-1 text-sm text-slate-400 transition hover:text-white">
          <ArrowLeft size={16} /> Home
        </Link>

        {stockQ.isError ? (
          <ErrorState title="Couldn't load this stock" message={errorMessage(stockQ.error)} onRetry={() => stockQ.refetch()} />
        ) : (
          <StockHeader data={stockQ.data} isLoading={stockQ.isLoading} />
        )}

        <div className="grid items-start gap-5 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <AnalysisPanel
              query={analysisQ}
              newsLoading={newsQ.isLoading}
              newsCount={newsQ.data?.items?.length ?? 0}
              onCite={onCite}
              onRefresh={() => refresh("analysis")}
              refreshing={refreshing.analysis}
            />
          </div>
          <aside className="lg:sticky lg:top-20 lg:col-span-2">
            <StockNewsFeed
              query={newsQ}
              analysis={analysisQ.data}
              highlight={highlight}
              onRefresh={() => refresh("news")}
              refreshing={refreshing.news}
            />
          </aside>
        </div>
      </main>
      <Footer />
    </>
  );
}
