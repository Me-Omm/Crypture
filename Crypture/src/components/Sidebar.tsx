import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Shield, AlertTriangle, Clock, Ban, CheckCircle, XCircle, Globe, Lock, HelpCircle } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';

interface MLResult {
  safe: boolean;
  confidence: number;
  flaggedKeywords: string[];
  final_decision?: string; // Added for UNKNOWN support
  reason?: string; // Added for "Failed to fetch or parse"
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

interface SidebarProps {
  torConnected: boolean;
  isOnionSite: boolean;
  mlResult: MLResult | null;
  history: HistoryItem[];
  blockedSites: BlockedSite[];
  onNavigate: (url: string) => void;
}

export function Sidebar({
  torConnected,
  isOnionSite,
  mlResult,
  history,
  blockedSites,
  onNavigate
}: SidebarProps) {
  const formatTime = (timestamp: Date) => {
    const now = new Date();
    const diff = now.getTime() - timestamp.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) return `${days}d ago`;
    if (hours > 0) return `${hours}h ago`;
    if (minutes > 0) return `${minutes}m ago`;
    return 'Just now';
  };

  return (
    <div className="w-80 bg-card border-l border-border flex flex-col">
      <div className="flex-1 p-4 overflow-y-auto">
        <div className="space-y-4">
          {/* Tor Connection Status */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center space-x-2 text-base">
                <Shield className="w-4 h-4" />
                <span>Tor Connection</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center space-x-3">
                <div className={`w-3 h-3 rounded-full ${torConnected ? 'bg-green-500' : 'bg-red-500'}`} />
                <div>
                  <p className={`text-sm font-medium ${torConnected ? 'text-green-600' : 'text-red-600'}`}>
                    {torConnected ? 'Connected' : 'Disconnected'}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {torConnected ? 'Traffic routed through Tor network' : 'Connection failed'}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* ML Classifier Results (only for .onion sites) */}
          <AnimatePresence>
            {isOnionSite && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.3 }}
              >
                {/* 🟡 Updated Card: Highlight UNKNOWN state */}
                <Card
                  className={
                    mlResult &&
                    (mlResult.final_decision === 'UNKNOWN' ||
                      mlResult.reason === 'Failed to fetch or parse' ||
                      mlResult.confidence === 0)
                      ? 'border-yellow-400'
                      : ''
                  }
                >
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center space-x-2 text-base">
                      <Shield className="w-4 h-4" />
                      <span>Classifier</span>
                    </CardTitle>
                  </CardHeader>

                  <CardContent>
                    {mlResult ? (
                      <div className="space-y-3">
                         {(mlResult.confidence === 0 ||
  mlResult.final_decision === "UNKNOWN" ||
  mlResult.reason === "Failed to fetch or parse") ? (
  <div className="flex items-center space-x-2 p-1 rounded-md border shadow-sm">
    <AlertTriangle
      className="w-4 h-4"
      style={{ color: "#EAB308" }} // 🟡 strong yellow icon
    />
    <span
      className="font-medium text-sm"
      style={{ color: "#CA8A04" }} // 🟡 darker yellow text
    >
      Unknown / Unclassified
    </span>
  </div>
                        ) : (
                          // ✅ Normal Safe / Unsafe States
                          <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-2">
                              {mlResult.safe ? (
                                <CheckCircle className="w-4 h-4 text-green-500" />
                              ) : (
                                <XCircle className="w-4 h-4 text-red-500" />
                              )}
                              <span
                                className={`font-medium text-sm ${
                                  mlResult.safe ? 'text-green-600' : 'text-red-600'
                                }`}
                              >
                                {mlResult.safe ? 'Safe' : 'Unsafe'}
                              </span>
                            </div>
                            <Badge variant={mlResult.safe ? 'default' : 'destructive'}>
                              {mlResult.confidence}% confident
                            </Badge>
                          </div>
                        )}

                        {/* 🚫 Flagged Keywords */}
                        {!mlResult.safe &&
                          mlResult.flaggedKeywords &&
                          mlResult.flaggedKeywords.length > 0 && (
                            <div>
                              <p className="text-xs text-muted-foreground mb-2">Flagged Keywords:</p>
                              <div className="flex flex-wrap gap-1">
                                {mlResult.flaggedKeywords.map((keyword, index) => (
                                  <Badge key={index} variant="destructive" className="text-xs">
                                    {keyword}
                                  </Badge>
                                ))}
                              </div>
                            </div>
                          )}
                      </div>
                    ) : (
                      <div className="flex items-center space-x-2 text-muted-foreground text-sm">
                        <motion.div
                          animate={{ rotate: 360 }}
                          transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                        >
                          <Shield className="w-4 h-4" />
                        </motion.div>
                        <span>Analyzing...</span>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Browsing History */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center space-x-2 text-base">
                <Clock className="w-4 h-4" />
                <span>History</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {history.length > 0 ? (
                  history.slice(0, 5).map((item, index) => (
                    <motion.div
                      key={index}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className="flex items-center space-x-2 p-2 rounded hover:bg-muted cursor-pointer group"
                      onClick={() => onNavigate(item.url)}
                    >
                      <div className="w-4 h-4 flex-shrink-0">
                        {item.url.includes('.onion') ? (
                          <Lock className="w-3 h-3 text-purple-500" />
                        ) : (
                          <Globe className="w-3 h-3 text-blue-500" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium truncate group-hover:text-primary">
                          {item.title}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">{item.url}</p>
                      </div>
                      <span className="text-xs text-muted-foreground flex-shrink-0">
                        {formatTime(item.timestamp)}
                      </span>
                    </motion.div>
                  ))
                ) : (
                  <p className="text-xs text-muted-foreground text-center py-4">
                    No browsing history yet
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

 {/* Blocked Sites */}
{blockedSites.length > 0 && (
  <Card>
    <CardHeader className="pb-3">
      <CardTitle className="flex items-center space-x-2 text-base">
        <Ban className="w-4 h-4" />
        <span>Blocked Sites</span>
      </CardTitle>
      <CardDescription>Sites blocked by classifier</CardDescription>
    </CardHeader>

    <CardContent>
      <div className="space-y-2">
        {/* 🟡 Filter out UNKNOWN / Failed / 0-confidence before displaying */}
        {blockedSites
          .filter(
            (site) =>
              site.final_decision !== "UNKNOWN" &&
              site.reason !== "Failed to fetch or parse" &&
              site.confidence !== 0
          )
          .slice(0, 5)
          .map((site, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.05 }}
              className="p-2 bg-red-50 rounded border-l-2 border-red-300 shadow-sm"
            >
              <div className="flex items-start space-x-2">
                <AlertTriangle className="w-3 h-3 text-red-500 mt-0.5 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-red-700 truncate">
                    {site.url}
                  </p>
                  <p className="text-xs text-red-600">{site.reason}</p>
                  <p className="text-xs text-red-500 mt-1">
                    {formatTime(site.timestamp)}
                  </p>
                </div>
              </div>
            </motion.div>
          ))}

        {/* 🟢 If nothing after filtering, show fallback */}
        {blockedSites.filter(
          (site) =>
            site.final_decision !== "UNKNOWN" &&
            site.reason !== "Failed to fetch or parse" &&
            site.confidence !== 0
        ).length === 0 && (
          <p className="text-xs text-muted-foreground text-center py-2">
            No illegal sites detected yet
          </p>
        )}
      </div>
    </CardContent>
  </Card>
)}
        </div>
      </div>
    </div>
  );
}
