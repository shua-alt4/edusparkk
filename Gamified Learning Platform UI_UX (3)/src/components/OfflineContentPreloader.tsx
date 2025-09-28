import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Progress } from "./ui/progress";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Checkbox } from "./ui/checkbox";
import { 
  Download, 
  Pause, 
  Play, 
  X, 
  CheckCircle, 
  AlertCircle,
  BookOpen,
  Languages,
  HardDrive,
  Wifi,
  Clock
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { offlineDataManager } from "../utils/offlineDataManager";

interface PreloadItem {
  id: string;
  name: string;
  type: 'quiz' | 'translation' | 'lesson';
  subject: string;
  language: string;
  estimatedSize: number;
  priority: number;
  downloaded: boolean;
}

interface OfflineContentPreloaderProps {
  isOpen: boolean;
  onClose: () => void;
  autoStart?: boolean;
}

export function OfflineContentPreloader({ isOpen, onClose, autoStart = false }: OfflineContentPreloaderProps) {
  const [preloadItems, setPreloadItems] = useState<PreloadItem[]>([]);
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [currentDownload, setCurrentDownload] = useState<string>('');
  const [downloadedSize, setDownloadedSize] = useState(0);
  const [totalSize, setTotalSize] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [downloadSpeed, setDownloadSpeed] = useState(0);
  const [eta, setEta] = useState(0);

  useEffect(() => {
    if (isOpen) {
      initializePreloadItems();
    }
  }, [isOpen]);

  useEffect(() => {
    if (autoStart && preloadItems.length > 0 && !isDownloading) {
      // Auto-select essential items
      const essentialItems = preloadItems
        .filter(item => item.priority >= 4)
        .map(item => item.id);
      setSelectedItems(new Set(essentialItems));
      
      if (essentialItems.length > 0) {
        setTimeout(() => startDownload(), 1000);
      }
    }
  }, [autoStart, preloadItems, isDownloading]);

  const initializePreloadItems = async () => {
    const items: PreloadItem[] = [
      // High priority quizzes
      {
        id: 'math-basic-en',
        name: 'Basic Math (English)',
        type: 'quiz',
        subject: 'math',
        language: 'en',
        estimatedSize: 250 * 1024, // 250KB
        priority: 5,
        downloaded: false
      },
      {
        id: 'math-basic-hi',
        name: 'Basic Math (Hindi)',
        type: 'quiz',
        subject: 'math',
        language: 'hi',
        estimatedSize: 280 * 1024, // 280KB
        priority: 5,
        downloaded: false
      },
      {
        id: 'science-basic-en',
        name: 'Basic Science (English)',
        type: 'quiz',
        subject: 'science',
        language: 'en',
        estimatedSize: 220 * 1024, // 220KB
        priority: 5,
        downloaded: false
      },
      {
        id: 'science-basic-hi',
        name: 'Basic Science (Hindi)',
        type: 'quiz',
        subject: 'science',
        language: 'hi',
        estimatedSize: 240 * 1024, // 240KB
        priority: 5,
        downloaded: false
      },
      {
        id: 'english-basic-en',
        name: 'Basic English',
        type: 'quiz',
        subject: 'english',
        language: 'en',
        estimatedSize: 200 * 1024, // 200KB
        priority: 5,
        downloaded: false
      },
      
      // Translations
      {
        id: 'ui-translations-en',
        name: 'English Interface',
        type: 'translation',
        subject: 'ui',
        language: 'en',
        estimatedSize: 15 * 1024, // 15KB
        priority: 4,
        downloaded: false
      },
      {
        id: 'ui-translations-hi',
        name: 'Hindi Interface',
        type: 'translation',
        subject: 'ui',
        language: 'hi',
        estimatedSize: 18 * 1024, // 18KB
        priority: 4,
        downloaded: false
      },
      
      // Additional subjects (lower priority)
      {
        id: 'geography-basic-en',
        name: 'Basic Geography (English)',
        type: 'quiz',
        subject: 'geography',
        language: 'en',
        estimatedSize: 180 * 1024, // 180KB
        priority: 3,
        downloaded: false
      },
      {
        id: 'history-basic-en',
        name: 'Basic History (English)',
        type: 'quiz',
        subject: 'history',
        language: 'en',
        estimatedSize: 170 * 1024, // 170KB
        priority: 3,
        downloaded: false
      },
      {
        id: 'art-basic-en',
        name: 'Art & Culture (English)',
        type: 'quiz',
        subject: 'art',
        language: 'en',
        estimatedSize: 160 * 1024, // 160KB
        priority: 2,
        downloaded: false
      }
    ];

    // Check which items are already downloaded
    for (const item of items) {
      try {
        const content = await offlineDataManager.getContentByType(item.type, item.subject, item.language);
        if (content.length > 0) {
          item.downloaded = true;
        }
      } catch (error) {
        console.error(`Failed to check item ${item.id}:`, error);
      }
    }

    setPreloadItems(items);
    
    // Auto-select high priority items that aren't downloaded
    const autoSelect = items
      .filter(item => item.priority >= 4 && !item.downloaded)
      .map(item => item.id);
    setSelectedItems(new Set(autoSelect));
  };

  const startDownload = async () => {
    if (selectedItems.size === 0) return;
    
    setIsDownloading(true);
    setIsPaused(false);
    setDownloadProgress(0);
    setDownloadedSize(0);
    
    const itemsToDownload = preloadItems.filter(item => selectedItems.has(item.id) && !item.downloaded);
    const total = itemsToDownload.reduce((sum, item) => sum + item.estimatedSize, 0);
    setTotalSize(total);
    
    let downloaded = 0;
    const startTime = Date.now();
    
    for (let i = 0; i < itemsToDownload.length; i++) {
      if (isPaused) {
        // Wait for resume
        await new Promise(resolve => {
          const checkResume = () => {
            if (!isPaused) {
              resolve(undefined);
            } else {
              setTimeout(checkResume, 100);
            }
          };
          checkResume();
        });
      }
      
      const item = itemsToDownload[i];
      setCurrentDownload(item.name);
      
      try {
        // Simulate download with actual content creation
        await downloadItem(item);
        
        downloaded += item.estimatedSize;
        setDownloadedSize(downloaded);
        setDownloadProgress((downloaded / total) * 100);
        
        // Update download speed and ETA
        const elapsed = (Date.now() - startTime) / 1000;
        const speed = downloaded / elapsed;
        setDownloadSpeed(speed);
        setEta((total - downloaded) / speed);
        
        // Mark as downloaded
        setPreloadItems(prev => prev.map(p => 
          p.id === item.id ? { ...p, downloaded: true } : p
        ));
        
      } catch (error) {
        console.error(`Failed to download ${item.name}:`, error);
      }
    }
    
    setIsDownloading(false);
    setCurrentDownload('');
    setDownloadProgress(100);
  };

  const downloadItem = async (item: PreloadItem): Promise<void> => {
    // Simulate network delay
    const delay = Math.random() * 2000 + 1000; // 1-3 seconds
    
    return new Promise(async (resolve) => {
      // Simulate progressive download
      const steps = 10;
      const stepDelay = delay / steps;
      
      for (let i = 0; i < steps; i++) {
        await new Promise(r => setTimeout(r, stepDelay));
        if (isPaused) {
          await new Promise(r => {
            const checkResume = () => {
              if (!isPaused) r(undefined);
              else setTimeout(checkResume, 100);
            };
            checkResume();
          });
        }
      }
      
      // Generate actual content and store it
      try {
        const content = await generateContentForItem(item);
        await offlineDataManager.storeContent({
          type: item.type,
          subject: item.subject,
          language: item.language,
          priority: item.priority,
          lastAccessed: Date.now(),
          data: content
        });
      } catch (error) {
        console.error('Failed to store content:', error);
      }
      
      resolve();
    });
  };

  const generateContentForItem = async (item: PreloadItem) => {
    switch (item.type) {
      case 'quiz':
        return generateQuizContent(item.subject, item.language);
      case 'translation':
        return generateTranslationContent(item.language);
      case 'lesson':
        return generateLessonContent(item.subject, item.language);
      default:
        return {};
    }
  };

  const generateQuizContent = (subject: string, language: string) => {
    // Generate sample quiz questions
    const questions = [];
    const questionCount = 15 + Math.floor(Math.random() * 10); // 15-25 questions
    
    for (let i = 0; i < questionCount; i++) {
      questions.push({
        id: i + 1,
        question: `Sample ${subject} question ${i + 1} in ${language}`,
        options: [`Option A`, `Option B`, `Option C`, `Option D`],
        correct: Math.floor(Math.random() * 4),
        difficulty: ['easy', 'medium', 'hard'][Math.floor(Math.random() * 3)],
        explanation: `This is the explanation for question ${i + 1}`,
        tags: [subject, language]
      });
    }
    
    return {
      subject,
      language,
      questions,
      metadata: {
        totalQuestions: questions.length,
        difficulty: 'mixed',
        estimatedTime: questions.length * 30, // 30 seconds per question
        createdAt: Date.now()
      }
    };
  };

  const generateTranslationContent = (language: string) => {
    // Generate UI translations
    const translations = {
      common: {
        welcome: language === 'hi' ? 'स्वागत' : 'Welcome',
        start: language === 'hi' ? 'शुरू करें' : 'Start',
        continue: language === 'hi' ? 'जारी रखें' : 'Continue',
        back: language === 'hi' ? 'वापस' : 'Back',
        next: language === 'hi' ? 'अगला' : 'Next',
        submit: language === 'hi' ? 'जमा करें' : 'Submit',
        score: language === 'hi' ? 'स्कोर' : 'Score',
        level: language === 'hi' ? 'स्तर' : 'Level'
      },
      quiz: {
        question: language === 'hi' ? 'प्रश्न' : 'Question',
        answer: language === 'hi' ? 'उत्तर' : 'Answer',
        correct: language === 'hi' ? 'सही' : 'Correct',
        wrong: language === 'hi' ? 'गलत' : 'Wrong',
        timeUp: language === 'hi' ? 'समय समाप्त' : 'Time Up'
      }
    };
    
    return translations;
  };

  const generateLessonContent = (subject: string, language: string) => {
    return {
      subject,
      language,
      title: `${subject} lesson in ${language}`,
      content: `This is a sample lesson for ${subject} in ${language}`,
      exercises: [],
      metadata: {
        duration: 300, // 5 minutes
        difficulty: 'beginner',
        createdAt: Date.now()
      }
    };
  };

  const toggleItemSelection = (itemId: string) => {
    setSelectedItems(prev => {
      const newSet = new Set(prev);
      if (newSet.has(itemId)) {
        newSet.delete(itemId);
      } else {
        newSet.add(itemId);
      }
      return newSet;
    });
  };

  const selectAll = () => {
    const undownloadedItems = preloadItems.filter(item => !item.downloaded).map(item => item.id);
    setSelectedItems(new Set(undownloadedItems));
  };

  const selectEssential = () => {
    const essentialItems = preloadItems
      .filter(item => item.priority >= 4 && !item.downloaded)
      .map(item => item.id);
    setSelectedItems(new Set(essentialItems));
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatTime = (seconds: number) => {
    if (seconds < 60) return `${Math.round(seconds)}s`;
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.round(seconds % 60);
    return `${minutes}m ${remainingSeconds}s`;
  };

  const selectedSize = preloadItems
    .filter(item => selectedItems.has(item.id) && !item.downloaded)
    .reduce((sum, item) => sum + item.estimatedSize, 0);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
      >
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.9, opacity: 0 }}
          className="w-full max-w-2xl max-h-[90vh] overflow-hidden"
        >
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Download className="h-5 w-5" />
                  Download for Offline Use
                </CardTitle>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onClose}
                  className="h-8 w-8 p-0"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <p className="text-sm text-muted-foreground">
                Select content to download for offline access. Essential content is pre-selected.
              </p>
            </CardHeader>
            
            <CardContent className="space-y-4">
              {/* Selection Controls */}
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={selectEssential}
                  disabled={isDownloading}
                >
                  Select Essential
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={selectAll}
                  disabled={isDownloading}
                >
                  Select All
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedItems(new Set())}
                  disabled={isDownloading}
                >
                  Clear Selection
                </Button>
              </div>

              {/* Download Progress */}
              {isDownloading && (
                <Card className="bg-blue-50 border-blue-200">
                  <CardContent className="pt-4">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">Downloading: {currentDownload}</span>
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setIsPaused(!isPaused)}
                          >
                            {isPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
                          </Button>
                          <span className="text-sm text-muted-foreground">
                            {Math.round(downloadProgress)}%
                          </span>
                        </div>
                      </div>
                      
                      <Progress value={downloadProgress} className="h-2" />
                      
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>{formatBytes(downloadedSize)} / {formatBytes(totalSize)}</span>
                        <div className="flex items-center gap-2">
                          {downloadSpeed > 0 && (
                            <>
                              <span>{formatBytes(downloadSpeed)}/s</span>
                              <span>•</span>
                              <span>{formatTime(eta)} remaining</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Content Selection */}
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {preloadItems.map((item) => (
                  <div
                    key={item.id}
                    className={`flex items-center gap-3 p-3 rounded-lg border ${
                      item.downloaded ? 'bg-green-50 border-green-200' : 'bg-white border-gray-200'
                    }`}
                  >
                    <Checkbox
                      checked={selectedItems.has(item.id)}
                      onCheckedChange={() => toggleItemSelection(item.id)}
                      disabled={isDownloading || item.downloaded}
                    />
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        {item.type === 'quiz' && <BookOpen className="h-4 w-4 text-blue-600" />}
                        {item.type === 'translation' && <Languages className="h-4 w-4 text-green-600" />}
                        {item.type === 'lesson' && <HardDrive className="h-4 w-4 text-purple-600" />}
                        
                        <span className="font-medium truncate">{item.name}</span>
                        
                        {item.priority >= 4 && (
                          <Badge className="bg-orange-100 text-orange-800 text-xs">
                            Essential
                          </Badge>
                        )}
                        
                        {item.downloaded && (
                          <CheckCircle className="h-4 w-4 text-green-600" />
                        )}
                      </div>
                      
                      <p className="text-xs text-muted-foreground">
                        {formatBytes(item.estimatedSize)} • {item.subject} • {item.language}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Summary and Actions */}
              <div className="border-t pt-4">
                <div className="flex items-center justify-between mb-4">
                  <div className="text-sm text-muted-foreground">
                    {selectedItems.size} items selected ({formatBytes(selectedSize)})
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Optimized for 1GB storage limit
                  </div>
                </div>
                
                <div className="flex gap-2">
                  <Button
                    onClick={startDownload}
                    disabled={selectedItems.size === 0 || isDownloading}
                    className="flex-1"
                  >
                    <Download className="h-4 w-4 mr-2" />
                    {isDownloading ? 'Downloading...' : 'Start Download'}
                  </Button>
                  
                  <Button
                    variant="outline"
                    onClick={onClose}
                    disabled={isDownloading}
                  >
                    {isDownloading ? 'Cancel' : 'Close'}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}