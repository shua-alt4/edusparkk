import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { Progress } from "./ui/progress";
import { Badge } from "./ui/badge";
import { Alert, AlertDescription } from "./ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import { 
  Download, 
  HardDrive, 
  Wifi, 
  WifiOff, 
  CheckCircle, 
  AlertTriangle, 
  Trash2,
  RefreshCw,
  Database,
  Settings,
  BarChart3,
  ArrowLeft
} from "lucide-react";
import { offlineDataManager, DataUsage } from "../utils/offlineDataManager";
import { OfflineStatus } from "./OfflineStatus";
import { OfflineContentPreloader } from "./OfflineContentPreloader";
import { DataUsageTracker } from "./DataUsageTracker";

interface OfflineManagerProps {
  onBack: () => void;
}

export function OfflineManager({ onBack }: OfflineManagerProps) {
  const [dataUsage, setDataUsage] = useState<DataUsage | null>(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isLoading, setIsLoading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [offlineStatus, setOfflineStatus] = useState<any>(null);
  const [preloadingContent, setPreloadingContent] = useState(false);
  const [showPreloader, setShowPreloader] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");

  useEffect(() => {
    loadDataUsage();
    checkOfflineStatus();

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const loadDataUsage = async () => {
    try {
      const usage = await offlineDataManager.getDataUsage();
      setDataUsage(usage);
    } catch (error) {
      console.error('Failed to load data usage:', error);
    }
  };

  const checkOfflineStatus = async () => {
    try {
      const status = await offlineDataManager.getOfflineStatus();
      setOfflineStatus(status);
    } catch (error) {
      console.error('Failed to check offline status:', error);
    }
  };

  const preloadEssentialContent = async () => {
    setPreloadingContent(true);
    setDownloadProgress(0);

    try {
      // Get user preferences or use defaults
      const savedLanguage = localStorage.getItem("eduspark-language") || "en";
      const subjects = ["math", "science", "english", "geography", "history"];
      const languages = [savedLanguage, "en"]; // Always include English as fallback

      // Simulate progress
      const progressInterval = setInterval(() => {
        setDownloadProgress(prev => Math.min(prev + 10, 90));
      }, 500);

      await offlineDataManager.preloadEssentialContent(subjects, languages);

      clearInterval(progressInterval);
      setDownloadProgress(100);

      // Reload usage and status
      await loadDataUsage();
      await checkOfflineStatus();

      setTimeout(() => {
        setPreloadingContent(false);
        setDownloadProgress(0);
      }, 1000);

    } catch (error) {
      console.error('Failed to preload content:', error);
      setPreloadingContent(false);
      setDownloadProgress(0);
    }
  };

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getStoragePercentage = (): number => {
    if (!dataUsage) return 0;
    return (dataUsage.used / (1024 * 1024 * 1024)) * 100; // Convert to percentage of 1GB
  };

  const getStorageColor = (): string => {
    const percentage = getStoragePercentage();
    if (percentage < 50) return "bg-green-500";
    if (percentage < 80) return "bg-yellow-500";
    return "bg-red-500";
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <div className="flex items-center gap-3">
              <Button variant="outline" size="sm" onClick={onBack}>
                <ArrowLeft className="w-4 h-4 mr-1" />
                Back
              </Button>
              <div>
                <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                  Offline Manager
                </h1>
                <p className="text-gray-600 mt-1">Manage your offline learning content and storage</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={isOnline ? "default" : "destructive"} className="gap-1">
              {isOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
              {isOnline ? "Online" : "Offline"}
            </Badge>
          </div>
        </div>
        
        {/* Enhanced Tabs Interface */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="overview" className="flex items-center gap-2">
              <Database className="w-4 h-4" />
              Overview
            </TabsTrigger>
            <TabsTrigger value="download" className="flex items-center gap-2">
              <Download className="w-4 h-4" />
              Download
            </TabsTrigger>
            <TabsTrigger value="storage" className="flex items-center gap-2">
              <HardDrive className="w-4 h-4" />
              Storage
            </TabsTrigger>
            <TabsTrigger value="settings" className="flex items-center gap-2">
              <Settings className="w-4 h-4" />
              Settings
            </TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <OfflineStatus showDetails={true} />
              <DataUsageTracker />
            </div>
            
            {/* Quick Actions */}
            <Card>
              <CardHeader>
                <CardTitle>Quick Actions</CardTitle>
                <CardDescription>Common offline management tasks</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-3">
                  <Button 
                    onClick={() => setShowPreloader(true)}
                    disabled={!isOnline}
                    className="flex items-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    Download Content
                  </Button>
                  
                  <Button 
                    variant="outline"
                    onClick={() => {
                      loadDataUsage();
                      checkOfflineStatus();
                    }}
                    disabled={isLoading}
                    className="flex items-center gap-2"
                  >
                    <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
                    Refresh Status
                  </Button>
                  
                  <Button 
                    variant="outline"
                    onClick={preloadEssentialContent}
                    disabled={preloadingContent || !isOnline}
                    className="flex items-center gap-2"
                  >
                    <Database className="w-4 h-4" />
                    {preloadingContent ? "Loading..." : "Load Essentials"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Download Tab */}
          <TabsContent value="download" className="space-y-6">

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Download className="w-5 h-5" />
                  Advanced Content Download
                </CardTitle>
                <CardDescription>
                  Select specific content to download for offline use
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {preloadingContent && (
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span>Downloading content...</span>
                        <span>{downloadProgress}%</span>
                      </div>
                      <Progress value={downloadProgress} className="h-2" />
                    </div>
                  )}

                  <div className="flex gap-2">
                    <Button 
                      onClick={() => setShowPreloader(true)}
                      disabled={!isOnline}
                      className="flex-1"
                    >
                      <Download className="w-4 h-4 mr-2" />
                      Select Content to Download
                    </Button>
                    
                    <Button 
                      onClick={preloadEssentialContent}
                      disabled={preloadingContent || !isOnline}
                      variant="outline"
                    >
                      <Database className="w-4 h-4 mr-2" />
                      {preloadingContent ? "Loading..." : "Quick Download"}
                    </Button>
                  </div>

                  {!isOnline && (
                    <Alert>
                      <WifiOff className="h-4 w-4" />
                      <AlertDescription>
                        You need an internet connection to download new content. 
                        You can still use previously downloaded content offline.
                      </AlertDescription>
                    </Alert>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Storage Tab */}
          <TabsContent value="storage" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <HardDrive className="w-5 h-5" />
                    Storage Breakdown
                  </CardTitle>
                  <CardDescription>
                    Detailed view of your 1GB storage usage
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {dataUsage && (
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span>Used Storage</span>
                          <span>{formatBytes(dataUsage.used)} / 1GB</span>
                        </div>
                        <Progress 
                          value={getStoragePercentage()} 
                          className="h-3"
                        />
                        <div className="flex justify-between text-xs text-gray-500">
                          <span>{getStoragePercentage().toFixed(1)}% used</span>
                          <span>{formatBytes(dataUsage.available)} available</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4 mt-4">
                        <div className="text-center p-3 bg-blue-50 rounded-lg">
                          <div className="text-lg font-semibold text-blue-600">
                            {formatBytes(dataUsage.breakdown.quizzes)}
                          </div>
                          <div className="text-xs text-gray-600">Quiz Content</div>
                        </div>
                        <div className="text-center p-3 bg-green-50 rounded-lg">
                          <div className="text-lg font-semibold text-green-600">
                            {formatBytes(dataUsage.breakdown.translations)}
                          </div>
                          <div className="text-xs text-gray-600">Translations</div>
                        </div>
                        <div className="text-center p-3 bg-purple-50 rounded-lg">
                          <div className="text-lg font-semibold text-purple-600">
                            {formatBytes(dataUsage.breakdown.userProgress)}
                          </div>
                          <div className="text-xs text-gray-600">User Progress</div>
                        </div>
                        <div className="text-center p-3 bg-orange-50 rounded-lg">
                          <div className="text-lg font-semibold text-orange-600">
                            {formatBytes(dataUsage.breakdown.cache)}
                          </div>
                          <div className="text-xs text-gray-600">Cache & Other</div>
                        </div>
                      </div>

                      {getStoragePercentage() > 80 && (
                        <Alert>
                          <AlertTriangle className="h-4 w-4" />
                          <AlertDescription>
                            Storage is running low. Consider clearing old content to free up space.
                          </AlertDescription>
                        </Alert>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BarChart3 className="w-5 h-5" />
                    Storage Management
                  </CardTitle>
                  <CardDescription>
                    Tools to manage your offline storage
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <Button 
                      variant="outline" 
                      className="w-full justify-start"
                      onClick={() => {
                        // Clear cache functionality would go here
                        console.log('Clear cache');
                      }}
                    >
                      <Trash2 className="w-4 h-4 mr-2" />
                      Clear Cached Data
                    </Button>
                    
                    <Button 
                      variant="outline" 
                      className="w-full justify-start"
                      onClick={() => {
                        loadDataUsage();
                        checkOfflineStatus();
                      }}
                    >
                      <RefreshCw className="w-4 h-4 mr-2" />
                      Refresh Storage Info
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Settings Tab */}
          <TabsContent value="settings" className="space-y-6">

            <Card>
              <CardHeader>
                <CardTitle>Offline Learning Tips</CardTitle>
                <CardDescription>
                  Make the most of your 1GB data allowance for rural learning
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4 text-sm">
                  <div className="flex items-start gap-3">
                    <CheckCircle className="w-5 h-5 text-green-500 mt-0.5 flex-shrink-0" />
                    <div>
                      <div className="font-medium text-base">Download during good connectivity</div>
                      <div className="text-gray-600">Use WiFi or strong mobile data to download quiz content efficiently</div>
                    </div>
                  </div>
                  
                  <div className="flex items-start gap-3">
                    <CheckCircle className="w-5 h-5 text-green-500 mt-0.5 flex-shrink-0" />
                    <div>
                      <div className="font-medium text-base">Learn anytime, anywhere</div>
                      <div className="text-gray-600">Once downloaded, practice quizzes without any internet connection</div>
                    </div>
                  </div>
                  
                  <div className="flex items-start gap-3">
                    <CheckCircle className="w-5 h-5 text-green-500 mt-0.5 flex-shrink-0" />
                    <div>
                      <div className="font-medium text-base">Progress saved locally</div>
                      <div className="text-gray-600">All your XP, levels, and achievements work completely offline</div>
                    </div>
                  </div>
                  
                  <div className="flex items-start gap-3">
                    <CheckCircle className="w-5 h-5 text-green-500 mt-0.5 flex-shrink-0" />
                    <div>
                      <div className="font-medium text-base">Auto-sync when online</div>
                      <div className="text-gray-600">Progress syncs automatically when you connect to internet</div>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <CheckCircle className="w-5 h-5 text-green-500 mt-0.5 flex-shrink-0" />
                    <div>
                      <div className="font-medium text-base">Compressed content</div>
                      <div className="text-gray-600">All content is optimized to use minimal storage space</div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Content Preloader Modal */}
        <OfflineContentPreloader 
          isOpen={showPreloader}
          onClose={() => setShowPreloader(false)}
          autoStart={false}
        />
      </div>
    </div>
  );
}