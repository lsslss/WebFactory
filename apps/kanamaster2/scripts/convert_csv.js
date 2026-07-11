import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 通用且安全的正則表達式：將 "漢字[假名]" 格式轉換為純假名 "假名"
function cleanToKana(text) {
  if (!text) return '';
  return text.replace(/[^\[\]\s]+\[([^\]]+)\]/g, '$1');
}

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

function process() {
  const inFile = path.join(__dirname, '../data/src/日語旅遊三金句.csv');
  const outFile = path.join(__dirname, '../data/日語旅遊三金句.csv');
  
  const csvContent = fs.readFileSync(inFile, 'utf8');
  const items = parseCSV(csvContent);

  const output = [];
  // 輸出的欄位格式符合全新欄位規範
  output.push(`"unit","word","wordReading","wordMeaning","sentence","sentenceReading","sentenceMeaning","note","image"`);

  for (let item of items) {
    const unit = item.unit || "未分類";
    const word = item.word || "";
    // wordReading 如果為空則自動由 word 轉換，否則使用現成的
    const wordReading = cleanToKana(item.wordReading || word);
    const wordMeaning = item.wordMeaning || "";
    const sentence = item.sentence || "";
    // sentenceReading 經過 cleanToKana 移除中括號與漢字，確保語音引擎能讀出純假名
    const sentenceReading = cleanToKana(item.sentenceReading || sentence);
    const sentenceMeaning = item.sentenceMeaning || "";
    const note = item.note || "";
    const image = item.image || "img_greeting.png";

    const escapeQuote = (s) => s.replace(/"/g, '""');
    
    output.push(`"${unit}","${escapeQuote(word)}","${escapeQuote(wordReading)}","${escapeQuote(wordMeaning)}","${escapeQuote(sentence)}","${escapeQuote(sentenceReading)}","${escapeQuote(sentenceMeaning)}","${escapeQuote(note)}","${image}"`);
  }
  
  fs.writeFileSync(outFile, output.join('\n'), 'utf8');
  console.log(`✅ Converted data written to ${outFile} (${output.length - 1} items)`);
}

process();
