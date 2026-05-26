const fs = require('fs');
const path = require('path');

const testDir = path.join(__dirname, 'tests');

const idMap = {
  'c-1': 'c0000000-0000-0000-0000-000000000001',
  'new-c-1': 'c0000000-0000-0000-0000-000000000002',
  'new-c-2': 'c0000000-0000-0000-0000-000000000003',
  't-1': 'f0000000-0000-0000-0000-000000000001',
  'o-1': 'e0000000-0000-0000-0000-000000000001',
  'u-1': 'd0000000-0000-0000-0000-000000000001',
  'n-1': 'a0000000-0000-0000-0000-000000000001',
  'n-2': 'a0000000-0000-0000-0000-000000000002',
  'g-1': 'b0000000-0000-0000-0000-000000000001',
  'dev-1': 'b1000000-0000-0000-0000-000000000001',
  'tt-1': 'c1000000-0000-0000-0000-000000000001'
};

function processDirectory(dir) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      processDirectory(fullPath);
    } else if (file.endsWith('.js')) {
      let content = fs.readFileSync(fullPath, 'utf8');
      let changed = false;
      for (const [key, value] of Object.entries(idMap)) {
        const regex = new RegExp(`\\b${key}\\b`, 'g');
        if (regex.test(content)) {
          content = content.replace(regex, value);
          changed = true;
        }
      }
      if (changed) {
        fs.writeFileSync(fullPath, content, 'utf8');
        console.log(`Updated ${fullPath}`);
      }
    }
  }
}

processDirectory(testDir);
console.log('Done');
