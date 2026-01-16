import React, { useEffect, useRef } from "react";
import { motion } from "motion/react";
import { Shield, AlertTriangle, Loader2, Lock } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";

interface MLResult {
  safe: boolean;
  confidence: number;
  flaggedKeywords: string[];
  reason?: string; // existing
  final_decision?: string; // ✅ added for proper UNKNOWN detection
}

interface MainContentProps {
  currentUrl: string;
  isLoading: boolean;
  isOnionSite: boolean;
  isBlockedSite?: boolean;
  mlResult: MLResult | null;
  setCurrentUrl: (url: string) => void;
}

export function MainContent({
  currentUrl,
  isLoading,
  isOnionSite,
  isBlockedSite,
  mlResult,
  setCurrentUrl
}: MainContentProps) {

  const webviewRef = useRef<Electron.WebviewTag | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      const webview = document.getElementById("mainWebview") as Electron.WebviewTag | null;
      if (!webview) return;

      const handleUrlChange = () => {
        const newUrl = webview.getURL();
        if (newUrl && newUrl !== currentUrl && !newUrl.startsWith("about:blank")) {
          setTimeout(() => setCurrentUrl(newUrl), 200);
        }
      };

      const handleStartNavigation = (event: any) => {
        if (event.url && event.isMainFrame && event.url !== currentUrl) {
          setTimeout(() => setCurrentUrl(event.url), 200);
          if (event.url.includes(".onion")) {
            window.electron?.ipcRenderer?.invoke("load-onion-site", event.url);
          }
        }
      };

      const handleFinishLoad = () => {
        const loadedUrl = webview.getURL();
        if (loadedUrl && loadedUrl.includes(".onion")) {
          setTimeout(() => {
            window.electron?.ipcRenderer?.send("reclassify-onion-url", loadedUrl);
          }, 2500);
        }
      };

      webview.addEventListener("did-navigate", handleUrlChange);
      webview.addEventListener("did-navigate-in-page", handleUrlChange);
      webview.addEventListener("page-title-updated", handleUrlChange);
      webview.addEventListener("did-frame-navigate", handleUrlChange);
      webview.addEventListener("did-start-navigation", handleStartNavigation);
      webview.addEventListener("did-finish-load", handleFinishLoad);

      return () => {
        webview.removeEventListener("did-navigate", handleUrlChange);
        webview.removeEventListener("did-navigate-in-page", handleUrlChange);
        webview.removeEventListener("page-title-updated", handleUrlChange);
        webview.removeEventListener("did-frame-navigate", handleUrlChange);
        webview.removeEventListener("did-start-navigation", handleStartNavigation);
        webview.removeEventListener("did-finish-load", handleFinishLoad);
      };
    }, 600);

    return () => clearTimeout(timer);
  }, [currentUrl, setCurrentUrl]);

  // --- New Tab UI ---
  if (!currentUrl || currentUrl === "tor://newtab") {
    return (
      <div className="flex-1 bg-background">
        <div className="h-full flex items-center justify-center">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center space-y-4 max-w-md">
            <div className="w-20 h-20 mx-auto bg-primary/10 rounded-full flex items-center justify-center">
              <Shield className="w-10 h-10 text-primary" />
            </div>
            <h2 className="text-xl font-medium">Secure Tor Browser</h2>
            <p className="text-muted-foreground">
              Navigate securely through the Tor network. Your privacy is protected with NLP-powered threat detection.
            </p>
          </motion.div>
        </div>
      </div>
    );
  }

  // --- Loading UI ---
  if (isLoading) {
    return (
      <div className="flex-1 bg-background">
        <div className="h-full flex items-center justify-center">
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="text-center space-y-4 w-full max-w-xs sm:max-w-md">
            <Card className="w-80 mx-auto">
              <CardHeader className="text-center">
                <div className="w-16 h-16 mx-auto bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center mb-2">
                  <motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: "linear" }}>
                    <Loader2 className="w-8 h-8 text-blue-600" />
                  </motion.div>
                </div>
                <CardTitle>{isOnionSite ? "Scanning with Classifier..." : "Connecting to website..."}</CardTitle>
                <CardDescription>
                  {isOnionSite ? "Analyzing site safety and checking for threats" : "Loading website content, please wait..."}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {isOnionSite ? (
                    <>
                      <div className="flex justify-between text-sm"><span>Connecting to Tor</span><span className="text-green-600">✔</span></div>
                      <div className="flex justify-between text-sm"><span>Loading Page</span><motion.span animate={{ opacity: [0.5, 1, 0.5] }} transition={{ duration: 1.5, repeat: Infinity }}>...</motion.span></div>
                      <div className="flex justify-between text-sm"><span>Analysis</span><motion.span animate={{ opacity: [0.5, 1, 0.5] }} transition={{ duration: 1.5, repeat: Infinity }}>...</motion.span></div>
                    </>
                  ) : (
                    <>
                      <div className="flex justify-between text-sm"><span>Connecting to website</span><motion.span animate={{ opacity: [0.5, 1, 0.5] }} transition={{ duration: 1.5, repeat: Infinity }}>...</motion.span></div>
                      <div className="flex justify-between text-sm"><span>Loading Page</span><motion.span animate={{ opacity: [0.5, 1, 0.5] }} transition={{ duration: 1.5, repeat: Infinity }}>...</motion.span></div>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>
    );
  }

// --- ⚠️ UNKNOWN / FAILED-TO-FETCH (yellow card) ---
if (
  isOnionSite &&
  mlResult &&
  (
    mlResult.final_decision === "UNKNOWN" ||
    mlResult.reason === "Failed to fetch or parse" ||
    mlResult.confidence === 0
  )
) {
  return (
    <div className="flex-1 bg-background">
      <div className="h-full flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-md"
        >
          {/* 🟡 Strong yellow border and visible color */}
          <Card
            className="shadow-lg"
            style={{
              border: "3px solid #FFD700",      // 🔥 Strong yellow border
              backgroundColor: "#FFFBEA",       // Light yellow background
              borderRadius: "12px",
            }}
          >
            <CardHeader className="text-center">
              <div
                className="w-16 h-16 mx-auto rounded-full flex items-center justify-center mb-2"
                style={{ backgroundColor: "#FFF2B2" }} // soft yellow background
              >
                <AlertTriangle
                  className="w-8 h-8"
                  style={{ color: "#FFD700" }} // 🔥 Bright yellow icon
                />
              </div>
              <CardTitle
                style={{ color: "#CA8A04", fontWeight: "600" }}
              >
                Site Unavailable or Cannot Be Scanned
              </CardTitle>
              <CardDescription style={{ color: "#444" }}>
                This .onion site could not be reached or fetched from the Tor network.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
              <div
                className="p-3 rounded-lg"
                style={{
                  backgroundColor: "#FFF8C5",
                  border: "1px solid #FDE047",
                }}
              >
                <p className="text-sm break-words overflow-hidden text-gray-900">
                  <strong>URL:</strong> {currentUrl}
                </p>
                <p className="text-sm mt-1 break-words text-gray-900">
                  <strong>Reason:</strong>{" "}
                  {mlResult.reason || "Unknown / No response"}
                </p>
              </div>

              {/* ✅ Buttons with visible yellow styling */}
              <div className="flex space-x-2">
                <Button
                  style={{
                    flex: 1,
                    backgroundColor: "#FACC15",
                    color: "black",
                    fontWeight: 500,
                    border: "2px solid #EAB308",
                  }}
                  onClick={() => setCurrentUrl("")}
                >
                  Go Back
                </Button>
                <Button
                  style={{
                    flex: 1,
                    border: "2px solid #FACC15",
                    color: "#CA8A04",
                    fontWeight: 500,
                    backgroundColor: "#FFF9C4",
                  }}
                  variant="outline"
                  onClick={() => window.location.reload()}
                >
                  Retry
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}


  // --- Blocked site UI ---
  if (isOnionSite && mlResult && !mlResult.safe) {
    return (
      <div className="flex-1 bg-background">
        <div className="h-full flex items-center justify-center p-4">
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="w-full max-w-md">
            <Card className="border-destructive">
              <CardHeader className="text-center">
                <div className="w-16 h-16 mx-auto bg-red-100 dark:bg-red-900 rounded-full flex items-center justify-center mb-2">
                  <AlertTriangle className="w-8 h-8 text-red-600" />
                </div>
                <CardTitle className="text-red-600">Site Blocked</CardTitle>
                <CardDescription>This site has been blocked by our classifier for your safety.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="bg-red-50 dark:bg-red-950 p-3 rounded-lg">
                  <p className="text-sm break-words overflow-hidden"><strong>URL:</strong> {currentUrl}</p>
                  {mlResult.flaggedKeywords.length > 0 && (
                    <p className="text-sm mt-1 break-words">
                      <strong>Threats detected:</strong> {mlResult.flaggedKeywords.join(", ")}
                    </p>
                  )}
                </div>
                <div className="flex space-x-2">
                  <Button variant="default" className="flex-1" onClick={() => setCurrentUrl("")}>Go Back</Button>
                  <Button variant="outline" className="flex-1">Report False Positive</Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>
    );
  }

  // --- Safe site UI (Normal or Onion) ---
  return (
    <div className="flex-1 bg-background">
      <div className="h-full p-4">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="h-full bg-white dark:bg-gray-900 rounded-lg border border-border shadow-sm p-6 overflow-hidden">
          <div className="space-y-4 h-full flex flex-col">
            <div className="flex items-center space-x-2 text-sm text-muted-foreground">
              <Lock className="w-4 h-4" />
              <span>Secure Connection {isOnionSite ? "via Tor" : ""}</span>
              {isOnionSite && mlResult?.safe && (
                <>
                  <span>•</span>
                  <Shield className="w-4 h-4 text-green-600" />
                  <span className="text-green-600">Verified Safe</span>
                </>
              )}
            </div>

            <h1 className="text-2xl font-medium">{isOnionSite ? "Hidden Service" : "Website Viewer"}</h1>

            <webview
              id="mainWebview"
              ref={webviewRef}
              src={currentUrl}
              style={{
                flexGrow: 1,
                width: "100%",
                height: "70vh",
                border: "none",
                borderRadius: "8px",
              }}
              partition={currentUrl.includes(".onion") ? "persist:tor" : "persist:default"}
              allowpopups="true"
            />
          </div>
        </motion.div>
      </div>
    </div>
  );
}
