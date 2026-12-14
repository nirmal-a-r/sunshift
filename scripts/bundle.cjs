const fs = require('fs');
const read = name => fs.readFileSync('public/' + name, 'utf8');
let s = read('index.html').replace('<link rel="stylesheet" href="style.css">', () => '<style>' + read('style.css').replaceAll('valley.svg', 'data:image/svg+xml;base64,' + fs.readFileSync('public/valley.svg').toString('base64')) + '</style>');
for (const name of ['engine', 'models', 'report', 'app', 'story'])
    s = s.replace('<script src="' + name + '.js"></script>', () => '<script>' + read(name + '.js') + '</script>');
s = s.replace('href="icon.svg"', 'href="data:image/svg+xml;base64,' + fs.readFileSync('public/icon.svg').toString('base64') + '"');
fs.writeFileSync('Sunshift-Campus.html', s);
