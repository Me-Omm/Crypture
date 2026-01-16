import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { Plus, ChevronLeft, ChevronRight, RotateCcw, X, Shield, Lock, AlertTriangle, Loader2 } from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/input';

interface Tab {
  id: string;
  title: string;
  url: string;
  isActive: boolean;
  backStack: string[];
  forwardStack: string[];
}

interface TabBarProps {
  tabs: Tab[];
  onAddTab: () => void;
  onCloseTab: (tabId: string) => void;
  onSwitchTab: (tabId: string) => void;
  onNavigate: (url: string) => void;
  currentUrl: string;
  isLoading: boolean;
  torConnected: boolean;
  goBack: () => void;
  goForward: () => void;
  activeTab: Tab | undefined;
}

export function TabBar({
  tabs,
  onAddTab,
  onCloseTab,
  onSwitchTab,
  onNavigate,
  currentUrl,
  isLoading,
  torConnected,
  goBack,
  goForward,
  activeTab
}: TabBarProps) {
  const [urlInput, setUrlInput] = useState(currentUrl);
const [suggestions, setSuggestions] = useState<string[]>([]);
const [selectedIndex, setSelectedIndex] = useState<number>(-1);  // keep this one ✅

const containerRef = useRef<HTMLDivElement>(null);
const inputRef = useRef<HTMLInputElement>(null);
const skipFetchRef = useRef(false);
const abortControllerRef = useRef<AbortController | null>(null);


  // --- Update input when tab changes (keeps your original behavior) ---
 useEffect(() => {
  if (!currentUrl) {
    setUrlInput('');
  } else {
    try {
      const urlObj = new URL(currentUrl);
      const qParam = urlObj.searchParams.get('q');
      setUrlInput(qParam ? decodeURIComponent(qParam) : currentUrl);
    } catch {
      setUrlInput(currentUrl);
    }
  }
  setSuggestions([]);
  setSelectedIndex(-1);
  skipFetchRef.current = true; // ✅ prevent suggestions from reopening on tab switch
}, [currentUrl]);


  // --- Normalize input into search or URL ---
  const normalizeInput = (input: string): string => {
    if (!input) return "";
    try {
      const url = new URL(input);
      return url.toString();
    } catch {
      // domain like "example.com" -> http://example.com
      if (/\.[a-z]{2,}$/.test(input) && !input.includes(" ")) {
        return `http://${input}`;
      }
      // otherwise treat as search
      return `https://duckduckgo.com/?q=${encodeURIComponent(input)}`;
    }
  };

  // --- Fetch suggestions (debounced) ---
  useEffect(() => {
    // Clear any previous fetch
    if (abortControllerRef.current) {
      try { abortControllerRef.current.abort(); } catch {}
      abortControllerRef.current = null;
    }

    if (!urlInput) {
      setSuggestions([]);
      setSelectedIndex(-1);
      return;
    }

    // If we set the input programmatically and want to skip the next fetch (click/select),
    // skip it once and reset the flag.
    if (skipFetchRef.current) {
      skipFetchRef.current = false;
      // keep suggestions cleared when skipping to avoid re-opening the box
      setSuggestions([]);
      setSelectedIndex(-1);
      return;
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    const timeout = setTimeout(async () => {
      try {
        const res = await fetch(`https://duckduckgo.com/ac/?q=${encodeURIComponent(urlInput)}`, { signal: controller.signal });
        const data = await res.json();
        const phrases: string[] = Array.isArray(data) ? data.map((item: any) => item.phrase) : [];
        setSuggestions(phrases);
        setSelectedIndex(-1);
      } catch {
        // fetch aborted or failed
        setSuggestions([]);
        setSelectedIndex(-1);
      } finally {
        abortControllerRef.current = null;
      }
    }, 200); // debounce 200ms

    return () => {
      clearTimeout(timeout);
      if (abortControllerRef.current) {
        try { abortControllerRef.current.abort(); } catch {}
        abortControllerRef.current = null;
      }
    };
  }, [urlInput]);

  // --- Close suggestions on outside click ---
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setSuggestions([]);
        setSelectedIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // --- Helper to perform selection (used by mouse and keyboard) ---
  const selectAndNavigate = (value: string) => {
    if (!value) return;
    // prevent suggestion fetch triggered by setting the input programmatically
    skipFetchRef.current = true;
    setUrlInput(value);           // update visible input immediately
    setSuggestions([]);           // close suggestions right away
    setSelectedIndex(-1);
    onNavigate(normalizeInput(value)); // navigate normalized (URL or search)
    // blur input so it doesn't refocus and re-open suggestions
    inputRef.current?.blur?.();
  };

  // --- Submit (Enter key or form submit) ---
  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    let value = urlInput.trim();

    // If a suggestion is highlighted, use it.
    if (selectedIndex >= 0 && selectedIndex < suggestions.length) {
      value = suggestions[selectedIndex];
    } else if (selectedIndex === -1 && suggestions.length > 0) {
      // common browser behavior: Enter picks the first suggestion if none highlighted
      value = suggestions[0];
    }

    if (value) {
      selectAndNavigate(value);
    } else {
      // nothing to navigate to — just close
      setSuggestions([]);
      setSelectedIndex(-1);
    }
  };

  // --- Keyboard navigation ---
const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
  console.log("Key pressed:", e.key, "Selected index before:", selectedIndex); // 👈 log before change

  if (e.key === 'ArrowDown') {
    e.preventDefault();
    if (suggestions.length === 0) return;
    setSelectedIndex(prev => {
      const next = prev + 1 >= suggestions.length ? 0 : prev + 1;
      console.log("ArrowDown -> moving to index:", next); // 👈 log next
      return next;
    });
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    if (suggestions.length === 0) return;
    setSelectedIndex(prev => {
      const next = prev - 1 < 0 ? suggestions.length - 1 : prev - 1;
      console.log("ArrowUp -> moving to index:", next); // 👈 log next
      return next;
    });
  } else if (e.key === 'Enter') {
    e.preventDefault();
    if (selectedIndex >= 0 && suggestions[selectedIndex]) {
      console.log("Enter -> selecting:", suggestions[selectedIndex]); // 👈 log selection
      selectAndNavigate(suggestions[selectedIndex]);
    } else {
      console.log("Enter -> no selection, submitting input"); // 👈 log fallback
      handleSubmit();
    }
  } else if (e.key === 'Escape') {
    console.log("Escape -> clearing suggestions"); // 👈 log clear
    setSuggestions([]);
    setSelectedIndex(-1);
  }
};



  const getSecurityIcon = () => {
    if (!currentUrl) return <Shield className="w-4 h-4 text-muted-foreground" />;
    if (currentUrl.includes('.onion')) return <Shield className={`w-4 h-4 ${torConnected ? 'text-green-500' : 'text-red-500'}`} />;
    if (currentUrl.startsWith('https://')) return <Lock className="w-4 h-4 text-green-500" />;
    return <AlertTriangle className="w-4 h-4 text-orange-500" />;
  };

  return (
    <div className="bg-card border-b border-border relative" ref={containerRef}>
      {/* Tabs */}
      <div className="flex items-center px-2 py-1 space-x-1">
        {tabs.map(tab => (
          <motion.div
            key={tab.id}
            layout
            className={`flex items-center space-x-2 px-3 py-2 rounded-t-lg cursor-pointer min-w-0 max-w-64 group relative ${tab.isActive ? 'bg-background border-b-2 border-primary' : 'bg-muted/50 hover:bg-muted'}`}
            onClick={() => onSwitchTab(tab.id)}
          >
            <span className="truncate text-sm">{tab.title || 'New Tab'}</span>
            {tabs.length > 1 && (
              <Button
                variant="ghost"
                size="sm"
                className="h-4 w-4 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                onClick={e => { e.stopPropagation(); onCloseTab(tab.id); }}
              >
                <X className="h-3 w-3" />
              </Button>
            )}
          </motion.div>
        ))}
        <Button variant="ghost" size="sm" onClick={onAddTab} className="h-8 w-8 p-0 rounded-full">
          <Plus className="h-4 w-4" />
        </Button>
      </div>

      {/* Navigation */}
      <div className="flex items-center px-4 py-2 space-x-2">
        <div className="flex items-center space-x-1">
          <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={goBack} disabled={!activeTab || activeTab.backStack.length === 0}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={goForward} disabled={!activeTab || activeTab.forwardStack.length === 0}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => urlInput && onNavigate(normalizeInput(urlInput))}>
            <motion.div animate={isLoading ? { rotate: 360 } : { rotate: 0 }} transition={{ duration: 1, repeat: isLoading ? Infinity : 0 }}>
              <RotateCcw className="h-4 w-4" />
            </motion.div>
          </Button>
        </div>

        {/* Input */}
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col relative">
          <div className="relative flex-1 flex items-center bg-input-background rounded-lg border border-border">
            <div className="absolute left-3 z-10">{getSecurityIcon()}</div>
            <Input
              type="text"
              ref={inputRef}
              value={urlInput}
              onChange={e => setUrlInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Search or enter address..."
              className="pl-10 pr-10 bg-transparent border-0 focus-visible:ring-0 focus-visible:ring-offset-0"
              aria-autocomplete="list"
              aria-expanded={suggestions.length > 0}
            />
            {isLoading && (
              <div className="absolute right-3 z-10">
                <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}>
                  <Loader2 className="w-4 h-4 text-blue-600" />
                </motion.div>
              </div>
            )}
          </div>

          {/* Suggestions */}
{suggestions.length > 0 && (
  <ul
    role="listbox"
    className="absolute top-full left-0 w-full bg-white 
               border border-black rounded shadow z-[9999] 
               max-h-60 overflow-auto"
  >
    {suggestions.map((s, idx) => (
      <li
  key={`${s}-${idx}`}
  role="option"
  aria-selected={selectedIndex === idx}
  style={
    selectedIndex === idx
      ? { backgroundColor: "#e5e7eb" } // darker gray (Tailwind gray-200)
      : {}
  }
  className="relative flex items-center justify-between p-2 cursor-pointer 
             transition-colors duration-150 hover:bg-gray-100 text-black"
  onMouseEnter={() => setSelectedIndex(idx)}
  onMouseDown={(e) => {
    e.preventDefault();
    selectAndNavigate(s);
  }}
>
  {/* Blue left bar only when active */}
  {selectedIndex === idx && (
    <div className="absolute left-0 top-0 bottom-0 w-1 bg-blue-500 rounded-r" />
  )}

  {/* Suggestion text */}
  <span className="ml-3 truncate">{s}</span>

  {/* Cross only visible on active suggestion */}
  {selectedIndex === idx && (
    <button
      className="text-gray-400 hover:text-gray-600 px-2"
      onClick={(e) => {
        e.stopPropagation();
        setSuggestions(prev => prev.filter((_, i) => i !== idx)); // remove this suggestion
      }}
    >
      ✕
    </button>
  )}
</li>

    ))}
  </ul>
)}

        </form>

        {/* Tor Status */}
        <div className="flex items-center space-x-2">
          <div className={`flex items-center space-x-1 px-2 py-1 rounded text-xs ${torConnected ? 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300' : 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300'}`}>
            <div className={`w-2 h-2 rounded-full ${torConnected ? 'bg-green-500' : 'bg-red-500'}`} />
            <span>Tor {torConnected ? 'Connected' : 'Disconnected'}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
