const fs = require('fs');
const path = require('path');

const srcDir = path.join(__dirname, 'src');

const replacements = [
  { regex: /bg-\[#050505\]/g, replace: 'bg-background' },
  { regex: /bg-\[#121214\]/g, replace: 'bg-surface' },
  { regex: /bg-\[#131316\]/g, replace: 'bg-surface' },
  { regex: /bg-\[#1A1A1E\]/g, replace: 'bg-surface-container' },
  { regex: /border-\[#2C2C31\]/g, replace: 'border-outline-variant' },
  { regex: /text-\[#e2e2e5\]/g, replace: 'text-on-surface' },
];

function processDirectory(dir) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      processDirectory(fullPath);
    } else if (fullPath.endsWith('.jsx') || fullPath.endsWith('.js') || fullPath.endsWith('.css')) {
      let content = fs.readFileSync(fullPath, 'utf-8');
      let modified = false;
      for (const { regex, replace } of replacements) {
        if (regex.test(content)) {
          content = content.replace(regex, replace);
          modified = true;
        }
      }
      if (modified) {
        fs.writeFileSync(fullPath, content, 'utf-8');
        console.log(`Updated ${fullPath}`);
      }
    }
  }
}

processDirectory(srcDir);
console.log('Refactor complete.');
