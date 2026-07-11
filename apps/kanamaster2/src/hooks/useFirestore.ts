import { useState, useEffect } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../firebase';

export interface Card {
  unit: string;
  word: string;
  wordReading: string;
  wordMeaning: string;
  sentence: string;
  sentenceReading: string;
  sentenceMeaning: string;
  note?: string;
  image: string;
}

export function useFirestore() {
  const [courses, setCourses] = useState<Record<string, Card[]>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsManualSync, setNeedsManualSync] = useState(false);

  const syncCourses = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const querySnapshot = await getDocs(collection(db, 'courses'));
      const newCourses: Record<string, Card[]> = {};
      
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        if (data.items && Array.isArray(data.items)) {
          newCourses[doc.id] = data.items as Card[];
        }
      });
      
      setCourses(newCourses);
      localStorage.setItem('km_courses_v2', JSON.stringify(newCourses));
      setNeedsManualSync(false);
    } catch (err) {
      console.error('Error fetching courses:', err);
      setError(err instanceof Error ? err.message : String(err));
      
      const local = localStorage.getItem('km_courses_v2');
      if (local) {
        setCourses(JSON.parse(local));
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const local = localStorage.getItem('km_courses_v2');
    if (local) {
      setCourses(JSON.parse(local));
    }
    
    // Check network connection type
    const connection = (navigator as any).connection || (navigator as any).mozConnection || (navigator as any).webkitConnection;
    const isCellular = connection && ['cellular', '2g', '3g', '4g', '5g'].includes(connection.type || connection.effectiveType);

    if (isCellular && local) {
      // If on cellular and we already have local data, prompt for manual sync to save data
      setNeedsManualSync(true);
    } else {
      // Otherwise (wifi, ethernet, or no local data), auto sync in background
      syncCourses();
    }
  }, []);

  return { courses, syncCourses, isLoading, error, needsManualSync };
}
