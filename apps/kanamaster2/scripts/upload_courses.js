import { initializeApp } from "firebase/app";
import { getFirestore, doc, setDoc } from "firebase/firestore";
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import dotenv from 'dotenv';
dotenv.config({ path: path.join(__dirname, '../.env.local') });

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
  console.log('Uploading courses to Firestore...');
  const dataDir = path.join(__dirname, '../data');
  
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir);
    console.log('Created data directory. Please place your CSV files there and run again.');
    process.exit(0);
  }

  const files = fs.readdirSync(dataDir).filter(f => f.endsWith('.csv'));
  
  if (files.length === 0) {
    console.log('No CSV files found in data directory.');
    process.exit(0);
  }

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
