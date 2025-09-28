// Data compression utilities for 1GB optimization
export interface CompressedData {
  compressed: boolean;
  originalSize: number;
  compressedSize: number;
  data: string | number[];
  timestamp: number;
}

// Simple compression using dictionary-based approach
export class DataCompressor {
  private dictionary: Map<string, number> = new Map();
  private reverseDictionary: Map<number, string> = new Map();
  private nextCode = 256; // Start after ASCII characters

  // Build frequency dictionary for common terms
  private buildDictionary(text: string): void {
    const words = text.match(/\b\w+\b/g) || [];
    const frequency = new Map<string, number>();
    
    // Count word frequencies
    words.forEach(word => {
      const lower = word.toLowerCase();
      frequency.set(lower, (frequency.get(lower) || 0) + 1);
    });
    
    // Add common words to dictionary
    Array.from(frequency.entries())
      .filter(([_, count]) => count > 2) // Only words that appear more than twice
      .sort((a, b) => b[1] - a[1]) // Sort by frequency
      .slice(0, 1000) // Take top 1000
      .forEach(([word]) => {
        if (!this.dictionary.has(word)) {
          this.dictionary.set(word, this.nextCode);
          this.reverseDictionary.set(this.nextCode, word);
          this.nextCode++;
        }
      });
  }

  // Compress text data
  compress(data: any): CompressedData {
    const jsonString = JSON.stringify(data);
    const originalSize = new TextEncoder().encode(jsonString).length;
    
    // Don't compress small data
    if (originalSize < 500) {
      return {
        compressed: false,
        originalSize,
        compressedSize: originalSize,
        data: jsonString,
        timestamp: Date.now()
      };
    }

    try {
      // Build dictionary from the data
      this.buildDictionary(jsonString);
      
      // Replace common words with codes
      let compressed = jsonString;
      this.dictionary.forEach((code, word) => {
        const regex = new RegExp(`\\b${word}\\b`, 'gi');
        compressed = compressed.replace(regex, `~${code}~`);
      });
      
      // Convert to byte array for additional compression
      const compressedBytes = this.runLengthEncode(compressed);
      const compressedSize = compressedBytes.length;
      
      // Only return compressed version if it's actually smaller
      if (compressedSize < originalSize * 0.8) {
        return {
          compressed: true,
          originalSize,
          compressedSize,
          data: compressedBytes,
          timestamp: Date.now()
        };
      } else {
        return {
          compressed: false,
          originalSize,
          compressedSize: originalSize,
          data: jsonString,
          timestamp: Date.now()
        };
      }
    } catch (error) {
      console.warn('Compression failed, using original data:', error);
      return {
        compressed: false,
        originalSize,
        compressedSize: originalSize,
        data: jsonString,
        timestamp: Date.now()
      };
    }
  }

  // Decompress data
  decompress(compressedData: CompressedData): any {
    if (!compressedData.compressed) {
      return JSON.parse(compressedData.data as string);
    }

    try {
      // Decode run-length encoding
      const decodedString = this.runLengthDecode(compressedData.data as number[]);
      
      // Replace codes with original words
      let decompressed = decodedString;
      this.reverseDictionary.forEach((word, code) => {
        const regex = new RegExp(`~${code}~`, 'g');
        decompressed = decompressed.replace(regex, word);
      });
      
      return JSON.parse(decompressed);
    } catch (error) {
      console.error('Decompression failed:', error);
      throw error;
    }
  }

  // Simple run-length encoding
  private runLengthEncode(text: string): number[] {
    const bytes = new TextEncoder().encode(text);
    const encoded: number[] = [];
    let i = 0;
    
    while (i < bytes.length) {
      let count = 1;
      const current = bytes[i];
      
      // Count consecutive identical bytes
      while (i + count < bytes.length && bytes[i + count] === current && count < 255) {
        count++;
      }
      
      if (count > 3 || current === 0) {
        // Use RLE for runs of 4+ or null bytes
        encoded.push(0, current, count);
      } else {
        // Store directly for short runs
        for (let j = 0; j < count; j++) {
          encoded.push(current);
        }
      }
      
      i += count;
    }
    
    return encoded;
  }

  // Decode run-length encoding
  private runLengthDecode(encoded: number[]): string {
    const decoded: number[] = [];
    let i = 0;
    
    while (i < encoded.length) {
      if (encoded[i] === 0 && i + 2 < encoded.length) {
        // RLE sequence: 0, byte, count
        const byte = encoded[i + 1];
        const count = encoded[i + 2];
        
        for (let j = 0; j < count; j++) {
          decoded.push(byte);
        }
        
        i += 3;
      } else {
        // Direct byte
        decoded.push(encoded[i]);
        i++;
      }
    }
    
    return new TextDecoder().decode(new Uint8Array(decoded));
  }

  // Get compression statistics
  getStats(): { dictionarySize: number; compressionRatio: number } {
    return {
      dictionarySize: this.dictionary.size,
      compressionRatio: 0 // Would need to track across multiple compressions
    };
  }

  // Clear dictionary to free memory
  clearDictionary(): void {
    this.dictionary.clear();
    this.reverseDictionary.clear();
    this.nextCode = 256;
  }
}

// Global compressor instance
export const dataCompressor = new DataCompressor();

// Helper functions for quiz data optimization
export function optimizeQuizData(quizData: any): any {
  // Remove unnecessary fields for storage optimization
  const optimized = {
    ...quizData,
    // Remove verbose explanations for basic quizzes
    questions: quizData.questions?.map((q: any) => ({
      id: q.id,
      question: q.question,
      options: q.options,
      correct: q.correct,
      // Keep explanations short or remove for basic levels
      explanation: q.explanation?.length > 100 ? q.explanation.substring(0, 100) + '...' : q.explanation
    }))
  };
  
  return optimized;
}

// Optimize user progress data
export function optimizeUserData(userData: any): any {
  return {
    name: userData.name,
    level: userData.level,
    xp: userData.xp,
    xpToNext: userData.xpToNext,
    streak: userData.streak,
    coins: userData.coins,
    language: userData.language,
    // Remove less critical fields to save space
    lastActive: Date.now()
  };
}

// Batch compress multiple items
export async function batchCompress(items: any[], chunkSize: number = 10): Promise<CompressedData[]> {
  const results: CompressedData[] = [];
  
  for (let i = 0; i < items.length; i += chunkSize) {
    const chunk = items.slice(i, i + chunkSize);
    const compressed = dataCompressor.compress(chunk);
    results.push(compressed);
    
    // Yield control to prevent blocking
    if (i % 50 === 0) {
      await new Promise(resolve => setTimeout(resolve, 1));
    }
  }
  
  return results;
}

// Calculate storage savings
export function calculateSavings(originalData: any[], compressedData: CompressedData[]): {
  originalSize: number;
  compressedSize: number;
  savings: number;
  compressionRatio: number;
} {
  const originalSize = compressedData.reduce((sum, item) => sum + item.originalSize, 0);
  const compressedSize = compressedData.reduce((sum, item) => sum + item.compressedSize, 0);
  const savings = originalSize - compressedSize;
  const compressionRatio = originalSize > 0 ? compressedSize / originalSize : 1;
  
  return {
    originalSize,
    compressedSize,
    savings,
    compressionRatio
  };
}