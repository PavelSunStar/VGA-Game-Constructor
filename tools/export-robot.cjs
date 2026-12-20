'use strict';
// Reproduce the same native C++ export that the browser generates.
const fs = require('node:fs');
const path = require('node:path');
const examples = {
    '--guard-room': 'robot-guard-room',
    '--collision-room': 'robot-collision-room',
    '--animation': 'robot-explorer-animation',
    '--music': 'robot-explorer-music',
    '--events': 'robot-event-room',
    '--platforms': 'robot-platform-room',
    '--expedition': 'robot-expedition',
    '--campaign': 'robot-campaign'
};
const name = examples[process.argv[3]] || 'robot-explorer';
const project = require('../examples/' + name + '.nesvga.json');
const exporter = require('../src/platformer-export.js');

if (!process.argv[2]) {
    throw new Error('Usage: node tools/export-robot.cjs <output-directory> [--collision-room|--animation|--guard-room|--music|--events|--platforms|--expedition|--campaign]');
}

const output = path.resolve(process.argv[2]);
for (const [name, content] of Object.entries(exporter.files(project))) {
    const file = path.join(output, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
}
console.log('Native sketch: ' + path.join(output, 'PlatformGame', 'PlatformGame.ino'));
