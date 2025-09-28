// Enhanced offline data manager for 1GB constraint
import { multilingualDB } from './multilingualStorage';

export interface OfflineContent {
  id: string;
  type: 'quiz' | 'lesson' | 'media' | 'translation';
  subject: string;
  language: string;
  size: number; // Size in bytes
  priority: number; // 1-5, 5 being highest
  lastAccessed: number;
  downloadDate: number;
  compressed: boolean;
  data: any;
}

export interface DataUsage {
  totalSize: number;
  available: number;
  used: number;
  breakdown: {
    quizzes: number;
    translations: number;
    media: number;
    userProgress: number;
    cache: number;
  };
}

class OfflineDataManager {
  private readonly MAX_STORAGE_SIZE = 1024 * 1024 * 1024; // 1GB in bytes
  private readonly CRITICAL_STORAGE_THRESHOLD = 0.9; // 90% usage warning
  private readonly COMPRESSION_THRESHOLD = 50 * 1024; // Compress data larger than 50KB
  private dbName = 'EduSparkOfflineDB';
  private db: IDBDatabase | null = null;

  async initialize(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, 3);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        this.setupPeriodicCleanup();
        resolve();
      };
      
      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        
        // Content store
        if (!db.objectStoreNames.contains('offlineContent')) {
          const contentStore = db.createObjectStore('offlineContent', { keyPath: 'id' });
          contentStore.createIndex('type', 'type', { unique: false });
          contentStore.createIndex('subject', 'subject', { unique: false });
          contentStore.createIndex('language', 'language', { unique: false });
          contentStore.createIndex('priority', 'priority', { unique: false });
          contentStore.createIndex('lastAccessed', 'lastAccessed', { unique: false });
        }
        
        // Usage tracking
        if (!db.objectStoreNames.contains('dataUsage')) {
          db.createObjectStore('dataUsage', { keyPath: 'id' });
        }
        
        // Offline queue for sync
        if (!db.objectStoreNames.contains('syncQueue')) {
          const syncStore = db.createObjectStore('syncQueue', { keyPath: 'id' });
          syncStore.createIndex('timestamp', 'timestamp', { unique: false });
          syncStore.createIndex('priority', 'priority', { unique: false });
        }
      };
    });
  }

  // Compress data for storage efficiency
  private async compressData(data: any): Promise<{ compressed: Uint8Array; originalSize: number }> {
    const jsonString = JSON.stringify(data);
    const originalSize = new TextEncoder().encode(jsonString).length;
    
    if (originalSize < this.COMPRESSION_THRESHOLD) {
      return { compressed: new TextEncoder().encode(jsonString), originalSize };
    }

    // Simple LZ77-style compression simulation
    const compressed = this.simpleCompress(jsonString);
    return { compressed, originalSize };
  }

  private simpleCompress(data: string): Uint8Array {
    // Simple compression algorithm for demonstration
    // In production, use a proper compression library like pako
    const encoder = new TextEncoder();
    const bytes = encoder.encode(data);
    
    // Basic run-length encoding for repeated patterns
    const compressed: number[] = [];
    let i = 0;
    
    while (i < bytes.length) {
      let count = 1;
      const current = bytes[i];
      
      while (i + count < bytes.length && bytes[i + count] === current && count < 255) {
        count++;
      }
      
      if (count > 3) {
        compressed.push(255, current, count);
      } else {
        for (let j = 0; j < count; j++) {
          compressed.push(current);
        }
      }
      
      i += count;
    }
    
    return new Uint8Array(compressed);
  }

  private async decompressData(compressed: Uint8Array): Promise<any> {
    try {
      // Try to parse as regular JSON first
      const text = new TextDecoder().decode(compressed);
      return JSON.parse(text);
    } catch {
      // Decompress if it was compressed
      const decompressed = this.simpleDecompress(compressed);
      return JSON.parse(decompressed);
    }
  }

  private simpleDecompress(compressed: Uint8Array): string {
    const decompressed: number[] = [];
    let i = 0;
    
    while (i < compressed.length) {
      if (compressed[i] === 255 && i + 2 < compressed.length) {
        const byte = compressed[i + 1];
        const count = compressed[i + 2];
        for (let j = 0; j < count; j++) {
          decompressed.push(byte);
        }
        i += 3;
      } else {
        decompressed.push(compressed[i]);
        i++;
      }
    }
    
    return new TextDecoder().decode(new Uint8Array(decompressed));
  }

  // Store offline content with size management
  async storeContent(content: Omit<OfflineContent, 'id' | 'size' | 'downloadDate' | 'compressed'>): Promise<boolean> {
    if (!this.db) await this.initialize();
    
    const { compressed, originalSize } = await this.compressData(content.data);
    const compressedSize = compressed.length;
    
    // Check if we have enough space
    const usage = await this.getDataUsage();
    if (usage.used + compressedSize > this.MAX_STORAGE_SIZE) {
      // Try to free up space
      await this.cleanupOldContent(compressedSize);
      
      // Check again
      const newUsage = await this.getDataUsage();
      if (newUsage.used + compressedSize > this.MAX_STORAGE_SIZE) {
        console.warn('Not enough storage space for new content');
        return false;
      }
    }

    const offlineContent: OfflineContent = {
      ...content,
      id: `${content.type}_${content.subject}_${content.language}_${Date.now()}`,
      size: compressedSize,
      downloadDate: Date.now(),
      compressed: compressedSize < originalSize,
      data: Array.from(compressed) // Store as array for IndexedDB compatibility
    };

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['offlineContent'], 'readwrite');
      const store = transaction.objectStore('offlineContent');
      
      const request = store.put(offlineContent);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.updateDataUsage();
        resolve(true);
      };
    });
  }

  // Retrieve content with access tracking
  async getContent(id: string): Promise<any | null> {
    if (!this.db) await this.initialize();
    
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['offlineContent'], 'readwrite');
      const store = transaction.objectStore('offlineContent');
      
      const request = store.get(id);
      request.onerror = () => reject(request.error);
      request.onsuccess = async () => {
        const content = request.result;
        if (!content) {
          resolve(null);
          return;
        }
        
        // Update last accessed time
        content.lastAccessed = Date.now();
        store.put(content);
        
        // Decompress data
        const compressedData = new Uint8Array(content.data);
        const decompressedData = await this.decompressData(compressedData);
        resolve(decompressedData);
      };
    });
  }

  // Get content by criteria
  async getContentByType(type: string, subject?: string, language?: string): Promise<OfflineContent[]> {
    if (!this.db) await this.initialize();
    
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['offlineContent'], 'readonly');
      const store = transaction.objectStore('offlineContent');
      const index = store.index('type');
      
      const request = index.getAll(type);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        let results = request.result;
        
        if (subject) {
          results = results.filter(item => item.subject === subject);
        }
        
        if (language) {
          results = results.filter(item => item.language === language);
        }
        
        resolve(results);
      };
    });
  }

  // Cleanup old/unused content to free space
  private async cleanupOldContent(requiredSpace: number): Promise<void> {
    if (!this.db) return;
    
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['offlineContent'], 'readwrite');
      const store = transaction.objectStore('offlineContent');
      const index = store.index('lastAccessed');
      
      // Get all content sorted by last accessed (oldest first)
      const request = index.getAll();
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const contents = request.result.sort((a, b) => a.lastAccessed - b.lastAccessed);
        let freedSpace = 0;
        const toDelete: string[] = [];
        
        for (const content of contents) {
          // Don't delete high priority content unless absolutely necessary
          if (content.priority >= 4 && freedSpace < requiredSpace * 2) {
            continue;
          }
          
          toDelete.push(content.id);
          freedSpace += content.size;
          
          if (freedSpace >= requiredSpace * 1.2) { // Free 20% more than needed
            break;
          }
        }
        
        // Delete selected content
        let deletedCount = 0;
        for (const id of toDelete) {
          const deleteRequest = store.delete(id);
          deleteRequest.onsuccess = () => {
            deletedCount++;
            if (deletedCount === toDelete.length) {
              this.updateDataUsage();
              resolve();
            }
          };
        }
        
        if (toDelete.length === 0) {
          resolve();
        }
      };
    });
  }

  // Get current data usage
  async getDataUsage(): Promise<DataUsage> {
    if (!this.db) await this.initialize();
    
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['offlineContent'], 'readonly');
      const store = transaction.objectStore('offlineContent');
      
      const request = store.getAll();
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const contents = request.result;
        let totalSize = 0;
        const breakdown = {
          quizzes: 0,
          translations: 0,
          media: 0,
          userProgress: 0,
          cache: 0
        };
        
        for (const content of contents) {
          totalSize += content.size;
          
          switch (content.type) {
            case 'quiz':
              breakdown.quizzes += content.size;
              break;
            case 'lesson':
              breakdown.translations += content.size;
              break;
            default:
              breakdown.cache += content.size;
          }
        }
        
        resolve({
          totalSize,
          used: totalSize,
          available: this.MAX_STORAGE_SIZE - totalSize,
          breakdown
        });
      };
    });
  }

  // Update data usage tracking
  private async updateDataUsage(): Promise<void> {
    const usage = await this.getDataUsage();
    
    if (!this.db) return;
    
    const transaction = this.db.transaction(['dataUsage'], 'readwrite');
    const store = transaction.objectStore('dataUsage');
    
    store.put({ id: 'current', ...usage, timestamp: Date.now() });
  }

  // Setup periodic cleanup
  private setupPeriodicCleanup(): void {
    // Cleanup every hour
    setInterval(async () => {
      const usage = await this.getDataUsage();
      if (usage.used > this.MAX_STORAGE_SIZE * this.CRITICAL_STORAGE_THRESHOLD) {
        await this.cleanupOldContent(this.MAX_STORAGE_SIZE * 0.1); // Free 10%
      }
    }, 60 * 60 * 1000);
  }

  // Preload essential content for offline use
  async preloadEssentialContent(subjects: string[], languages: string[]): Promise<void> {
    const essentialQuizzes = [
      { type: 'quiz', subject: 'math', difficulty: 'basic', questions: 20 },
      { type: 'quiz', subject: 'science', difficulty: 'basic', questions: 15 },
      { type: 'quiz', subject: 'english', difficulty: 'basic', questions: 18 },
    ];

    for (const subject of subjects) {
      for (const language of languages) {
        // Store basic quiz content
        const quizData = await this.generateBasicQuizContent(subject, language);
        await this.storeContent({
          type: 'quiz',
          subject,
          language,
          priority: 5, // Highest priority
          lastAccessed: Date.now(),
          data: quizData
        });

        // Store translations
        const translations = await this.getTranslationsForLanguage(language);
        await this.storeContent({
          type: 'translation',
          subject: 'common',
          language,
          priority: 4,
          lastAccessed: Date.now(),
          data: translations
        });
      }
    }
  }

  // Generate basic quiz content for offline use
  private async generateBasicQuizContent(subject: string, language: string): Promise<any> {
    // This would contain pre-generated quiz questions for offline use
    const basicQuizzes = {
      math: [
        {
          id: 1,
          question: "What is 5 + 3?",
          options: ["6", "7", "8", "9"],
          correct: 2,
          difficulty: "easy",
          explanation: "5 + 3 equals 8"
        },
        {
          id: 2,
          question: "What is 12 - 4?",
          options: ["6", "7", "8", "9"],
          correct: 2,
          difficulty: "easy",
          explanation: "12 - 4 equals 8"
        },
        // Add more questions...
      ],
      science: [
        {
          id: 1,
          question: "What is the center of our solar system?",
          options: ["Earth", "Moon", "Sun", "Mars"],
          correct: 2,
          difficulty: "easy",
          explanation: "The Sun is at the center of our solar system"
        },
        // Add more questions...
      ],
      english: [
        {
          id: 1,
          question: "What is the plural of 'child'?",
          options: ["childs", "children", "childes", "child"],
          correct: 1,
          difficulty: "easy",
          explanation: "The plural of child is children"
        },
        // Add more questions...
      ]
    };

    return basicQuizzes[subject as keyof typeof basicQuizzes] || [];
  }

  // Get translations for a specific language
  private async getTranslationsForLanguage(language: string): Promise<any> {
    // This would contain UI translations
    const translations = {
      en: {
        welcome: "Welcome",
        start: "Start",
        quiz: "Quiz",
        score: "Score",
        level: "Level",
        xp: "XP",
        continue: "Continue",
        back: "Back",
        home: "Home",
        dashboard: "Dashboard",
        achievements: "Achievements",
        leaderboard: "Leaderboard",
        progress: "Progress",
        settings: "Settings"
      },
      hi: {
        welcome: "स्वागत",
        start: "शुरू करें",
        quiz: "प्रश्नोत्तरी",
        score: "स्कोर",
        level: "स्तर",
        xp: "एक्सपी",
        continue: "जारी रखें",
        back: "वापस",
        home: "घर",
        dashboard: "डैशबोर्ड",
        achievements: "उपलब्धियां",
        leaderboard: "लीडरबोर्ड",
        progress: "प्रगति",
        settings: "सेटिंग्स"
      },
      // Add more languages...
    };

    return translations[language as keyof typeof translations] || translations.en;
  }

  // Check if app can work offline
  async isOfflineReady(): Promise<boolean> {
    const usage = await this.getDataUsage();
    return usage.breakdown.quizzes > 0 && usage.breakdown.translations > 0;
  }

  // Get offline readiness status
  async getOfflineStatus(): Promise<{
    ready: boolean;
    essentialContent: boolean;
    translations: boolean;
    storageUsed: number;
    storageAvailable: number;
  }> {
    const usage = await this.getDataUsage();
    const essentialContent = usage.breakdown.quizzes > 100 * 1024; // At least 100KB of quiz content
    const translations = usage.breakdown.translations > 10 * 1024; // At least 10KB of translations
    
    return {
      ready: essentialContent && translations,
      essentialContent,
      translations,
      storageUsed: usage.used,
      storageAvailable: usage.available
    };
  }
}

export const offlineDataManager = new OfflineDataManager();