import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import WebSocket from 'ws';
import crypto from 'crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VOICEVOX_URL = "http://127.0.0.1:50021";
const SPEAKER_ID = 2; // 2 = 四國metan (預設清楚女聲)
let isVoiceVoxAvailable = false;

import { execSync } from 'child_process';

// 1. Edge TTS CLI 語音合成
function fetchEdgeTTSCli(text, outputPath) {
  const escapedText = text.replace(/"/g, '\\"').replace(/\n/g, ' ');
  const cmd = `/home/lss/.local/bin/edge-tts --voice ja-JP-NanamiNeural --text "${escapedText}" --write-media "${outputPath}"`;
  execSync(cmd, { stdio: 'pipe' });
}

// 2. 本機 VoiceVOX 語音合成
async function fetchVoiceVoxAudio(text) {
  const queryRes = await fetch(`${VOICEVOX_URL}/audio_query?text=${encodeURIComponent(text)}&speaker=${SPEAKER_ID}`, {
    method: 'POST'
  });
  if (!queryRes.ok) {
    throw new Error(`VoiceVOX query failed: ${queryRes.statusText}`);
  }
  const queryJson = await queryRes.json();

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

// 3. 統一語音生成入口 (優先 Edge TTS CLI，失敗時 Fallback 至 VoiceVOX)
async function generateAudioFile(speakText, finalMp3Path, tempWavPath) {
  try {
    console.log(`   Trying Edge TTS CLI...`);
    fetchEdgeTTSCli(speakText, finalMp3Path);
    console.log(`   ✅ Saved via Edge TTS CLI`);
    return true;
  } catch (err) {
    console.warn(`   ⚠️  Edge TTS CLI failed: ${err.message}. Trying VoiceVOX Fallback...`);
    if (!isVoiceVoxAvailable) {
      throw new Error(`VoiceVOX engine is not available and Edge TTS failed.`);
    }
    
    try {
      const audioBuffer = await fetchVoiceVoxAudio(speakText);
      fs.writeFileSync(tempWavPath, audioBuffer);
      execSync(`ffmpeg -y -i "${tempWavPath}" -b:a 64k "${finalMp3Path}"`, { stdio: 'ignore' });
      fs.unlinkSync(tempWavPath);
      console.log(`   ✅ Saved via VoiceVOX (Fallback)`);
      return true;
    } catch (vErr) {
      console.error(`   ❌ Both Edge TTS CLI and VoiceVOX failed:`, vErr.message);
      throw vErr;
    }
  }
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
  dotenv.config({ path: path.join(__dirname, '../../../.env.local') });
  const dataDir = path.join(__dirname, '../data');
  const audioDir = path.join(__dirname, '../public/audio');

  console.log('Checking VoiceVOX API...');
  try {
    const res = await fetch(`${VOICEVOX_URL}/version`);
    if (res.ok) {
      isVoiceVoxAvailable = true;
      console.log('✅ VoiceVOX API is available (will be used as fallback).');
    }
  } catch (e) {
    console.warn('⚠️  VoiceVOX API is NOT available. Fallback option will not be usable.');
  }
  
  if (!fs.existsSync(audioDir)) {
    fs.mkdirSync(audioDir, { recursive: true });
  }

  const files = fs.readdirSync(dataDir).filter(f => f.endsWith('.csv'));
  if (files.length === 0) {
    console.log('No CSV files found in data directory.');
    process.exit(0);
  }

  const textToReading = new Map();
  for (const file of files) {
    const csvContent = fs.readFileSync(path.join(dataDir, file), 'utf-8');
    const items = parseCSV(csvContent);
    items.forEach(item => {
      const word = item.word ? item.word.trim() : "";
      const wordReading = item.wordReading ? item.wordReading.trim() : "";
      if (word) {
        textToReading.set(word, wordReading || word);
      }
      
      const sentence = item.sentence ? item.sentence.trim() : "";
      const sentenceReading = item.sentenceReading ? item.sentenceReading.trim() : "";
      if (sentence) {
        textToReading.set(sentence, sentenceReading || sentence);
      }
    });
  }

  console.log(`Found ${textToReading.size} unique texts to generate.`);
  
  let count = 0;
  for (const [text, reading] of textToReading.entries()) {
    count++;
    const safeWord = text.replace(/\//g, '_'); 
    const finalMp3Path = path.join(audioDir, `${safeWord}.mp3`);
    const tempWavPath = path.join(audioDir, `${safeWord}.tmp.wav`);
    
    if (fs.existsSync(finalMp3Path)) {
      console.log(`[${count}/${textToReading.size}] ⏭️  Skipping ${text} (already exists)`);
      continue;
    }

    try {
      console.log(`[${count}/${textToReading.size}] ⏳ Generating ${text}...`);
      // 去除括號內的標音資訊，例如 "漢字[假名]" -> "漢字"
      const speakText = reading.replace(/\[[^\]]+\]/g, '').trim();
      await generateAudioFile(speakText, finalMp3Path, tempWavPath);
      await new Promise(r => setTimeout(r, 200)); 
    } catch (e) {
      console.error(`[${count}/${textToReading.size}] ❌ Failed ${text}:`, e.message);
    }
  }
  console.log('Done generating audio!');
  process.exit(0);
}

generateAll();
