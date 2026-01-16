import React from 'react';
import { Shield, Lock } from 'lucide-react';

export function Footer() {
  return (
    <footer className="bg-card border-t border-border px-4 py-2">
      <div className="flex items-center justify-center space-x-4 text-xs text-muted-foreground">
        <div className="flex items-center space-x-1">
          <Lock className="w-3 h-3" />
          <span>Privacy Protected</span>
        </div>
        
        <span>•</span>
        
        <div className="flex items-center space-x-1">
          <Shield className="w-3 h-3" />
          <span>Powered by ML + Tor</span>
        </div>
      </div>
    </footer>
  );
}