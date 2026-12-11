import { useState } from "react";
import {
  BarChart3,
  Film,
  FlaskConical,
  GitCompareArrows,
  LayoutDashboard,
  Menu,
  Network,
  ShieldAlert,
  X,
} from "lucide-react";
import { DashboardPage } from "./pages/DashboardPage";
import { RecommendationsPage } from "./pages/RecommendationsPage";
import { ComparisonPage } from "./pages/ComparisonPage";
import { ExperimentLabPage } from "./pages/ExperimentLabPage";
import { GraphVisualizationPage } from "./pages/GraphVisualizationPage";
import { ErrorAnalysisPage } from "./pages/ErrorAnalysisPage";

const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "recommendations", label: "Movie Recommendations", icon: Film },
  { id: "comparison", label: "Model Comparison", icon: GitCompareArrows },
  { id: "experiments", label: "Experiment Lab", icon: FlaskConical },
  { id: "graph", label: "Graph Visualization", icon: Network },
  { id: "errors", label: "Error Analysis", icon: ShieldAlert },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<string>("dashboard");
  const [mobileOpen, setMobileOpen] = useState<boolean>(false);

  const renderPage = () => {
    switch (activeTab) {
      case "dashboard":
        return <DashboardPage onNavigate={setActiveTab} />;
      case "recommendations":
        return <RecommendationsPage />;
      case "comparison":
        return <ComparisonPage />;
      case "experiments":
        return <ExperimentLabPage />;
      case "graph":
        return <GraphVisualizationPage />;
      case "errors":
        return <ErrorAnalysisPage />;
      default:
        return <DashboardPage onNavigate={setActiveTab} />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-slate-800 bg-slate-900/90">
        <div className="flex items-center gap-2.5 px-5 py-5 border-b border-slate-800">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <BarChart3 className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-50 leading-tight">MovieLens 1M</p>
            <p className="text-[11px] text-slate-400">PyTorch Recommender</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition cursor-pointer ${
                  active
                    ? "bg-indigo-600/20 text-indigo-300 border border-indigo-500/30"
                    : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-100"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-4 text-[11px] text-slate-400 space-y-1">
          <p className="font-medium text-slate-300">Models Loaded</p>
          <p>BPR-MF (E64) · LightGCN-E64-L1</p>
        </div>
      </aside>

      {/* Mobile Header + Drawer */}
      <div className="flex flex-1 flex-col md:pl-64">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-800 bg-slate-900/95 px-4 py-3 md:hidden">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-indigo-400" />
            <span className="text-sm font-bold text-slate-50">MovieLens 1M</span>
          </div>
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="rounded-lg border border-slate-700 p-1.5 text-slate-300"
            aria-label="Toggle navigation"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </header>

        {mobileOpen && (
          <div className="border-b border-slate-800 bg-slate-900 p-3 md:hidden">
            <nav className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${
                      active
                        ? "bg-indigo-600/20 text-indigo-300"
                        : "text-slate-400 hover:bg-slate-800"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        )}

        <main className="flex-1 p-5 sm:p-7 max-w-7xl w-full mx-auto">
          {renderPage()}
        </main>
      </div>
    </div>
  );
}
