import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Progress } from "./ui/progress";
import { Badge } from "./ui/badge";
import { Alert, AlertDescription } from "./ui/alert";
import { 
  HardDrive, 
  Wifi, 
  WifiOff, 
  AlertTriangle, 
  CheckCircle,
  TrendingUp,
  Clock
} from "lucide-react";

interface DataUsage {
  totalUsed: number;
  sessionUsed: number;
  limit: number;
  breakdown: {
    content: number;
    sync: number;
    media: number;
    other: number;
  };
  lastReset: number;
}

interface DataUsageTrackerProps {
  className?: string;
}

export function DataUsageTracker({ className }: DataUsageTrackerProps) {
  const [dataUsage, setDataUsage] = useState<DataUsage>({
    totalUsed: 0,
    sessionUsed: 0,
    limit: 1024 * 1024 * 1024, // 1GB
    breakdown: {
      content: 0,
      sync: 0,
      media: 0,
      other: 0
    },
    lastReset: Date.now()
  });
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [storageEstimate, setStorageEstimate] = useState<any>(null);

  useEffect(() => {
    loadDataUsage();
    checkStorageEstimate();

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Update usage every 30 seconds
    const interval = setInterval(checkStorageEstimate, 30000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(interval);
    };
  }, []);

  const loadDataUsage = () => {
    const saved = localStorage.getItem('eduspark-data-usage');
    if (saved) {
      try {
        const usage = JSON.parse(saved);
        setDataUsage(usage);
      } catch (error) {
        console.error('Failed to load data usage:', error);
      }
    }
  };

  const saveDataUsage = (usage: DataUsage) => {
    localStorage.setItem('eduspark-data-usage', JSON.stringify(usage));
    setDataUsage(usage);
  };

  const checkStorageEstimate = async () => {
    try {
      if ('storage' in navigator && 'estimate' in navigator.storage) {
        const estimate = await navigator.storage.estimate();
        setStorageEstimate(estimate);
        
        // Update our tracking based on actual storage usage
        const currentUsage = estimate.usage || 0;
        setDataUsage(prev => ({
          ...prev,
          totalUsed: currentUsage
        }));
      }
    } catch (error) {
      console.error('Failed to check storage estimate:', error);
    }
  };

  const trackDataUsage = (category: keyof DataUsage['breakdown'], bytes: number) => {
    const newUsage = {
      ...dataUsage,
      sessionUsed: dataUsage.sessionUsed + bytes,
      breakdown: {
        ...dataUsage.breakdown,
        [category]: dataUsage.breakdown[category] + bytes
      }
    };
    saveDataUsage(newUsage);
  };

  const resetSessionUsage = () => {
    const newUsage = {
      ...dataUsage,
      sessionUsed: 0,
      lastReset: Date.now()
    };
    saveDataUsage(newUsage);
  };

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const getUsagePercentage = (): number => {
    return (dataUsage.totalUsed / dataUsage.limit) * 100;
  };

  const getUsageColor = (): string => {
    const percentage = getUsagePercentage();
    if (percentage < 50) return "text-green-600";
    if (percentage < 80) return "text-yellow-600";
    return "text-red-600";
  };

  const getProgressColor = (): string => {
    const percentage = getUsagePercentage();
    if (percentage < 50) return "bg-green-500";
    if (percentage < 80) return "bg-yellow-500";
    return "bg-red-500";
  };

  const isNearLimit = (): boolean => {
    return getUsagePercentage() > 85;
  };

  const getDaysUntilReset = (): number => {
    const now = new Date();
    const lastReset = new Date(dataUsage.lastReset);
    const nextMonth = new Date(lastReset.getFullYear(), lastReset.getMonth() + 1, 1);
    const diffTime = nextMonth.getTime() - now.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  };

  return (
    <Card className={className}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <HardDrive className="w-5 h-5" />
              Data Usage (1GB Limit)
            </CardTitle>
            <CardDescription>
              Monitor your data usage for optimal offline learning
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={isOnline ? "default" : "destructive"} className="gap-1">
              {isOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
              {isOnline ? "Online" : "Offline"}
            </Badge>
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {/* Main Usage Display */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-sm font-medium">Storage Used</span>
            <span className={`text-sm font-medium ${getUsageColor()}`}>
              {formatBytes(dataUsage.totalUsed)} / 1GB
            </span>
          </div>
          <Progress 
            value={getUsagePercentage()} 
            className="h-2"
          />
          <div className="flex justify-between text-xs text-gray-500">
            <span>{getUsagePercentage().toFixed(1)}% used</span>
            <span>{formatBytes(dataUsage.limit - dataUsage.totalUsed)} remaining</span>
          </div>
        </div>

        {/* Usage Breakdown */}
        <div className="grid grid-cols-2 gap-3">
          <div className="text-center p-2 bg-blue-50 rounded-lg">
            <div className="text-sm font-medium text-blue-700">
              {formatBytes(dataUsage.breakdown.content)}
            </div>
            <div className="text-xs text-blue-600">Quiz Content</div>
          </div>
          <div className="text-center p-2 bg-green-50 rounded-lg">
            <div className="text-sm font-medium text-green-700">
              {formatBytes(dataUsage.breakdown.sync)}
            </div>
            <div className="text-xs text-green-600">Sync Data</div>
          </div>
          <div className="text-center p-2 bg-purple-50 rounded-lg">
            <div className="text-sm font-medium text-purple-700">
              {formatBytes(dataUsage.breakdown.media)}
            </div>
            <div className="text-xs text-purple-600">Media Files</div>
          </div>
          <div className="text-center p-2 bg-gray-50 rounded-lg">
            <div className="text-sm font-medium text-gray-700">
              {formatBytes(dataUsage.breakdown.other)}
            </div>
            <div className="text-xs text-gray-600">Other</div>
          </div>
        </div>

        {/* Session Usage */}
        <div className="flex items-center justify-between text-sm">
          <div className="flex items-center gap-1">
            <TrendingUp className="w-4 h-4 text-blue-500" />
            <span>This Session:</span>
          </div>
          <span className="font-medium">{formatBytes(dataUsage.sessionUsed)}</span>
        </div>

        {/* Storage Estimate Info */}
        {storageEstimate && (
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-1">
              <Clock className="w-4 h-4 text-gray-500" />
              <span>Available Space:</span>
            </div>
            <span className="font-medium">
              {formatBytes((storageEstimate.quota || 0) - (storageEstimate.usage || 0))}
            </span>
          </div>
        )}

        {/* Warnings and Tips */}
        {isNearLimit() && (
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              You're using {getUsagePercentage().toFixed(1)}% of your data limit. 
              Consider clearing old content or downloading only essential quizzes.
            </AlertDescription>
          </Alert>
        )}

        {!isOnline && (
          <Alert>
            <WifiOff className="h-4 w-4" />
            <AlertDescription>
              You're offline. Your progress is being saved locally and will sync when you reconnect.
            </AlertDescription>
          </Alert>
        )}

        {/* Data Saving Tips */}
        <div className="bg-blue-50 p-3 rounded-lg">
          <h4 className="text-sm font-medium text-blue-800 mb-2">💡 Data Saving Tips</h4>
          <ul className="text-xs text-blue-700 space-y-1">
            <li>• Download content when you have WiFi</li>
            <li>• Use offline mode to save mobile data</li>
            <li>• Clear old quiz results regularly</li>
            <li>• Sync progress only when needed</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );

  // Expose tracking function globally for other components to use
  (window as any).trackDataUsage = trackDataUsage;
}