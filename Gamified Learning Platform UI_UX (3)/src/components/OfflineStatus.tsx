import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Progress } from "./ui/progress";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { 
  Wifi, 
  WifiOff, 
  Download, 
  HardDrive, 
  Clock, 
  BookOpen,
  Languages,
  RefreshCw,
  CheckCircle,
  AlertCircle,
  Database
} from "lucide-react";
import { motion } from "motion/react";
import { offlineDataManager } from "../utils/offlineDataManager";
import { useOfflineDetection } from "./OfflineDetector";

interface OfflineStatusProps {
  className?: string;
  showDetails?: boolean;
}

export function OfflineStatus({ className = "", showDetails = true }: OfflineStatusProps) {
  const { isOnline, connectionType } = useOfflineDetection();
  const [storageInfo, setStorageInfo] = useState<any>(null);
  const [offlineStatus, setOfflineStatus] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  const updateStatus = async () => {
    try {
      setIsLoading(true);
      const [usage, status] = await Promise.all([
        navigator.storage?.estimate() || Promise.resolve({ usage: 0, quota: 0 }),
        offlineDataManager.getOfflineStatus()
      ]);
      
      setStorageInfo(usage);
      setOfflineStatus(status);
      setLastUpdated(new Date());
    } catch (error) {
      console.error('Failed to get offline status:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    updateStatus();
    
    // Update every 30 seconds
    const interval = setInterval(updateStatus, 30000);
    
    return () => clearInterval(interval);
  }, []);

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getStoragePercentage = () => {
    if (!storageInfo?.quota) return 0;
    return Math.round((storageInfo.usage / storageInfo.quota) * 100);
  };

  const getConnectionQuality = () => {
    if (!isOnline) return { color: 'red', label: 'Offline' };
    
    switch (connectionType) {
      case 'slow-2g':
      case '2g':
        return { color: 'orange', label: 'Slow' };
      case '3g':
        return { color: 'yellow', label: 'Moderate' };
      case '4g':
      case '5g':
        return { color: 'green', label: 'Fast' };
      default:
        return { color: 'blue', label: 'Good' };
    }
  };

  const connection = getConnectionQuality();

  if (!showDetails) {
    return (
      <div className={`flex items-center gap-2 ${className}`}>
        <Badge 
          className={`${
            isOnline 
              ? 'bg-green-100 text-green-800 border-green-200' 
              : 'bg-red-100 text-red-800 border-red-200'
          }`}
        >
          {isOnline ? (
            <>
              <Wifi className="h-3 w-3 mr-1" />
              Online
            </>
          ) : (
            <>
              <WifiOff className="h-3 w-3 mr-1" />
              Offline
            </>
          )}
        </Badge>
        {offlineStatus?.ready && (
          <Badge className="bg-blue-100 text-blue-800 border-blue-200">
            <Database className="h-3 w-3 mr-1" />
            Offline Ready
          </Badge>
        )}
      </div>
    );
  }

  return (
    <Card className={className}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            {isOnline ? (
              <Wifi className="h-5 w-5 text-green-600" />
            ) : (
              <WifiOff className="h-5 w-5 text-red-600" />
            )}
            Connection Status
          </CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={updateStatus}
            disabled={isLoading}
            className="h-8 w-8 p-0"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Connection Status */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Network</span>
            <Badge 
              className={`bg-${connection.color}-100 text-${connection.color}-800 border-${connection.color}-200`}
            >
              {connection.label}
            </Badge>
          </div>
          {connectionType !== 'unknown' && (
            <p className="text-xs text-muted-foreground">
              Connection type: {connectionType}
            </p>
          )}
        </div>

        {/* Offline Readiness */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Offline Readiness</span>
            {offlineStatus?.ready ? (
              <Badge className="bg-green-100 text-green-800 border-green-200">
                <CheckCircle className="h-3 w-3 mr-1" />
                Ready
              </Badge>
            ) : (
              <Badge className="bg-orange-100 text-orange-800 border-orange-200">
                <AlertCircle className="h-3 w-3 mr-1" />
                Preparing
              </Badge>
            )}
          </div>
          
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-1">
                <BookOpen className="h-3 w-3" />
                Quiz Content
              </div>
              {offlineStatus?.essentialContent ? (
                <CheckCircle className="h-3 w-3 text-green-600" />
              ) : (
                <AlertCircle className="h-3 w-3 text-orange-600" />
              )}
            </div>
            
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-1">
                <Languages className="h-3 w-3" />
                Translations
              </div>
              {offlineStatus?.translations ? (
                <CheckCircle className="h-3 w-3 text-green-600" />
              ) : (
                <AlertCircle className="h-3 w-3 text-orange-600" />
              )}
            </div>
          </div>
        </div>

        {/* Storage Usage */}
        {storageInfo && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1">
                <HardDrive className="h-4 w-4" />
                <span className="text-sm font-medium">Storage</span>
              </div>
              <span className="text-xs text-muted-foreground">
                {formatBytes(storageInfo.usage)} / {formatBytes(storageInfo.quota)}
              </span>
            </div>
            
            <Progress 
              value={getStoragePercentage()} 
              className="h-2"
            />
            
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>{getStoragePercentage()}% used</span>
              <span>1GB limit optimized</span>
            </div>
          </div>
        )}

        {/* Storage Breakdown */}
        {offlineStatus && (
          <div className="space-y-2">
            <span className="text-sm font-medium">Offline Content</span>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="flex justify-between">
                <span>Quizzes:</span>
                <span>{formatBytes(offlineStatus.storageUsed)}</span>
              </div>
              <div className="flex justify-between">
                <span>Available:</span>
                <span>{formatBytes(offlineStatus.storageAvailable)}</span>
              </div>
            </div>
          </div>
        )}

        {/* Last Updated */}
        <div className="flex items-center justify-between text-xs text-muted-foreground border-t pt-2">
          <div className="flex items-center gap-1">
            <Clock className="h-3 w-3" />
            Last updated
          </div>
          <span>{lastUpdated.toLocaleTimeString()}</span>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2 pt-2">
          {!offlineStatus?.ready && isOnline && (
            <Button
              size="sm"
              className="flex-1"
              onClick={async () => {
                try {
                  const subjects = ["math", "science", "english"];
                  const languages = ["en", "hi"];
                  await offlineDataManager.preloadEssentialContent(subjects, languages);
                  updateStatus();
                } catch (error) {
                  console.error('Failed to preload content:', error);
                }
              }}
            >
              <Download className="h-3 w-3 mr-1" />
              Download for Offline
            </Button>
          )}
          
          {!isOnline && (
            <Button
              variant="outline"
              size="sm"
              className="flex-1"
              onClick={() => window.location.reload()}
            >
              <RefreshCw className="h-3 w-3 mr-1" />
              Retry Connection
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// Compact version for header
export function OfflineStatusCompact() {
  const { isOnline } = useOfflineDetection();
  const [offlineReady, setOfflineReady] = useState(false);

  useEffect(() => {
    const checkOfflineStatus = async () => {
      try {
        const status = await offlineDataManager.getOfflineStatus();
        setOfflineReady(status.ready);
      } catch (error) {
        console.error('Failed to check offline status:', error);
      }
    };

    checkOfflineStatus();
    const interval = setInterval(checkOfflineStatus, 30000);
    
    return () => clearInterval(interval);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className="flex items-center gap-2"
    >
      <Badge 
        className={`${
          isOnline 
            ? 'bg-green-100 text-green-800 border-green-200' 
            : 'bg-red-100 text-red-800 border-red-200'
        }`}
      >
        {isOnline ? (
          <>
            <Wifi className="h-3 w-3 mr-1" />
            Online
          </>
        ) : (
          <>
            <WifiOff className="h-3 w-3 mr-1" />
            Offline
          </>
        )}
      </Badge>
      
      {offlineReady && (
        <Badge className="bg-blue-100 text-blue-800 border-blue-200">
          <Database className="h-3 w-3 mr-1" />
          Offline Ready
        </Badge>
      )}
    </motion.div>
  );
}