import React, { useState, useEffect } from 'react';
import { TabBar } from './components/TabBar';
import { MainContent } from './components/MainContent';
import { Sidebar } from './components/Sidebar';
import { Footer } from './components/Footer';

interface Tab {
  id: string;
  title: string;
  url: string;
  isActive: boolean;
  backStack: string[];
  forwardStack: string[];
}

interface MLResult {
  safe: boolean;
  confidence: number;
  flaggedKeywords: string[];
  reason?: string;
  final_decision?: string;
}


interface BlockedSite {
  url: string;
  reason: string;
  timestamp: Date;
}

interface HistoryItem {
  url: string;
  title: string;
  timestamp: Date;
}

export default function App() {
  const [tabs, setTabs] = useState<Tab[]>([
    { id: '1', title: 'New Tab', url: 'tor://newtab', isActive: true, backStack: [], forwardStack: [] }
  ]);
  const [currentUrl, setCurrentUrl] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [torConnected, setTorConnected] = useState(false);
  const [mlResult, setMlResult] = useState<MLResult | null>(null);
  const [blockedSites, setBlockedSites] = useState<BlockedSite[]>(() => {
    const stored = localStorage.getItem('blockedSites');
    if (!stored) return [];
    try {
      const parsed: BlockedSite[] = JSON.parse(stored);
      return parsed.map(site => ({ ...site, timestamp: new Date(site.timestamp) }));
    } catch {
      return [];
    }
  });
  const [history, setHistory] = useState<HistoryItem[]>(() => {
    const stored = localStorage.getItem('history');
    if (!stored) return [];
    try {
      const parsed: HistoryItem[] = JSON.parse(stored);
      return parsed.map(item => ({ ...item, timestamp: new Date(item.timestamp) }));
    } catch {
      return [];
    }
  });

  const activeTab = tabs.find(tab => tab.isActive);
  const isOnionSite = currentUrl.includes('.onion');
  const isBlockedSite = blockedSites.some(site => site.url === currentUrl);

  // --- Blocked site handler ---
  const addBlockedSite = (site: BlockedSite) => {
    setBlockedSites(prev => {
      const updated = [site, ...prev];
      localStorage.setItem('blockedSites', JSON.stringify(updated));
      return updated;
    });
  };

  // --- History handler ---
  const addHistoryItem = (item: HistoryItem) => {
    setHistory(prev => {
      const filtered = prev.filter(h => h.url !== item.url);
      const updated = [item, ...filtered];
      const trimmed = updated.slice(0, 50);
      localStorage.setItem('history', JSON.stringify(trimmed));
      return trimmed;
    });
  };

  // --- Tor connection checker ---
  useEffect(() => {
    let mounted = true;
    const checkTorStatus = async () => {
      try {
        const res = await fetch("http://127.0.0.1:5000/tor_status");
        const data = await res.json();
        if (!mounted) return;
        setTorConnected(Boolean(data.connected));
      } catch {
        if (!mounted) return;
        setTorConnected(false);
      }
    };
    checkTorStatus();
    const id = setInterval(checkTorStatus, 5000);
    return () => { mounted = false; clearInterval(id); };
  }, []);

  // ---  checker for .onion ---
  const checkAndLoadOnion = async (url: string, displayTitle: string) => {
  try {
    const res = await fetch("http://127.0.0.1:5000/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url })
    });
    const data = await res.json();

    const result: MLResult = {
      safe: data.safe,
      confidence: data.confidence,
      flaggedKeywords: data.flaggedKeywords || [],
      reason: data.reason,
      final_decision: data.final_decision
    };

    setMlResult(result);

    // Always keep in history
    addHistoryItem({
      url,
      title: displayTitle,
      timestamp: new Date()
    });

    // Only store if truly "illegal"
    if (
      !result.safe &&
      result.final_decision !== "UNKNOWN" &&
      result.reason !== "Failed to fetch or parse" &&
      result.confidence > 0
    ) {
      addBlockedSite({
        url,
        reason: result.reason || `ML Classifier flagged: ${result.flaggedKeywords.join(", ")}`,
        timestamp: new Date()
      });
    } else {
      console.log(`[INFO] Skipped adding to blocked: ${url} (${result.final_decision || result.reason})`);
    }

  } catch (err) {
    console.error("Failed to check site:", err);
    alert("Error checking site safety");
  } finally {
    setIsLoading(false);
  }
};

  // --- Navigation handler ---
  const handleNavigate = (input: string) => {
    if (!input) return;
    let url = input.trim();

    if (!/^https?:\/\//.test(url) && !url.endsWith(".onion")) {
      // DuckDuckGo search
      url = `https://duckduckgo.com/?q=${encodeURIComponent(input)}`;
    } else if (!/^https?:\/\//.test(url)) {
      url = "http://" + url;
    }

    if (!torConnected) {
      setIsLoading(false);
      return;
    }

    // Helper: extract readable title
    const getTitleFromUrl = (url: string, fallback: string) => {
      try {
        const parsed = new URL(url);
        if (parsed.hostname.includes("duckduckgo.com") && parsed.searchParams.get("q")) {
          return decodeURIComponent(parsed.searchParams.get("q") || fallback);
        }
        return parsed.hostname.replace("www.", "");
      } catch {
        return fallback;
      }
    };

    const title = getTitleFromUrl(url, input || "New Tab");

    // Update active tab
    setTabs(prev =>
      prev.map(tab => {
        if (tab.isActive) {
          const backStack = tab.url ? [...(tab.backStack || []), tab.url] : [];
          return { ...tab, url, title, backStack, forwardStack: [] };
        }
        return tab;
      })
    );

    // Onion site → show analyzing immediately
    if (url.includes('.onion')) {
      setIsLoading(true);
      setMlResult(null);
      setCurrentUrl(url);

      // async ML check (don’t await)
      checkAndLoadOnion(url, title);
    } else {
      // Normal site
      setCurrentUrl(url);
      setIsLoading(true);
      setMlResult(null);

      addHistoryItem({
        url,
        title,
        timestamp: new Date()
      });

      setTimeout(() => setIsLoading(false), 500);
    }
  };

  // --- Back / Forward Handlers ---

const goBack = () => {
  // Try to use the webview's native history first (preferred)
  try {
    const webview = typeof document !== 'undefined'
      ? (document.getElementById('mainWebview') as unknown as any)
      : null;

    if (webview && typeof webview.canGoBack === 'function' && webview.canGoBack()) {
      webview.goBack();
      return; // done — webview handled it, MainContent listeners will update currentUrl
    }
  } catch (err) {
    console.warn('webview goBack failed, falling back to stack logic', err);
  }

  // Fallback: use your tab backStack logic (keeps previous behaviour if no webview history)
  if (!activeTab?.backStack?.length) return;

  const newBackStack = [...activeTab.backStack];
  const previousUrl = newBackStack.pop()!;
  const newForwardStack = [activeTab.url, ...(activeTab.forwardStack || [])];

  setTabs(prev => prev.map(tab =>
    tab.id === activeTab.id
      ? { ...tab, url: previousUrl, backStack: newBackStack, forwardStack: newForwardStack }
      : tab
  ));

  setCurrentUrl(previousUrl);
};


const goForward = () => {
  // Try to use the webview's native history first
  try {
    const webview = typeof document !== 'undefined'
      ? (document.getElementById('mainWebview') as unknown as any)
      : null;

    if (webview && typeof webview.canGoForward === 'function' && webview.canGoForward()) {
      webview.goForward();
      return; // done
    }
  } catch (err) {
    console.warn('webview goForward failed, falling back to stack logic', err);
  }

  // Fallback: use your tab forwardStack logic
  if (!activeTab?.forwardStack?.length) return;

  const newForwardStack = [...activeTab.forwardStack];
  const nextUrl = newForwardStack.shift()!;
  const newBackStack = [...(activeTab.backStack || []), activeTab.url];

  setTabs(prev => prev.map(tab =>
    tab.id === activeTab.id
      ? { ...tab, url: nextUrl, backStack: newBackStack, forwardStack: newForwardStack }
      : tab
  ));

  setCurrentUrl(nextUrl);
};

  // --- Tab management ---
  const addTab = () => {
    const newTab: Tab = { id: Date.now().toString(), title: 'New Tab', url: 'tor://newtab', isActive: true, backStack: [], forwardStack: [] };
    setTabs(prev => [...prev.map(tab => ({ ...tab, isActive: false })), newTab]);
    setCurrentUrl('');
    setMlResult(null);
  };

  const closeTab = (tabId: string) => {
    setTabs(prev => {
      const filtered = prev.filter(tab => tab.id !== tabId);
      if (filtered.length === 0) return [{ id: '1', title: 'New Tab', url: 'tor://newtab', isActive: true, backStack: [], forwardStack: [] }];
      const wasActive = prev.find(tab => tab.id === tabId)?.isActive;
      if (wasActive) {
        filtered[0].isActive = true;
        setCurrentUrl(filtered[0].url === 'tor://newtab' ? '' : filtered[0].url);
      }
      return filtered;
    });
  };

  const switchTab = (tabId: string) => {
    setTabs(prev => prev.map(tab => ({ ...tab, isActive: tab.id === tabId })));
    const tab = tabs.find(t => t.id === tabId);
    if (tab) setCurrentUrl(tab.url === 'tor://newtab' ? '' : tab.url);
  };

  return (
    <div className="h-screen bg-background flex flex-col overflow-hidden">
      <TabBar
        tabs={tabs}
        onAddTab={addTab}
        onCloseTab={closeTab}
        onSwitchTab={switchTab}
        onNavigate={handleNavigate}
        currentUrl={currentUrl}
        isLoading={isLoading}
        torConnected={torConnected}
        goBack={goBack}
        goForward={goForward}
        activeTab={activeTab}
      />

      <div className="flex-1 flex min-h-0">
        <MainContent
          currentUrl={currentUrl}
          isLoading={isLoading}
          isOnionSite={isOnionSite}
          isBlockedSite={isBlockedSite}
          mlResult={mlResult}
          setCurrentUrl={setCurrentUrl}
        />
        <Sidebar
          torConnected={torConnected}
          isOnionSite={isOnionSite}
          mlResult={mlResult}
          history={history}
          blockedSites={blockedSites}
          onNavigate={handleNavigate}
        />
      </div>
      <Footer />
    </div>
  );
}
