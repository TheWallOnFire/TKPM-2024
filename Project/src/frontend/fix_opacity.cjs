const fs = require('fs');
const path = require('path');

const srcDir = path.join(__dirname, 'src');

const replacements = [
  // Primary
  { regex: /bg-primary\/10/g, replace: 'bg-primary-container text-on-primary-container border-primary' },
  { regex: /bg-primary\/20/g, replace: 'bg-primary-container text-on-primary-container border-primary' },
  { regex: /border-primary\/30/g, replace: 'border-primary' },
  // Secondary
  { regex: /bg-secondary\/20/g, replace: 'bg-secondary-container text-on-secondary-container' },
  { regex: /border-secondary\/30/g, replace: 'border-secondary' },
  { regex: /bg-secondary-container\/20/g, replace: 'bg-secondary-container text-on-secondary-container' },
  // Tertiary
  { regex: /bg-tertiary\/20/g, replace: 'bg-tertiary-container text-on-tertiary-container' },
  { regex: /border-tertiary\/30/g, replace: 'border-tertiary' },
  { regex: /bg-tertiary-container\/20/g, replace: 'bg-tertiary-container text-on-tertiary-container' },
  // Success (Wait, success/error/warning are used. error is defined. success/warning might be arbitrary hexes in code or tailwind config?)
  { regex: /bg-error\/10/g, replace: 'bg-error-container text-on-error-container' },
  { regex: /bg-error\/20/g, replace: 'bg-error-container text-on-error-container' },
  { regex: /border-error\/30/g, replace: 'border-error' },
  { regex: /border-error\/50/g, replace: 'border-error' },
  { regex: /bg-error-container\/20/g, replace: 'bg-error-container text-on-error-container' },
  // outline
  { regex: /border-white\/10/g, replace: 'border-outline-variant' },
  { regex: /bg-white\/5/g, replace: 'bg-surface-container-high' },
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
console.log('Opacity refactor complete.');
