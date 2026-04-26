import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VOICEVOX_URL = "http://127.0.0.1:50021";
const GOOGLE_TTS_URL = "https://translate.google.com/translate_tts";
const SPEAKER_ID = 2; // 2 = 四國metan (預設清楚女聲), 3 = 俊達萌

async function fetchVoiceVoxAudio(text) {
  // 1. 產生 audio_query
  const queryRes = await fetch(`${VOICEVOX_URL}/audio_query?text=${encodeURIComponent(text)}&speaker=${SPEAKER_ID}`, {
    method: 'POST'
  });
  if (!queryRes.ok) {
    throw new Error(`VoiceVOX query failed: ${queryRes.statusText}`);
  }
  const queryJson = await queryRes.json();

  // 2. 進行語音合成 (取得 WAV 格式)
  const synthRes = await fetch(`${VOICEVOX_URL}/synthesis?speaker=${SPEAKER_ID}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(queryJson)
  });
  
  if (!synthRes.ok) {
    throw new Error(`VoiceVOX synthesis failed: ${synthRes.statusText}`);
  }
  
  const arrayBuffer = await synthRes.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

async function fetchGoogleTTS(text) {
  const url = `${GOOGLE_TTS_URL}?ie=UTF-8&client=tw-ob&tl=ja&q=${encodeURIComponent(text)}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Google TTS failed: ${response.status} ${response.statusText}`);
  }
  const arrayBuffer = await response.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

// Simple CSV parser
function parseCSV(csvText) {
  const lines = csvText.split('\n').filter(line => line.trim() !== '');
  const headers = lines[0].split(',').map(h => h.replace(/"/g, '').trim());
  const result = [];
  for (let i = 1; i < lines.length; i++) {
    let row = [];
    let inQuotes = false;
    let currentVal = '';
    for (let char of lines[i]) {
      if (char === '"') inQuotes = !inQuotes;
      else if (char === ',' && !inQuotes) { row.push(currentVal.trim()); currentVal = ''; }
      else currentVal += char;
    }
    row.push(currentVal.trim());
    const obj = {};
    headers.forEach((header, index) => { obj[header] = row[index] || ''; });
    result.push(obj);
  }
  return result;
}

async function generateAll() {
  const dataDir = path.join(__dirname, '../data');
  const audioDir = path.join(__dirname, '../public/audio');
  
  if (!fs.existsSync(audioDir)) {
    fs.mkdirSync(audioDir, { recursive: true });
  }

  const files = fs.readdirSync(dataDir).filter(f => f.endsWith('.csv'));
  if (files.length === 0) {
    console.log('No CSV files found in data directory.');
    process.exit(0);
  }

  const allWords = new Set();
  for (const file of files) {
    const csvContent = fs.readFileSync(path.join(dataDir, file), 'utf-8');
    const items = parseCSV(csvContent);
    items.forEach(item => {
      // 收集 primary 單字
      const primary = item.reading || item.primary;
      if (primary && primary.trim()) {
        allWords.add(primary.trim());
      }
      
      // 收集 secondary 例句
      const secondary = item.secondaryReading || item.secondary;
      if (secondary && secondary.trim()) {
        allWords.add(secondary.trim());
      }
    });
  }

  console.log(`Found ${allWords.size} unique texts to generate.`);
  
  let count = 0;
  for (const word of allWords) {
    count++;
    // Filename should match exactly what FlashCard requests, but safe for file systems
    const safeWord = word.replace(/\//g, '_'); 
    const finalMp3Path = path.join(audioDir, `${safeWord}.mp3`);
    const tempWavPath = path.join(audioDir, `${safeWord}.tmp.wav`);
    
    if (fs.existsSync(finalMp3Path)) {
      console.log(`[${count}/${allWords.size}] ⏭️  Skipping ${word} (already exists)`);
      continue;
    }

    try {
      console.log(`[${count}/${allWords.size}] ⏳ Generating ${word}...`);
      // Strip bracket contents like [kana] for the actual spoken text
      const speakText = word.replace(/\[[^\]]+\]/g, '').trim();
      
      // 特殊邏輯：如果是單一個字 (如 あ, イ)，使用 Google TTS 以確保發音飽滿
      // 如果超過一個字，使用 VoiceVOX
      if (speakText.length === 1) {
        const audioBuffer = await fetchGoogleTTS(speakText);
        // Google TTS is already MP3
        fs.writeFileSync(finalMp3Path, audioBuffer);
        console.log(`[${count}/${allWords.size}] ✅ Saved ${word} (Google TTS)`);
        await new Promise(r => setTimeout(r, 200)); 
      } else {
        const audioBuffer = await fetchVoiceVoxAudio(speakText);
        // Save as temp WAV
        fs.writeFileSync(tempWavPath, audioBuffer);
        // Convert to MP3 using ffmpeg
        const { execSync } = await import('child_process');
        execSync(`ffmpeg -y -i "${tempWavPath}" -b:a 64k "${finalMp3Path}"`, { stdio: 'ignore' });
        // Remove temp WAV
        fs.unlinkSync(tempWavPath);
        console.log(`[${count}/${allWords.size}] ✅ Saved ${word} (VoiceVOX)`);
        await new Promise(r => setTimeout(r, 100)); 
      }
    } catch (e) {
      console.error(`[${count}/${allWords.size}] ❌ Failed ${word}:`, e.message);
    }
  }
  console.log('Done generating audio!');
  process.exit(0);
}

generateAll();
