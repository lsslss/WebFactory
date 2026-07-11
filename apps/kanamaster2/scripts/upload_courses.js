import { initializeApp } from "firebase/app";
import { getFirestore, doc, setDoc, getDocs, collection, deleteDoc, connectFirestoreEmulator } from "firebase/firestore";
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import dotenv from 'dotenv';
dotenv.config({ path: path.join(__dirname, '../../../.env.local'), override: true });
console.log("PROJECT ID IS:", process.env.VITE_FIREBASE_PROJECT_ID);

// Firebase configuration from environment
const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.VITE_FIREBASE_APP_ID
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

if (process.env.FIRESTORE_EMULATOR_HOST) {
  const [host, port] = process.env.FIRESTORE_EMULATOR_HOST.split(':');
  connectFirestoreEmulator(db, host, parseInt(port, 10));
  console.log(`🔌 Connected to Firestore Emulator at ${host}:${port}`);
}

// Simple CSV parser
function parseCSV(csvText) {
  const lines = csvText.split('\n').filter(line => line.trim() !== '');
  const headers = lines[0].split(',').map(h => h.replace(/"/g, '').trim());
  
  const result = [];
  for (let i = 1; i < lines.length; i++) {
    // Handle quotes in CSV
    let row = [];
    let inQuotes = false;
    let currentVal = '';
    
    for (let char of lines[i]) {
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        row.push(currentVal.trim());
        currentVal = '';
      } else {
        currentVal += char;
      }
    }
    row.push(currentVal.trim());
    
    const obj = {};
    headers.forEach((header, index) => {
      obj[header] = row[index] || '';
    });
    result.push(obj);
  }
  return result;
}

async function uploadCourses() {
  console.log('Syncing courses to Firestore...');
  const dataDir = path.join(__dirname, '../data');
  
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir);
    console.log('Created data directory. Please place your CSV files there and run again.');
    process.exit(0);
  }

  const files = fs.readdirSync(dataDir).filter(f => f.endsWith('.csv'));
  const localCourses = new Set(files.map(f => f.replace('.csv', '')));

  if (localCourses.size === 0) {
    console.log('No CSV files found in data directory.');
  }

  // 1. 刪除在線上但本地已不存在的舊課程
  try {
    const querySnapshot = await getDocs(collection(db, 'courses'));
    for (const docSnap of querySnapshot.docs) {
      const courseId = docSnap.id;
      if (!localCourses.has(courseId)) {
        console.log(`🧹 Cleaning up obsolete online course: ${courseId}`);
        await deleteDoc(doc(db, 'courses', courseId));
        console.log(`   ✅ Deleted online course: ${courseId}`);
      }
    }
  } catch (err) {
    console.warn('⚠️  Could not clean up obsolete online courses:', err.message);
  }

  // 2. 上傳本地的新課程
  for (const file of files) {
    const courseName = file.replace('.csv', '');
    const csvContent = fs.readFileSync(path.join(dataDir, file), 'utf-8');
    const items = parseCSV(csvContent);
    
    try {
      await setDoc(doc(db, 'courses', courseName), { items });
      console.log(`✅ Successfully uploaded ${courseName} (${items.length} items)`);
    } catch (e) {
      console.error(`❌ Failed to upload ${courseName}:`, e);
    }
  }
  
  console.log('Done!');
  process.exit(0);
}

uploadCourses();
