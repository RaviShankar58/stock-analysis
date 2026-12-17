import { Link } from "react-router-dom";
import SearchBar from "./SearchBar";
import WatchlistMenu from "./WatchlistMenu";
import { AccountArea } from "./UserMenu";

export default function AppHeader({ showSearch = false, hideAlertsCta = false }) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-ink-950/70 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:gap-4">
        <Link to="/" aria-label="Home" className="group flex shrink-0 items-center gap-2.5">
          <img src="/favicon.svg" alt="" className="h-8 w-8 transition group-hover:rotate-3 group-hover:scale-105" />
          <span className="hidden font-display text-[17px] font-semibold tracking-tight text-white md:block">
            Stocks <span className="font-normal text-slate-400">· News + AI</span>
          </span>
        </Link>
        {showSearch && (
          <div className="mx-auto w-full max-w-md">
            <SearchBar size="sm" />
          </div>
        )}
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <WatchlistMenu />
          <AccountArea hideAlertsCta={hideAlertsCta} />
        </div>
      </div>
    </header>
  );
}
